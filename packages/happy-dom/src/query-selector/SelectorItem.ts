import * as PropertySymbol from '../PropertySymbol.js';
import type Element from '../nodes/element/Element.js';
import type HTMLInputElement from '../nodes/html-input-element/HTMLInputElement.js';
import type HTMLOptionElement from '../nodes/html-option-element/HTMLOptionElement.js';
import SelectorCombinatorEnum from './SelectorCombinatorEnum.js';
import type ISelectorAttribute from './ISelectorAttribute.js';
import type ISelectorMatch from './ISelectorMatch.js';
import type ISelectorPseudo from './ISelectorPseudo.js';
import type DocumentFragment from '../nodes/document-fragment/DocumentFragment.js';
import NodeTypeEnum from '../nodes/node/NodeTypeEnum.js';
import NamespaceURI from '../config/NamespaceURI.js';
import type ShadowRoot from '../nodes/shadow-root/ShadowRoot.js';
import type Text from '../nodes/text/Text.js';
import type Node from '../nodes/node/Node.js';
import type { TGlobalMatchFunction } from './TGlobalMatchFunction.js';
import DOMExceptionNameEnum from '../exception/DOMExceptionNameEnum.js';
import HTMLElementUtility from '../nodes/html-element/HTMLElementUtility.js';
import type HTMLElement from '../nodes/html-element/HTMLElement.js';

/**
 * Elements that can be disabled.
 *
 * @see https://html.spec.whatwg.org/multipage/semantics-other.html#concept-element-disabled
 */
const CAN_BE_DISABLED_TAG_NAMES = new Set([
	'BUTTON',
	'INPUT',
	'SELECT',
	'TEXTAREA',
	'OPTGROUP',
	'OPTION',
	'FIELDSET'
]);

/**
 * Elements that are disabled by an ancestor disabled <fieldset> (form-associated elements and <fieldset>).
 */
const FIELDSET_INHERITING_TAG_NAMES = new Set([
	'BUTTON',
	'INPUT',
	'SELECT',
	'TEXTAREA',
	'FIELDSET'
]);

const CSS_UNESCAPE_REGEXP = /\\([0-9a-fA-F]{1,6})\s?|\\(.)/g;
const LANG_RANGE_REGEXP = /^(?:\*|[a-zA-Z0-9]+)(?:-(?:\*|[a-zA-Z0-9]+))*$/;

/**
 * Parsed ":lang()" arguments by raw argument string. Null for invalid arguments.
 */
const LANG_RANGES_CACHE: Map<string, string[] | null> = new Map();
const MAX_LANG_RANGES_CACHE_SIZE = 256;

const SIBLING_INDEX_CACHE = new WeakMap<
	Element[],
	{ len: number; first: Element; last: Element; map: Map<Element, number> }
>();

/**
 * O(1) amortized indexOf for large sibling arrays (e.g. 250+ table rows under :nth-child).
 * @param parentChildren
 * @param element
 */
function getSiblingIndex(parentChildren: Element[], element: Element): number {
	const len = parentChildren.length;
	if (len < 32) {
		return parentChildren.indexOf(element);
	}
	let cached = SIBLING_INDEX_CACHE.get(parentChildren);
	if (
		!cached ||
		cached.len !== len ||
		cached.first !== parentChildren[0] ||
		cached.last !== parentChildren[len - 1]
	) {
		const map = new Map<Element, number>();
		for (let i = 0; i < len; i++) {
			map.set(parentChildren[i], i);
		}
		cached = { len, first: parentChildren[0], last: parentChildren[len - 1], map };
		SIBLING_INDEX_CACHE.set(parentChildren, cached);
	}
	const idx = cached.map.get(element);
	if (idx !== undefined && parentChildren[idx] === element) {
		return idx;
	}
	// Array was mutated in-place without changing length/first/last; rebuild once
	const map = new Map<Element, number>();
	for (let i = 0; i < len; i++) {
		map.set(parentChildren[i], i);
	}
	cached.map = map;
	const rebuilt = map.get(element);
	return rebuilt !== undefined ? rebuilt : -1;
}

/**
 * ASCII whitespace check for class attribute token matching.
 * Matches /[\t\f\n\r ]/.
 *
 * @param c Char code.
 * @returns True if whitespace.
 */
function isClassWhitespace(c: number): boolean {
	return c === 32 || c === 9 || c === 10 || c === 13 || c === 12;
}

/**
 * Zero-allocation check for whether a whitespace-delimited class string contains a token.
 *
 * @param classValue Class attribute value.
 * @param token Class name token.
 * @returns True if token is present.
 */
export function hasClassToken(classValue: string, token: string): boolean {
	if (classValue === token) {
		return token.length > 0;
	}
	const tokenLen = token.length;
	const valLen = classValue.length;
	if (tokenLen === 0 || valLen <= tokenLen) {
		return false;
	}
	let idx = classValue.indexOf(token);
	while (idx !== -1) {
		const afterIdx = idx + tokenLen;
		if (
			(idx === 0 || isClassWhitespace(classValue.charCodeAt(idx - 1))) &&
			(afterIdx === valLen || isClassWhitespace(classValue.charCodeAt(afterIdx)))
		) {
			return true;
		}
		idx = classValue.indexOf(token, idx + 1);
	}
	return false;
}

/**
 * Returns "true" if the element is an HTML element that can be disabled.
 *
 * @param element Element.
 * @returns "true" if the element can be disabled.
 */
function canBeDisabled(element: Element): boolean {
	return (
		element[PropertySymbol.namespaceURI] === NamespaceURI.html &&
		(CAN_BE_DISABLED_TAG_NAMES.has(element[PropertySymbol.tagName]!) ||
			!!(<HTMLElement>element)[PropertySymbol.formAssociated])
	);
}

/**
 * Returns "true" if the element is disabled.
 *
 * @see https://html.spec.whatwg.org/multipage/semantics-other.html#concept-element-disabled
 * @param element Element.
 * @returns "true" if the element is disabled.
 */
function isDisabledElement(element: Element): boolean {
	if (!canBeDisabled(element)) {
		return false;
	}
	const tagName = element[PropertySymbol.tagName]!;
	if (tagName === 'OPTION') {
		if (element.hasAttribute('disabled')) {
			return true;
		}
		const parent = <Element | null>element[PropertySymbol.parentNode];
		return (
			!!parent &&
			parent[PropertySymbol.nodeType] === NodeTypeEnum.elementNode &&
			parent[PropertySymbol.namespaceURI] === NamespaceURI.html &&
			parent[PropertySymbol.tagName] === 'OPTGROUP' &&
			parent.hasAttribute('disabled')
		);
	}
	if (
		FIELDSET_INHERITING_TAG_NAMES.has(tagName) ||
		(<HTMLElement>element)[PropertySymbol.formAssociated]
	) {
		return HTMLElementUtility.isEffectivelyDisabled(element);
	}
	return element.hasAttribute('disabled');
}

/**
 * Returns the language of an element, inherited from the closest element with a "lang" or "xml:lang" attribute, or from a "Content-Language" pragma.
 *
 * @see https://html.spec.whatwg.org/multipage/dom.html#language
 * @param element Element.
 * @returns Language tag, or an empty string if unknown.
 */
function getElementLanguage(element: Element): string {
	let current: Node | null = element;
	while (current && current[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
		const currentElement = <Element>current;
		const xmlLang = currentElement.getAttributeNS(NamespaceURI.xml, 'lang');
		if (xmlLang !== null) {
			return xmlLang;
		}
		if (currentElement[PropertySymbol.namespaceURI] === NamespaceURI.html) {
			const htmlLang = currentElement.getAttribute('lang');
			if (htmlLang !== null) {
				return htmlLang;
			}
		}
		current = current[PropertySymbol.parentNode];
	}

	const document = element[PropertySymbol.ownerDocument];
	const metaParents = document?.head
		? document.head[PropertySymbol.elementArray]
		: document?.documentElement?.[PropertySymbol.elementArray];
	if (metaParents) {
		let pragmaLanguage = '';
		for (const child of metaParents) {
			if (
				child[PropertySymbol.tagName] === 'META' &&
				child.getAttribute('http-equiv')?.toLowerCase() === 'content-language'
			) {
				const content = child.getAttribute('content');
				if (content !== null) {
					const candidate = content.split(',', 1)[0].trim();
					if (candidate && !/\s/.test(candidate)) {
						pragmaLanguage = candidate;
					}
				}
			}
		}
		return pragmaLanguage;
	}

	return '';
}

/**
 * Returns the extended language ranges of a ":lang()" argument list (cached).
 *
 * @param rawArguments Raw arguments of ":lang()".
 * @returns Ranges, or null if the arguments are invalid.
 */
function getLangRanges(rawArguments: string): string[] | null {
	let ranges = LANG_RANGES_CACHE.get(rawArguments);
	if (ranges === undefined) {
		ranges = parseLangRanges(rawArguments);
		if (LANG_RANGES_CACHE.size < MAX_LANG_RANGES_CACHE_SIZE) {
			LANG_RANGES_CACHE.set(rawArguments, ranges);
		}
	}
	return ranges;
}

/**
 * Parses a comma-separated ":lang()" argument list into extended language ranges.
 *
 * @param rawArguments Raw arguments of ":lang()".
 * @returns Ranges, or null if the arguments are invalid.
 */
function parseLangRanges(rawArguments: string): string[] | null {
	const segments: string[] = [];
	let current = '';
	let inSingle = false;
	let inDouble = false;
	let escaped = false;

	for (let i = 0; i < rawArguments.length; i++) {
		const char = rawArguments[i];
		if (escaped) {
			current += char;
			escaped = false;
			continue;
		}
		if (char === '\\') {
			current += char;
			escaped = true;
			continue;
		}
		if (char === "'" && !inDouble) {
			inSingle = !inSingle;
		} else if (char === '"' && !inSingle) {
			inDouble = !inDouble;
		} else if (char === ',' && !inSingle && !inDouble) {
			segments.push(current);
			current = '';
			continue;
		}
		current += char;
	}
	if (escaped || inSingle || inDouble) {
		return null;
	}
	segments.push(current);

	const ranges: string[] = [];
	for (const segment of segments) {
		const trimmed = segment.trim();
		if (!trimmed) {
			return null;
		}
		const first = trimmed[0];
		if (
			(first === '"' || first === "'") &&
			trimmed.length >= 2 &&
			trimmed[trimmed.length - 1] === first
		) {
			ranges.push(unescapeCSSValue(trimmed.slice(1, -1)));
			continue;
		}
		if (/[\s"'();]/.test(trimmed) || /^\d/.test(trimmed)) {
			return null;
		}
		const unescaped = unescapeCSSValue(trimmed);
		if (!LANG_RANGE_REGEXP.test(unescaped)) {
			return null;
		}
		ranges.push(unescaped);
	}

	return ranges;
}

/**
 * Unescapes CSS escape sequences.
 *
 * @param value Value.
 * @returns Unescaped value.
 */
function unescapeCSSValue(value: string): string {
	return value.indexOf('\\') === -1
		? value
		: value.replace(CSS_UNESCAPE_REGEXP, (_match, hex: string | undefined, char: string) =>
				hex ? String.fromCodePoint(parseInt(hex, 16)) : char
			);
}

/**
 * Matches a language tag against an extended language range.
 *
 * @see https://www.rfc-editor.org/rfc/rfc4647#section-3.3.2
 * @param language Language tag.
 * @param range Extended language range.
 * @returns "true" if matched.
 */
function matchesLanguageRange(language: string, range: string): boolean {
	if (!range) {
		return false;
	}
	const rangeSubtags = range.toLowerCase().split('-');
	const languageSubtags = language.toLowerCase().split('-');
	if (rangeSubtags.some((subtag) => !subtag) || languageSubtags.some((subtag) => !subtag)) {
		return false;
	}
	if (rangeSubtags[0] !== '*' && rangeSubtags[0] !== languageSubtags[0]) {
		return false;
	}

	let rangeIndex = 1;
	let languageIndex = 1;
	while (rangeIndex < rangeSubtags.length) {
		const subtag = rangeSubtags[rangeIndex];
		if (subtag === '*') {
			rangeIndex++;
			continue;
		}
		if (languageIndex >= languageSubtags.length) {
			return false;
		}
		if (languageSubtags[languageIndex] === subtag) {
			rangeIndex++;
			languageIndex++;
			continue;
		}
		if (languageSubtags[languageIndex].length === 1) {
			return false;
		}
		languageIndex++;
	}

	return true;
}

/**
 * Selector item.
 */
export default class SelectorItem {
	public tagName: string | null;
	public id: string | null;
	public classNames: string[] | null;
	public attributes: ISelectorAttribute[] | null;
	public pseudos: ISelectorPseudo[] | null;
	public isPseudoElement: boolean;
	public combinator: SelectorCombinatorEnum;
	public globalMatchFunction: TGlobalMatchFunction;

	/**
	 * Constructor.
	 *
	 * @param options Options.
	 * @param options.globalMatchFunction Global match function.
	 * @param [options.combinator] Combinator.
	 * @param [options.tagName] Tag name.
	 * @param [options.id] ID.
	 * @param [options.classNames] Class names.
	 * @param [options.attributes] Attributes.
	 * @param [options.pseudos] Pseudos.
	 * @param [options.isPseudoElement] Is pseudo element.
	 * @param [options.ignoreErrors] Ignore errors.
	 */
	constructor(options: {
		globalMatchFunction: TGlobalMatchFunction;
		tagName?: string;
		id?: string;
		classNames?: string[];
		attributes?: ISelectorAttribute[];
		pseudos?: ISelectorPseudo[];
		isPseudoElement?: boolean;
		combinator?: SelectorCombinatorEnum;
	}) {
		this.globalMatchFunction = options!.globalMatchFunction;
		this.tagName = options?.tagName || null;
		this.id = options?.id || null;
		this.classNames = options?.classNames || null;
		this.attributes = options?.attributes || null;
		this.pseudos = options?.pseudos || null;
		this.isPseudoElement = options?.isPseudoElement || false;
		this.combinator = options?.combinator || SelectorCombinatorEnum.none;
	}

	/**
	 * Matches a selector against an element.
	 *
	 * @param scope Scope.
	 * @param element HTML element.
	 * @param [ignoreErrors] Ignores errors.
	 * @returns Result.
	 */
	public match(
		scope: Element | DocumentFragment | null,
		element: Element | ShadowRoot,
		ignoreErrors?: boolean
	): ISelectorMatch | null {
		const priorityWeight = this.matchWeight(scope, element, ignoreErrors);
		return priorityWeight === -1 ? null : { priorityWeight };
	}

	/**
	 * Returns "true" if the selector only consists of ":host" or ":host-context()".
	 *
	 * A shadow host is featureless inside its shadow tree, so only those can match it.
	 *
	 * @returns "true" if it is a host selector.
	 */
	private isHostSelector(): boolean {
		return (
			!this.tagName &&
			!this.id &&
			!this.classNames &&
			!this.attributes &&
			!!this.pseudos &&
			this.pseudos.every((pseudo) => pseudo.name === 'host' || pseudo.name === 'host-context')
		);
	}

	/**
	 * Zero-allocation selector match returning priority weight, or -1 if it does not match.
	 *
	 * @param scope Scope.
	 * @param element HTML element or ShadowRoot.
	 * @param [ignoreErrors] Ignores errors.
	 * @returns Priority weight (>= 0) on match, or -1 on mismatch.
	 */
	public matchWeight(
		scope: Element | DocumentFragment | null,
		element: Element | ShadowRoot,
		ignoreErrors?: boolean
	): number {
		if (this.isPseudoElement) {
			return -1;
		}

		if (element[PropertySymbol.nodeType] === NodeTypeEnum.documentFragmentNode) {
			if (!this.isHostSelector()) {
				return -1;
			}
			element = (<ShadowRoot>element)[PropertySymbol.host]!;
			if (!element) {
				return -1;
			}
		}

		let priorityWeight = 0;

		// Tag name match
		const tagName = this.tagName;
		if (tagName !== null) {
			if (tagName !== '*') {
				const elTag = (<Element>element)[PropertySymbol.tagName]!;
				if (
					elTag !== tagName &&
					((<Element>element)[PropertySymbol.namespaceURI] === NamespaceURI.html ||
						elTag.toUpperCase() !== tagName)
				) {
					return -1;
				}
			}
			priorityWeight += 1;
		}

		// ID Match
		const id = this.id;
		if (id !== null) {
			const attrs = (<Element>element)[PropertySymbol.attributesMap];
			if (attrs === null) {
				return -1;
			}
			const idEntry = attrs[PropertySymbol.attrHasNamespaced]
				? attrs.getNamedItem('id')
				: attrs[PropertySymbol.attrItems]?.get('id');
			const idVal =
				typeof idEntry === 'string' ? idEntry : idEntry ? idEntry[PropertySymbol.value] : null;
			if (idVal !== id) {
				return -1;
			}
			priorityWeight += 100;
		}

		// Class match (zero-allocation direct check on class attribute)
		const classNames = this.classNames;
		if (classNames !== null) {
			const attrs = (<Element>element)[PropertySymbol.attributesMap];
			if (attrs === null) {
				return -1;
			}
			const classEntry = attrs[PropertySymbol.attrHasNamespaced]
				? attrs.getNamedItem('class')
				: attrs[PropertySymbol.attrItems]?.get('class');
			const classValue =
				typeof classEntry === 'string'
					? classEntry
					: classEntry
						? classEntry[PropertySymbol.value]
						: null;
			if (!classValue) {
				return -1;
			}
			const classLen = classNames.length;
			if (classLen === 1) {
				if (!hasClassToken(classValue, classNames[0])) {
					return -1;
				}
				priorityWeight += 10;
			} else {
				for (let i = 0; i < classLen; i++) {
					if (!hasClassToken(classValue, classNames[i])) {
						return -1;
					}
					priorityWeight += 10;
				}
			}
		}

		// Attribute match
		const attributes = this.attributes;
		if (attributes !== null) {
			const attrs = (<Element>element)[PropertySymbol.attributesMap];
			if (attrs === null) {
				return -1;
			}
			const attrItems = attrs[PropertySymbol.attrItems];
			if (!attrItems || attrItems.size === 0) {
				return -1;
			}
			const isNamespaced = attrs[PropertySymbol.attrHasNamespaced];
			for (let i = 0, max = attributes.length; i < max; i++) {
				const attribute = attributes[i];
				let attrVal: string | null;
				if (isNamespaced) {
					const found = attrs.getNamedItem(attribute.name);
					if (!found) {
						return -1;
					}
					attrVal = found[PropertySymbol.value];
				} else {
					const entry = attrItems.get(attribute.name);
					if (entry !== undefined) {
						attrVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
					} else {
						attrVal = attrs[PropertySymbol.getAttributeValue](attribute.name);
						if (attrVal === null) {
							return -1;
						}
					}
				}

				priorityWeight += 10;

				if (attribute.value !== null) {
					if (
						attrVal === null ||
						(attribute.regExp ? !attribute.regExp.test(attrVal) : attribute.value !== attrVal)
					) {
						return -1;
					}
				}
			}
		}

		// Pseudo match
		if (this.pseudos !== null) {
			const pseudoWeight = this.matchPseudoWeight(scope, <Element>element, ignoreErrors);
			if (pseudoWeight === -1) {
				return -1;
			}
			priorityWeight += pseudoWeight;
		}

		return priorityWeight;
	}

	/**
	 * Matches a pseudo selector, returning priorityWeight or -1.
	 *
	 * @param scope Scope.
	 * @param element Element.
	 * @param [ignoreErrors] Ignores errors.
	 * @returns Priority weight or -1.
	 */
	private matchPseudoWeight(
		scope: Element | DocumentFragment | null,
		element: Element,
		ignoreErrors?: boolean
	): number {
		const pseudos = this.pseudos;
		if (!pseudos) {
			return 0;
		}

		const parent = <Element>element[PropertySymbol.parentNode];
		const parentChildren = parent ? parent[PropertySymbol.elementArray] : null;

		let priorityWeight = 0;

		for (let i = 0, max = pseudos.length; i < max; i++) {
			const pseudo = pseudos[i];

			// Validation
			switch (pseudo.name) {
				case 'not':
				case 'nth-child':
				case 'nth-of-type':
				case 'nth-last-child':
				case 'nth-last-of-type':
				case 'is':
				case 'where':
				case 'host-context':
				case 'lang':
					if (!pseudo.arguments || (pseudo.name === 'lang' && !getLangRanges(pseudo.arguments))) {
						if (ignoreErrors) {
							return -1;
						}
						throw new element[PropertySymbol.window].DOMException(
							`Failed to execute 'matches' on '${
								element.constructor.name
							}': '${this.getSelectorString()}' is not a valid selector.`,
							DOMExceptionNameEnum.syntaxError
						);
					}
					break;
			}

			// Check if parent exists
			if (!parent) {
				switch (pseudo.name) {
					case 'first-child':
					case 'last-child':
					case 'only-child':
					case 'first-of-type':
					case 'last-of-type':
					case 'only-of-type':
					case 'nth-child':
					case 'nth-of-type':
					case 'nth-last-child':
					case 'nth-last-of-type':
						return -1;
				}
			}

			const itemWeight = this.matchPseudoItemWeight(
				scope,
				element,
				parentChildren!,
				pseudo,
				ignoreErrors
			);

			if (itemWeight === -1) {
				return -1;
			}

			priorityWeight += itemWeight;
		}

		return priorityWeight;
	}

	/**
	 * Matches a single pseudo selector item, returning priority weight or -1.
	 *
	 * @param scope Scope.
	 * @param element Element.
	 * @param parentChildren Parent children.
	 * @param pseudo Pseudo.
	 * @param [ignoreErrors] Ignores errors.
	 * @returns Priority weight or -1.
	 */
	private matchPseudoItemWeight(
		scope: Element | DocumentFragment | null,
		element: Element,
		parentChildren: Element[],
		pseudo: ISelectorPseudo,
		ignoreErrors?: boolean
	): number {
		switch (pseudo.name) {
			case 'first-child':
				return parentChildren[0] === element ? 10 : -1;
			case 'last-child':
				return parentChildren.length > 0 && parentChildren[parentChildren.length - 1] === element
					? 10
					: -1;
			case 'only-child':
				return parentChildren.length === 1 && parentChildren[0] === element ? 10 : -1;
			case 'first-of-type': {
				const tag = element[PropertySymbol.tagName];
				for (let i = 0, max = parentChildren.length; i < max; i++) {
					const child = parentChildren[i];
					if (child[PropertySymbol.tagName] === tag) {
						return child === element ? 10 : -1;
					}
				}
				return -1;
			}
			case 'last-of-type': {
				const tag = element[PropertySymbol.tagName];
				for (let i = parentChildren.length - 1; i >= 0; i--) {
					const child = parentChildren[i];
					if (child[PropertySymbol.tagName] === tag) {
						return child === element ? 10 : -1;
					}
				}
				return -1;
			}
			case 'only-of-type': {
				const tag = element[PropertySymbol.tagName];
				let isFound = false;
				for (let i = 0, max = parentChildren.length; i < max; i++) {
					const child = parentChildren[i];
					if (child[PropertySymbol.tagName] === tag) {
						if (isFound || child !== element) {
							return -1;
						}
						isFound = true;
					}
				}
				return isFound ? 10 : -1;
			}
			case 'checked':
				if (element[PropertySymbol.tagName] === 'INPUT') {
					return (<HTMLInputElement>element).checked ? 10 : -1;
				}
				if (element[PropertySymbol.tagName] === 'OPTION') {
					return (<HTMLOptionElement>element).selected ? 10 : -1;
				}
				return -1;
			case 'disabled':
				return isDisabledElement(element) ? 10 : -1;
			case 'enabled':
				return canBeDisabled(element) && !isDisabledElement(element) ? 10 : -1;
			case 'lang': {
				const ranges = pseudo.arguments ? getLangRanges(pseudo.arguments) : null;
				if (!ranges) {
					return -1;
				}
				const language = getElementLanguage(element);
				if (!language) {
					return -1;
				}
				for (const range of ranges) {
					if (matchesLanguageRange(language, range)) {
						return 10;
					}
				}
				return -1;
			}
			case 'required':
				return 'required' in element && element.hasAttribute('required') ? 10 : -1;
			case 'invalid':
			case 'valid': {
				// :valid / :invalid only apply to elements that are candidates for constraint validation.
				// Reads validity directly: checkValidity() would dispatch "invalid" events from a selector match.
				if (!('willValidate' in element) || !(<HTMLInputElement>element).willValidate) {
					return -1;
				}
				const isValid = (<HTMLInputElement>element).validity.valid;
				return (pseudo.name === 'invalid' ? !isValid : isValid) ? 10 : -1;
			}
			case 'empty': {
				if (element[PropertySymbol.elementArray].length) {
					return -1;
				}
				// Comments and empty text nodes don't count; any other text (whitespace included) does.
				const childNodes = element[PropertySymbol.nodeArray];
				for (let i = 0, max = childNodes.length; i < max; i++) {
					const child = childNodes[i];
					if (
						child[PropertySymbol.nodeType] === NodeTypeEnum.textNode &&
						(<Text>child)[PropertySymbol.data]
					) {
						return -1;
					}
				}
				return 10;
			}
			case 'root': {
				const root = this.getRootElement(scope);
				return root && element === root ? 10 : -1;
			}
			case 'host':
				if (pseudo.arguments) {
					return element[PropertySymbol.shadowRoot] &&
						this.globalMatchFunction(element, pseudo.arguments, { ignoreErrors: ignoreErrors })
						? 10
						: -1;
				}
				return element[PropertySymbol.shadowRoot] ? 10 : -1;
			case 'host-context':
				return element[PropertySymbol.shadowRoot] &&
					this.globalMatchFunction(element, pseudo.arguments!, { ignoreErrors: ignoreErrors })
					? 10
					: -1;
			case 'not': {
				const items = pseudo.selectorItems!;
				for (let i = 0, max = items.length; i < max; i++) {
					if (items[i].matchWeight(scope, element) !== -1) {
						return -1;
					}
				}
				return 10;
			}
			case 'nth-child': {
				const filter = pseudo.selectorItems?.[0];
				if (!filter) {
					const idx = getSiblingIndex(parentChildren, element);
					return idx !== -1 && pseudo.nthFunction!(idx + 1) ? 10 : -1;
				}
				if (filter.matchWeight(scope, element) === -1) {
					return -1;
				}
				let nthChildIndex = -1;
				for (let i = 0, max = parentChildren.length; i < max; i++) {
					if (filter.matchWeight(scope, parentChildren[i]) !== -1) {
						nthChildIndex++;
					}
					if (parentChildren[i] === element) {
						return nthChildIndex !== -1 && pseudo.nthFunction!(nthChildIndex + 1) ? 10 : -1;
					}
				}
				return -1;
			}
			case 'nth-of-type': {
				const tag = element[PropertySymbol.tagName];
				let nthOfTypeIndex = -1;
				for (let i = 0, max = parentChildren.length; i < max; i++) {
					if (parentChildren[i][PropertySymbol.tagName] === tag) {
						nthOfTypeIndex++;
					}
					if (parentChildren[i] === element) {
						return nthOfTypeIndex !== -1 && pseudo.nthFunction!(nthOfTypeIndex + 1) ? 10 : -1;
					}
				}
				return -1;
			}
			case 'nth-last-child': {
				const filter = pseudo.selectorItems?.[0];
				if (!filter) {
					const idx = getSiblingIndex(parentChildren, element);
					return idx !== -1 && pseudo.nthFunction!(parentChildren.length - idx) ? 10 : -1;
				}
				if (filter.matchWeight(scope, element) === -1) {
					return -1;
				}
				let nthLastChildIndex = -1;
				for (let i = parentChildren.length - 1; i >= 0; i--) {
					if (filter.matchWeight(scope, parentChildren[i]) !== -1) {
						nthLastChildIndex++;
					}
					if (parentChildren[i] === element) {
						return nthLastChildIndex !== -1 && pseudo.nthFunction!(nthLastChildIndex + 1) ? 10 : -1;
					}
				}
				return -1;
			}
			case 'nth-last-of-type': {
				const tag = element[PropertySymbol.tagName];
				let nthLastOfTypeIndex = -1;
				for (let i = parentChildren.length - 1; i >= 0; i--) {
					if (parentChildren[i][PropertySymbol.tagName] === tag) {
						nthLastOfTypeIndex++;
					}
					if (parentChildren[i] === element) {
						return nthLastOfTypeIndex !== -1 && pseudo.nthFunction!(nthLastOfTypeIndex + 1)
							? 10
							: -1;
					}
				}
				return -1;
			}
			case 'target': {
				const hash = element[PropertySymbol.ownerDocument].location.hash;
				if (!hash) {
					return -1;
				}
				return element[PropertySymbol.isConnected] && element.id === hash.slice(1) ? 10 : -1;
			}
			case 'is': {
				let priorityWeightForIs = 0;
				if (!pseudo.selectorItems) {
					return -1;
				}
				for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
					const w = pseudo.selectorItems[i].matchWeight(scope, element);
					if (w !== -1 && priorityWeightForIs < w) {
						priorityWeightForIs = w;
					}
				}
				return priorityWeightForIs ? priorityWeightForIs : -1;
			}
			case 'where': {
				if (!pseudo.selectorItems) {
					return -1;
				}
				for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
					if (pseudo.selectorItems[i].matchWeight(scope, element) !== -1) {
						return 0;
					}
				}
				return -1;
			}
			case 'has': {
				let priorityWeightForHas = 0;
				if (pseudo.arguments && pseudo.selectorItems) {
					if (pseudo.arguments[0] === '+') {
						const nextSibling = element.nextElementSibling;
						if (!nextSibling) {
							return -1;
						}
						for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
							const w = pseudo.selectorItems[i].matchWeight(scope, nextSibling);
							if (w !== -1 && priorityWeightForHas < w) {
								priorityWeightForHas = w;
							}
						}
					} else if (pseudo.arguments[0] === '>') {
						const children = element[PropertySymbol.elementArray];
						for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
							const selectorItem = pseudo.selectorItems[i];
							for (let j = 0, cMax = children.length; j < cMax; j++) {
								const w = selectorItem.matchWeight(scope, children[j]);
								if (w !== -1 && priorityWeightForHas < w) {
									priorityWeightForHas = w;
									break;
								}
							}
						}
					} else {
						for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
							const w = this.matchChildOfElementWeight(
								scope,
								pseudo.selectorItems[i],
								element,
								ignoreErrors
							);
							if (w !== -1 && priorityWeightForHas < w) {
								priorityWeightForHas = w;
							}
						}
					}
				}
				return priorityWeightForHas ? priorityWeightForHas : -1;
			}
			case 'focus':
			case 'focus-visible': {
				// Reads the focused element directly, as "document.activeElement" falls back to the body when nothing is focused.
				const focused = element[PropertySymbol.ownerDocument][PropertySymbol.activeElement];
				return focused === element && focused[PropertySymbol.isConnected] ? 10 : -1;
			}
			case 'focus-within': {
				// Matches the focused element and its ancestors, including shadow hosts of a focused element in a shadow tree.
				const focused = element[PropertySymbol.ownerDocument][PropertySymbol.activeElement];
				if (!focused || !focused[PropertySymbol.isConnected]) {
					return -1;
				}
				let node: Node | null = focused;
				while (node) {
					if (node === element) {
						return 10;
					}
					node = node[PropertySymbol.parentNode] || (<ShadowRoot>node)[PropertySymbol.host] || null;
				}
				return -1;
			}
			case 'popover-open':
				return (<HTMLElement>element)[PropertySymbol.popoverOpen] ? 10 : -1;
			case 'scope':
				return scope && scope === element ? 10 : -1;
			default:
				return -1;
		}
	}

	/**
	 * Matches a selector item against children of an element.
	 *
	 * @param scope Scope.
	 * @param selectorItem Selector item.
	 * @param element Element.
	 * @param [ignoreErrors] Ignores errors.
	 * @returns Priority weight or -1.
	 */
	private matchChildOfElementWeight(
		scope: Element | DocumentFragment | null,
		selectorItem: SelectorItem,
		element: Element,
		ignoreErrors?: boolean
	): number {
		const children = element[PropertySymbol.elementArray];
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const w = selectorItem.matchWeight(scope, child, ignoreErrors);
			if (w !== -1) {
				return w;
			}
			if (child[PropertySymbol.elementArray].length > 0) {
				const childW = this.matchChildOfElementWeight(scope, selectorItem, child, ignoreErrors);
				if (childW !== -1) {
					return childW;
				}
			}
		}
		return -1;
	}

	/**
	 * Returns the selector string.
	 *
	 * @returns Selector string.
	 */
	private getSelectorString(): string {
		return `${this.tagName ? this.tagName.toLowerCase() : ''}${this.id ? `#${this.id}` : ''}${
			this.classNames ? `.${this.classNames.join('.')}` : ''
		}${
			this.attributes
				? this.attributes
						.map(
							(attribute) =>
								`[${attribute.name}${
									attribute.value ? `${attribute.operator || ''}="${attribute.value}"` : ''
								}]`
						)
						.join('')
				: ''
		}${
			this.pseudos
				? this.pseudos
						.map((pseudo) => `:${pseudo.name}${pseudo.arguments ? `(${pseudo.arguments})` : ''}`)
						.join('')
				: ''
		}`;
	}

	/**
	 * Returns the root element.
	 *
	 * @param scope Scope.
	 * @returns Root element.
	 */
	private getRootElement(
		scope: Element | DocumentFragment | null
	): Element | DocumentFragment | null {
		return (
			scope?.[PropertySymbol.ownerDocument]?.documentElement ||
			scope?.[PropertySymbol.window].document?.documentElement ||
			null
		);
	}
}
