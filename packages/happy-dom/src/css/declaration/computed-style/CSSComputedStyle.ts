import type ShadowRoot from '../../../nodes/shadow-root/ShadowRoot.js';
import * as PropertySymbol from '../../../PropertySymbol.js';
import type Element from '../../../nodes/element/Element.js';
import type Document from '../../../nodes/document/Document.js';
import type HTMLStyleElement from '../../../nodes/html-style-element/HTMLStyleElement.js';
import type HTMLLinkElement from '../../../nodes/html-link-element/HTMLLinkElement.js';
import type NodeList from '../../../nodes/node/NodeList.js';
import CSSPropertyManager from '../property-manager/CSSPropertyManager.js';
import NodeTypeEnum from '../../../nodes/node/NodeTypeEnum.js';
import CSSRuleTypeEnum from '../../CSSRuleTypeEnum.js';
import type CSSMediaRule from '../../rules/CSSMediaRule.js';
import type CSSRule from '../../CSSRule.js';
import type CSSStyleRule from '../../rules/CSSStyleRule.js';
import CSSComputedStyleElementDefault from './config/CSSComputedStyleElementDefault.js';
import CSSComputedStyleUserAgent from './config/CSSComputedStyleUserAgent.js';
import CSSComputedStyleInheritedProperties from './config/CSSComputedStyleInheritedProperties.js';
import CSSComputedStyleInitialValues from './config/CSSComputedStyleInitialValues.js';
import CSSComputedStyleMeasurementProperties from './config/CSSComputedStyleMeasurementProperties.js';
import CSSTextParser from '../utilities/CSSTextParser.js';
import QuerySelector from '../../../query-selector/QuerySelector.js';
import CSSMeasurementConverter from '../utilities/CSSMeasurementConverter.js';
import MediaQueryList from '../../../match-media/MediaQueryList.js';
import WindowBrowserContext from '../../../window/WindowBrowserContext.js';
import type CSSSupportsRule from '../../rules/CSSSupportsRule.js';
import CSSScopeRule from '../../rules/CSSScopeRule.js';
import type CSSStyleSheet from '../../CSSStyleSheet.js';
import CSSVariableFormatter from '../property-manager/utilities/CSSVariableFormatter.js';
import type HTMLElement from '../../../nodes/html-element/HTMLElement.js';
import type Node from '../../../nodes/node/Node.js';
import type SelectorItem from '../../../query-selector/SelectorItem.js';
import NamespaceURI from '../../../config/NamespaceURI.js';
import StringUtility from '../../../utilities/StringUtility.js';

const CSS_MEASUREMENT_REGEXP = /[0-9.]+(px|rem|em|vw|vh|%|vmin|vmax|cm|mm|in|pt|pc|Q)/g;
const EMPTY_SHEETS: CSSStyleSheet[] = [];
const SINGLE_SHEET_HOLDER: CSSStyleSheet[] = [<CSSStyleSheet>(<unknown>null)];

interface IResolvedEntry {
	key: string;
	prop: { value: string; important: boolean };
	inherited: boolean;
}

interface IParsedDeclarations {
	cssText: string;
	rules: Array<{ name: string; value: string; important: boolean }>;
	variables: { [k: string]: string };
	hasVariables: boolean;
	hasInherit: boolean;
	resolvedEntries: IResolvedEntry[] | null;
}

interface IIndexedStyleEntry {
	rule: CSSStyleRule;
	selectorItems: SelectorItem[];
	order: number;
	trivialWeight: number;
}

interface IStyleSheetRuleIndex {
	ruleCount: number;
	byId: Map<string, IIndexedStyleEntry[]>;
	byClass: Map<string, IIndexedStyleEntry[]>;
	byTag: Map<string, IIndexedStyleEntry[]>;
	universal: IIndexedStyleEntry[];
	conditionalRules: Array<{ rule: CSSRule; order: number }>;
	hasSiblingSelectors: boolean;
}

type IMatchedRule = {
	rule: CSSStyleRule | null;
	cssText: string | null;
	priorityWeight: number;
	order: number;
};

type IStyleAndElement = {
	element: Element | ShadowRoot | Document | null;
	matchedRules: IMatchedRule[];
	propertyManager: CSSPropertyManager | null;
};

/**
 * Prepended to the default element CSS, as the initial value of "display" is "inline".
 */
const INITIAL_DISPLAY_CSS = 'display: inline;';

/**
 * Returns "true" if a selector may contain a sibling combinator ("+" or "~"), which makes the computed style depend on previous siblings.
 *
 * Other uses of the characters (e.g. ":nth-child(2n+1)") only cause unnecessary cache invalidation.
 *
 * @param selectorText Selector text.
 * @returns "true" if the selector may contain a sibling combinator.
 */
function hasSiblingCombinator(selectorText: string): boolean {
	return selectorText.indexOf('+') !== -1 || selectorText.indexOf('~') !== -1;
}

const DEFAULT_CSS_PARSED_CACHE: Map<string, IParsedDeclarations> = new Map();

function buildParsedDeclarations(cssText: string): IParsedDeclarations {
	const res = CSSTextParser.parse(cssText);
	const rules = res.rules;
	const variables = res.variables;
	let hasVariables = false;
	for (const _ in variables) {
		hasVariables = true;
		break;
	}

	// Pre-resolve static declarations when there are no CSS variables, no 'inherit',
	// no 'font-size', and no convertible measurement units.
	let canPreResolve = !hasVariables;
	if (canPreResolve) {
		for (let i = 0, max = rules.length; i < max; i++) {
			const r = rules[i];
			const val = r.value.trim();
			if (
				!val ||
				val === 'inherit' ||
				val.indexOf('var(') !== -1 ||
				r.name === 'font-size' ||
				r.name === 'font' ||
				((<any>CSSComputedStyleMeasurementProperties)[r.name] && mayNeedMeasurementConversion(val))
			) {
				canPreResolve = false;
				break;
			}
		}
	}

	let resolvedEntries: IResolvedEntry[] | null = null;
	if (canPreResolve) {
		const pm = new CSSPropertyManager();
		const inheritedKeys: { [k: string]: boolean } = {};
		let anyNeedsMeasurement = false;
		for (let i = 0, max = rules.length; i < max; i++) {
			const r = rules[i];
			const val = r.value.trim();
			if (!pm.get(r.name)?.important || r.important) {
				const affected = pm.set(r.name, val, r.important);
				const isInh = !!(<any>CSSComputedStyleInheritedProperties)[r.name];
				for (let k = 0, kMax = affected.length; k < kMax; k++) {
					const key = affected[k];
					const prop = pm.properties[key];
					if (
						prop &&
						(key === 'font-size' ||
							((<any>CSSComputedStyleMeasurementProperties)[key] &&
								mayNeedMeasurementConversion(prop.value)))
					) {
						anyNeedsMeasurement = true;
						break;
					}
					if (isInh) {
						inheritedKeys[key] = true;
					}
				}
				if (anyNeedsMeasurement) {
					break;
				}
			}
		}
		if (!anyNeedsMeasurement) {
			const entries: IResolvedEntry[] = [];
			const props = pm.properties;
			for (const key in props) {
				entries.push({
					key,
					prop: props[key],
					inherited: !!inheritedKeys[key] || !!(<any>CSSComputedStyleInheritedProperties)[key]
				});
			}
			resolvedEntries = entries;
		}
	}

	return {
		cssText,
		rules,
		variables,
		hasVariables,
		hasInherit: cssText.indexOf('inherit') !== -1,
		resolvedEntries
	};
}

/**
 * Returns the value a declaration with the "inherit" keyword takes from the parent's inherited properties.
 *
 * @param parentInherited Inherited properties of the parent.
 * @param name Property name.
 * @returns Value, or null if the parent has no value to inherit.
 */
function getInheritValue(
	parentInherited: { [k: string]: { value: string; important: boolean } } | null,
	name: string
): string | null {
	if (parentInherited === null) {
		return null;
	}
	const direct = parentInherited[name];
	if (direct) {
		return direct.value;
	}
	// Shorthands (e.g. "font") are composed from their longhands.
	const parentPropertyManager = new CSSPropertyManager();
	parentPropertyManager.properties = parentInherited;
	return parentPropertyManager.get(name)?.value || null;
}

/**
 * Adds the declarations of the user agent rules that match an element.
 *
 * @param element Element.
 * @param parsedChunks Parsed declarations to add to.
 * @param important "true" to add the rules with important declarations, "false" to add the others.
 */
function addUserAgentDeclarations(
	element: Element,
	parsedChunks: IParsedDeclarations[],
	important: boolean
): void {
	for (let i = 0, max = CSSComputedStyleUserAgent.length; i < max; i++) {
		const rule = CSSComputedStyleUserAgent[i];
		if (
			rule.important === important &&
			element.hasAttribute(rule.attribute) &&
			QuerySelector.matches(element, rule.selector, { ignoreErrors: true })
		) {
			parsedChunks.push(getParsedDefaultCSS(rule.cssText));
		}
	}
}

/**
 * Computes the custom properties declared on an element.
 *
 * The var() references in a custom property are substituted on the element that declares it, against the custom properties of that same element, so that children inherit the substituted values. Custom properties in a reference cycle are invalid, which is represented by an empty string so that they hide a value further up the tree.
 *
 * @see https://www.w3.org/TR/css-variables-1/#cycles
 * @param parsedChunks Parsed declarations of the element in cascade order.
 * @param inherited Computed custom properties inherited from the parent element.
 * @returns Computed values of the declared custom properties, or null if none are declared.
 */
function computeDeclaredVariables(
	parsedChunks: IParsedDeclarations[],
	inherited: { [k: string]: string } | null
): { [k: string]: string } | null {
	let declared: { [k: string]: string } | null = null;
	let importantNames: Set<string> | null = null;
	for (let c = 0, cMax = parsedChunks.length; c < cMax; c++) {
		if (!parsedChunks[c].hasVariables) {
			continue;
		}
		const rules = parsedChunks[c].rules;
		for (let r = 0, rMax = rules.length; r < rMax; r++) {
			const rule = rules[r];
			const name = rule.name;
			if (name.charCodeAt(0) !== 45 || name.charCodeAt(1) !== 45) {
				continue;
			}
			if (rule.important || importantNames === null || !importantNames.has(name)) {
				if (declared === null) {
					declared = {};
				}
				declared[name] = rule.value.trim();
				if (rule.important) {
					if (importantNames === null) {
						importantNames = new Set();
					}
					importantNames.add(name);
				}
			}
		}
	}

	if (declared === null) {
		return null;
	}

	// Declared values shadow the inherited ones, which are already computed.
	const scope: { [k: string]: string } = inherited
		? Object.assign(Object.create(inherited), declared)
		: declared;
	const computed: { [k: string]: string } = {};
	for (const name in declared) {
		const value = declared[name];
		if (value.indexOf('var(') !== -1) {
			computed[name] = CSSVariableFormatter.resolveVariables(value, scope, name);
			continue;
		}
		// An empty value is the guaranteed-invalid value, which makes var() use its fallback.
		switch (getCSSWideKeyword(value)) {
			case 'initial':
				computed[name] = '';
				break;
			case 'inherit':
			case 'unset':
			case 'revert':
			case 'revert-layer':
				// Custom properties are inherited, and no user agent, user or layered style sets them.
				computed[name] = (inherited && inherited[name]) || '';
				break;
			default:
				computed[name] = value;
		}
	}
	return computed;
}

/**
 * Returns the CSS-wide keyword a value consists of, which may be surrounded by comments.
 *
 * @param value Value.
 * @returns Keyword in lower case, or null if the value is not a CSS-wide keyword.
 */
function getCSSWideKeyword(value: string): string | null {
	// Cheap rejection: the shortest keyword is "unset" and a keyword starts with "i", "u", "r" or a comment.
	const first = value.charCodeAt(0) | 0x20;
	if (value.length < 5 || (first !== 105 && first !== 117 && first !== 114 && first !== 47)) {
		return null;
	}
	const keyword = (value.indexOf('/*') !== -1 ? value.replace(/\/\*[\s\S]*?\*\//g, ' ') : value)
		.trim()
		.toLowerCase();
	switch (keyword) {
		case 'initial':
		case 'inherit':
		case 'unset':
		case 'revert':
		case 'revert-layer':
			return keyword;
		default:
			return null;
	}
}

/**
 * Gets or parses a static CSS text string from the default element CSS cache.
 *
 * @param cssText CSS text.
 * @returns Parsed declarations.
 */
function getParsedDefaultCSS(cssText: string): IParsedDeclarations {
	let parsed = DEFAULT_CSS_PARSED_CACHE.get(cssText);
	if (!parsed) {
		parsed = buildParsedDeclarations(cssText);
		DEFAULT_CSS_PARSED_CACHE.set(cssText, parsed);
	}
	return parsed;
}

/**
 * Gets or parses declarations for a CSSStyleRule, caching by cssText identity.
 *
 * @param rule CSSStyleRule.
 * @returns Parsed declarations.
 */
function getParsedRuleDeclarations(rule: CSSStyleRule): IParsedDeclarations {
	const cssText = rule[PropertySymbol.cssText];
	const cached = <IParsedDeclarations | null>rule[PropertySymbol.parsedDeclarations];
	if (cached && cached.cssText === cssText) {
		return cached;
	}
	const parsed = buildParsedDeclarations(cssText);
	rule[PropertySymbol.parsedDeclarations] = parsed;
	return parsed;
}

/**
 * Fast check for whether a CSS value might contain a non-px convertible measurement unit.
 *
 * @param value CSS property value.
 * @returns True if value may contain rem/em/vw/vh/%/cm/mm/in/pt/pc/Q/vmin/vmax.
 */
function mayNeedMeasurementConversion(value: string): boolean {
	const len = value.length;
	let hasDigit = false;
	for (let i = 0; i < len; i++) {
		const c = value.charCodeAt(i);
		if (c >= 48 && c <= 57) {
			hasDigit = true;
		} else if (hasDigit) {
			// Check if followed by a non-px unit start: %, r(em), e(m), v(w/h/min/max), c(m), m(m), i(n), p(t/c), Q
			if (
				c === 37 ||
				c === 114 ||
				c === 101 ||
				c === 118 ||
				c === 99 ||
				c === 109 ||
				c === 105 ||
				c === 81
			) {
				return true;
			}
			if (c === 112 && i + 1 < len && value.charCodeAt(i + 1) !== 120) {
				// 'p' not followed by 'x' (e.g. pt, pc)
				return true;
			}
			if (c !== 46) {
				// Reset hasDigit after non-dot non-digit
				hasDigit = false;
			}
		}
	}
	return false;
}

/**
 * Checks if charCode is ASCII whitespace for class attribute tokenization.
 *
 * @param c Char code.
 * @returns True if whitespace.
 */
function isWhitespace(c: number): boolean {
	return c === 32 || c === 9 || c === 10 || c === 13 || c === 12;
}

/**
 * CSS Style Declaration utility
 */
export default class CSSComputedStyle {
	private static sharedInstance: CSSComputedStyle = new CSSComputedStyle(<any>null);
	private element: Element;

	/**
	 * Constructor.
	 *
	 * @param element Element.
	 * @param [computed] Computed.
	 */
	constructor(element: Element) {
		this.element = element;
	}

	/**
	 * Static fast path that avoids allocating a CSSComputedStyle instance per call.
	 *
	 * @param element Element.
	 * @returns Property manager.
	 */
	public static getComputedStyle(element: Element): CSSPropertyManager {
		const inst = this.sharedInstance;
		const prevElement = inst.element;
		inst.element = element;
		try {
			return inst.getComputedStyle();
		} finally {
			inst.element = prevElement;
		}
	}

	/**
	 * Returns the computed value of a property that the computed property manager of an element has no value for.
	 *
	 * A custom property has the value it inherits from the closest ancestor that sets it.
	 * Other properties have their initial value when it is listed in "CSSComputedStyleInitialValues".
	 *
	 * @param element Element.
	 * @param propertyManager Computed property manager of the element.
	 * @param name Property name in kebab case.
	 * @returns Property value.
	 */
	public static getUnsetPropertyValue(
		element: Element,
		propertyManager: CSSPropertyManager,
		name: string
	): string {
		if (typeof name !== 'string' || !element[PropertySymbol.isConnected]) {
			return '';
		}

		if (name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45) {
			// The computed custom properties of the element, including the inherited ones.
			return element[PropertySymbol.computedStyleCache]?.cssVariables?.[name] || '';
		}

		const initialValue = CSSComputedStyleInitialValues[name];
		const properties = propertyManager.properties;

		// The type check ignores names that the config inherits from Object.prototype (e.g. "constructor").
		if (typeof initialValue?.value !== 'string' || properties['all']) {
			return '';
		}

		// The value of the property is unknown when another property that sets it is declared.
		for (const dependency of initialValue.dependsOn) {
			if (properties[dependency]) {
				return '';
			}
		}

		return initialValue.value;
	}

	/**
	 * Returns style sheets.
	 *
	 * @returns Style sheets.
	 */
	public getComputedStyle(): CSSPropertyManager {
		if (!this.element[PropertySymbol.isConnected]) {
			return new CSSPropertyManager();
		}

		const cacheResult = this.getCachedPropertyManager(this.element);

		if (cacheResult) {
			return cacheResult;
		}

		const window = this.element[PropertySymbol.window];
		const settings =
			window[PropertySymbol.browserSettings] || new WindowBrowserContext(window).getSettings();
		const ownerDocument = this.element[PropertySymbol.ownerDocument];

		// Fast path for light-DOM elements with no ShadowRoot ancestors:
		// avoids allocating ShadowRoot arrays, avoids O(N^2) unshift(), and avoids wrapper objects for cached ancestors.
		if ((this.element[PropertySymbol.rootNode] || ownerDocument) === ownerDocument) {
			let hasShadowAncestor = false;
			const uncachedReversed: Array<IStyleAndElement> = [];
			const cachedAncestors: Element[] = [];
			let deepestCachedPm: CSSPropertyManager | null = null;
			let deepestCachedEntry: {
				result: CSSPropertyManager | null;
				inherited?: { [k: string]: { value: string; important: boolean } } | null;
				cssVariables?: { [k: string]: string } | null;
			} | null = null;
			let deepestCachedEl: Element | null = null;
			let htmlFontSize: string | number = 16;

			let cur: Node | null = this.element;
			while (cur && cur !== ownerDocument) {
				if (cur[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
					const curEl = <Element>cur;
					if (curEl[PropertySymbol.shadowRoot]) {
						hasShadowAncestor = true;
						break;
					}
					const entry = curEl[PropertySymbol.computedStyleCache];
					const pm = entry?.result || null;
					if (pm !== null && deepestCachedPm === null) {
						deepestCachedPm = pm;
						deepestCachedEntry = entry;
						deepestCachedEl = curEl;
					}
					if (deepestCachedPm !== null) {
						cachedAncestors.push(curEl);
						if (curEl[PropertySymbol.tagName] === 'HTML') {
							const fs = pm?.properties['font-size'];
							if (fs) {
								htmlFontSize = fs.value;
							}
						}
					} else {
						uncachedReversed.push({
							element: curEl,
							matchedRules: [],
							propertyManager: null
						});
					}
				}
				cur = cur[PropertySymbol.parentNode];
			}

			if (!hasShadowAncestor && cur === ownerDocument) {
				const uncachedLen = uncachedReversed.length;
				// Reverse into top-down order
				const uncached: Array<IStyleAndElement> = new Array(uncachedLen);
				for (let i = 0; i < uncachedLen; i++) {
					uncached[i] = uncachedReversed[uncachedLen - 1 - i];
				}

				const styleSheets = this.getStyleSheets(ownerDocument);
				if (styleSheets.length > 0 && uncachedLen > 0) {
					let orderOffset = 0;
					let allDocElements: Array<IStyleAndElement> | undefined = undefined;
					for (let s = 0, sMax = styleSheets.length; s < sMax; s++) {
						const sheet = styleSheets[s];
						const idx = this.getOrBuildRuleIndex(sheet);
						if (idx.conditionalRules.length > 0 && !allDocElements) {
							allDocElements = [];
							for (let a = cachedAncestors.length - 1; a >= 0; a--) {
								allDocElements.push({
									element: cachedAncestors[a],
									matchedRules: [],
									propertyManager: null
								});
							}
							for (let u = 0; u < uncachedLen; u++) {
								allDocElements.push(uncached[u]);
							}
						}
						orderOffset = this.matchStyleSheet(sheet, uncached, allDocElements, orderOffset);
					}
				}

				let dstInherited: { [k: string]: { value: string; important: boolean } } | null = null;
				let inheritedShared = false;
				let cssVariables: { [k: string]: string } | null = null;
				let varsShared = false;
				let rootFontSize: string | number = htmlFontSize;
				let parentFontSize: string | number = 16;
				const renderMeasurements = !settings?.disableComputedStyleRendering;

				let propertyManager: CSSPropertyManager;
				if (deepestCachedPm !== null) {
					const srcProps = deepestCachedPm.properties;
					const cachedVars = deepestCachedEntry!.cssVariables;
					const hasCachedVars = cachedVars !== undefined;
					if (cachedVars) {
						cssVariables = cachedVars;
						varsShared = true;
					}
					if (deepestCachedEntry!.inherited !== undefined) {
						dstInherited = deepestCachedEntry!.inherited;
						inheritedShared = true;
					} else {
						for (const name in srcProps) {
							const prop = srcProps[name];
							if (!hasCachedVars && name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45) {
								if (cssVariables === null) {
									cssVariables = {};
								}
								cssVariables[name] = prop.value;
							}
							if ((<any>CSSComputedStyleInheritedProperties)[name]) {
								if (dstInherited === null) {
									dstInherited = {};
								}
								dstInherited[name] = prop;
							}
						}
						deepestCachedEntry!.inherited = dstInherited;
						if (!hasCachedVars) {
							deepestCachedEntry!.cssVariables = cssVariables;
						}
						inheritedShared = true;
						varsShared = true;
					}
					const fs = srcProps['font-size'];
					if (fs) {
						if (deepestCachedEl![PropertySymbol.tagName] === 'HTML') {
							rootFontSize = fs.value;
						} else {
							parentFontSize = fs.value;
						}
					}
					propertyManager = new CSSPropertyManager();
					if (dstInherited !== null) {
						Object.assign(propertyManager.properties, dstInherited);
					}
				} else {
					propertyManager = new CSSPropertyManager();
				}

				const cachedAncLen = cachedAncestors.length;
				for (let i = 0; i < uncachedLen; i++) {
					const item = uncached[i];
					const el = <Element>item.element;
					const isLast = i === uncachedLen - 1;
					const matchedRules = item.matchedRules;

					if (matchedRules.length > 1) {
						matchedRules.sort((a, b) => a.priorityWeight - b.priorityWeight || a.order - b.order);
					}

					const parsedChunks: IParsedDeclarations[] = [];
					// Copy-on-write keeps this the parent's inherited properties while the element is processed.
					const parentInherited = dstInherited;

					const defaultCSS = (<any>CSSComputedStyleElementDefault)[el[PropertySymbol.tagName]!];
					// The initial value of "display" is "inline" for elements without a default.
					if (typeof defaultCSS === 'string' || !defaultCSS) {
						parsedChunks.push(getParsedDefaultCSS(INITIAL_DISPLAY_CSS + (defaultCSS || '')));
					} else {
						let defaultText = INITIAL_DISPLAY_CSS;
						for (const key in defaultCSS) {
							if (key === 'default' || !!(<any>el)[key]) {
								defaultText += defaultCSS[key];
							}
						}
						parsedChunks.push(getParsedDefaultCSS(defaultText));
					}

					addUserAgentDeclarations(el, parsedChunks, false);

					for (let r = 0, rMax = matchedRules.length; r < rMax; r++) {
						const m = matchedRules[r];
						if (m.rule) {
							parsedChunks.push(getParsedRuleDeclarations(m.rule));
						} else if (m.cssText) {
							parsedChunks.push(buildParsedDeclarations(m.cssText));
						}
					}

					const attrs = el[PropertySymbol.attributesMap];
					const styleEntry =
						attrs === null
							? null
							: attrs[PropertySymbol.attrHasNamespaced]
								? attrs.getNamedItem('style')
								: attrs[PropertySymbol.attrItems]?.get('style');
					const elementStyleAttribute =
						typeof styleEntry === 'string'
							? styleEntry
							: styleEntry
								? styleEntry[PropertySymbol.value]
								: null;
					if (elementStyleAttribute) {
						parsedChunks.push(buildParsedDeclarations(elementStyleAttribute));
					}

					addUserAgentDeclarations(el, parsedChunks, true);

					const declaredVariables = computeDeclaredVariables(parsedChunks, cssVariables);
					if (declaredVariables !== null) {
						if (cssVariables === null) {
							cssVariables = {};
							varsShared = false;
						} else if (varsShared) {
							cssVariables = Object.assign({}, cssVariables);
							varsShared = false;
						}
						Object.assign(cssVariables, declaredVariables);
					}

					const dstProps = propertyManager.properties;
					for (let c = 0, cMax = parsedChunks.length; c < cMax; c++) {
						const chunk = parsedChunks[c];
						const resolved = chunk.resolvedEntries;
						if (resolved !== null) {
							for (let k = 0, kMax = resolved.length; k < kMax; k++) {
								const entry = resolved[k];
								const existing = dstProps[entry.key];
								if (!existing || !existing.important || entry.prop.important) {
									dstProps[entry.key] = entry.prop;
									if (!isLast && entry.inherited) {
										if (dstInherited === null) {
											dstInherited = {};
											inheritedShared = false;
										} else if (inheritedShared) {
											dstInherited = Object.assign({}, dstInherited);
											inheritedShared = false;
										}
										dstInherited[entry.key] = entry.prop;
									}
								}
							}
							continue;
						}

						const rules = chunk.rules;
						for (let r = 0, rMax = rules.length; r < rMax; r++) {
							const rule = rules[r];
							const name = rule.name;
							const rawVal = rule.value.trim();
							const important = rule.important;
							// Custom properties are already computed on this element.
							let parsedValue =
								name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45
									? cssVariables![name]
									: rawVal.indexOf('var(') !== -1
										? CSSVariableFormatter.resolveVariables(rawVal, cssVariables || {})
										: rawVal;

							if (parsedValue === 'inherit') {
								if (propertyManager.get(name)?.important && !important) {
									continue;
								}
								const inheritValue = getInheritValue(parentInherited, name);
								// "inherit" overrides any earlier declaration, also when the parent has no value to inherit.
								if (!inheritValue) {
									propertyManager.remove(name);
									if (!isLast && dstInherited !== null) {
										if (inheritedShared) {
											dstInherited = Object.assign({}, dstInherited);
											inheritedShared = false;
										}
										for (const key in dstInherited) {
											if (!dstProps[key]) {
												delete dstInherited[key];
											}
										}
									}
									continue;
								}
								parsedValue = inheritValue;
							}

							if (parsedValue && (!propertyManager.get(name)?.important || important)) {
								const affectedKeys = propertyManager.set(name, parsedValue, important);

								if (renderMeasurements && affectedKeys.length > 0) {
									for (let k = 0, kMax = affectedKeys.length; k < kMax; k++) {
										const key = affectedKeys[k];
										if (key === 'font-size') {
											const fontSize = dstProps['font-size'];
											if (fontSize) {
												let fsVal = fontSize.value;
												if (mayNeedMeasurementConversion(fsVal)) {
													fsVal = this.parseMeasurementsInValue({
														value: fsVal,
														rootFontSize,
														parentFontSize,
														parentSize: parentFontSize
													});
													dstProps['font-size'] = { value: fsVal, important: fontSize.important };
												}
												if (el[PropertySymbol.tagName] === 'HTML') {
													rootFontSize = fsVal;
												} else {
													parentFontSize = fsVal;
												}
											}
										} else if ((<any>CSSComputedStyleMeasurementProperties)[key]) {
											const property = dstProps[key];
											if (property && mayNeedMeasurementConversion(property.value)) {
												dstProps[key] = {
													value: this.parseMeasurementsInValue({
														value: property.value,
														rootFontSize,
														parentFontSize,
														parentSize: null
													}),
													important: property.important
												};
											}
										}
									}
								}

								if (!isLast && (<any>CSSComputedStyleInheritedProperties)[name]) {
									for (let k = 0, kMax = affectedKeys.length; k < kMax; k++) {
										const key = affectedKeys[k];
										const prop = dstProps[key];
										if (prop) {
											if (dstInherited === null) {
												dstInherited = {};
												inheritedShared = false;
											} else if (inheritedShared) {
												dstInherited = Object.assign({}, dstInherited);
												inheritedShared = false;
											}
											dstInherited[key] = prop;
										}
									}
								}
							}
						}
					}

					propertyManager.applyOverflowComputedValues();

					const cachedResult = {
						result: propertyManager,
						inherited: isLast ? undefined : dstInherited,
						cssVariables
					};
					inheritedShared = true;
					varsShared = true;
					el[PropertySymbol.computedStyleCache] = cachedResult;
					ownerDocument[PropertySymbol.affectsComputedStyleCache].push(cachedResult);

					for (let a = 0; a < cachedAncLen; a++) {
						cachedAncestors[a][PropertySymbol.affectsCache].push(cachedResult);
					}
					for (let a = 0; a < i; a++) {
						uncached[a].element![PropertySymbol.affectsCache].push(cachedResult);
					}

					if (isLast) {
						return propertyManager;
					}

					propertyManager = new CSSPropertyManager();
					if (dstInherited !== null) {
						Object.assign(propertyManager.properties, dstInherited);
					}
				}

				return propertyManager;
			}
		}

		const documentElements: Array<IStyleAndElement> = [];
		const allDocumentElements: Array<IStyleAndElement> = [];
		const parentElements: Array<IStyleAndElement> = [];
		let styleAndElement: IStyleAndElement = {
			element: <Element | ShadowRoot | Document>this.element,
			matchedRules: [],
			propertyManager: null
		};
		const processedCustomElements: Array<IStyleAndElement> = [];
		let shadowRootElements: Array<IStyleAndElement> = [];
		let allShadowRootElements: Array<IStyleAndElement> = [];

		// Walks through all parent elements and stores them in an array with element and matching rules.
		while (styleAndElement.element) {
			if (styleAndElement.element[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
				const rootNode = styleAndElement.element[PropertySymbol.rootNode] || ownerDocument;
				if (rootNode[PropertySymbol.nodeType] === NodeTypeEnum.documentNode) {
					if (!styleAndElement.propertyManager) {
						documentElements.unshift(styleAndElement);
					}
					allDocumentElements.unshift(styleAndElement);
				} else {
					if (!styleAndElement.propertyManager) {
						shadowRootElements.unshift(styleAndElement);
					}
					allShadowRootElements.unshift(styleAndElement);
				}
				parentElements.unshift(styleAndElement);
			}

			if (styleAndElement.element === ownerDocument) {
				if (documentElements.length > 0) {
					const styleSheets = this.getStyleSheets(ownerDocument);
					let orderOffset = 0;

					for (let s = 0, sMax = styleSheets.length; s < sMax; s++) {
						const styleSheet = styleSheets[s];
						orderOffset = this.matchStyleSheet(
							styleSheet,
							documentElements,
							allDocumentElements,
							orderOffset
						);
					}
				}
				styleAndElement = { element: null, matchedRules: [], propertyManager: null };
			} else if (
				styleAndElement.element[PropertySymbol.nodeType] === NodeTypeEnum.documentFragmentNode &&
				(<ShadowRoot>styleAndElement.element)[PropertySymbol.host]
			) {
				const shadowRoot = <ShadowRoot>styleAndElement.element;
				const host = <Element>shadowRoot[PropertySymbol.host];

				styleAndElement = {
					element: host,
					matchedRules: [],
					propertyManager: this.getCachedPropertyManager(host)
				};

				processedCustomElements.push(styleAndElement);
				shadowRootElements.unshift(styleAndElement);
				allShadowRootElements.unshift(styleAndElement);

				const styleSheets = this.getStyleSheets(shadowRoot);
				let orderOffset = 0;
				for (let s = 0, sMax = styleSheets.length; s < sMax; s++) {
					orderOffset = this.matchStyleSheet(
						styleSheets[s],
						shadowRootElements,
						allShadowRootElements,
						orderOffset
					);
				}

				shadowRootElements = [];
				allShadowRootElements = [];
			} else {
				// We need to process any ":host" or ":host-context" selectors within the shadow DOM.
				// We can skip this if the element has already been processed as a custom element before
				if (
					styleAndElement.element[PropertySymbol.nodeType] === NodeTypeEnum.elementNode &&
					(<HTMLElement>styleAndElement.element)[PropertySymbol.shadowRoot] &&
					!processedCustomElements.includes(styleAndElement)
				) {
					const shadowRoot = (<HTMLElement>styleAndElement.element)[PropertySymbol.shadowRoot]!;
					if (!styleAndElement.propertyManager) {
						const styleSheets = this.getStyleSheets(shadowRoot);
						let orderOffset = 0;

						for (let s = 0, sMax = styleSheets.length; s < sMax; s++) {
							orderOffset = this.matchStyleSheet(
								styleSheets[s],
								[styleAndElement],
								undefined,
								orderOffset
							);
						}
					}
				}
				const nextParent = styleAndElement.element[PropertySymbol.parentNode];
				styleAndElement = {
					element: <Element>nextParent,
					matchedRules: [],
					propertyManager: this.getCachedPropertyManager(nextParent)
				};
			}
		}

		// Concatenates all parent element CSS.
		// Fast-forward past consecutive cached ancestors so we only copy once from the deepest cached ancestor!
		const dstInherited: { [k: string]: { value: string; important: boolean } } = {};
		const cssVariables: { [k: string]: string } = {};
		let hasVariables = false;
		let rootFontSize: string | number = 16;
		let parentFontSize: string | number = 16;
		const renderMeasurements = !settings?.disableComputedStyleRendering;

		let startIndex = 0;
		const totalParents = parentElements.length;
		while (startIndex < totalParents && parentElements[startIndex].propertyManager !== null) {
			const pe = parentElements[startIndex];
			if ((<Element>pe.element)[PropertySymbol.tagName] === 'HTML') {
				const fs = pe.propertyManager!.properties['font-size'];
				if (fs) {
					rootFontSize = fs.value;
				}
			}
			startIndex++;
		}

		let propertyManager: CSSPropertyManager;
		if (startIndex > 0) {
			const deepestCached = parentElements[startIndex - 1];
			if (deepestCached.element === this.element) {
				return deepestCached.propertyManager!;
			}
			const cachedVars = (<Element>deepestCached.element)[PropertySymbol.computedStyleCache]
				?.cssVariables;
			if (cachedVars) {
				Object.assign(cssVariables, cachedVars);
				hasVariables = true;
			}
			const srcProps = deepestCached.propertyManager!.properties;
			for (const name in srcProps) {
				const prop = srcProps[name];
				if (cachedVars === undefined && name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45) {
					cssVariables[name] = prop.value;
					hasVariables = true;
				}
				if ((<any>CSSComputedStyleInheritedProperties)[name]) {
					dstInherited[name] = prop;
				}
			}
			const fs = srcProps['font-size'];
			if (fs) {
				if ((<Element>deepestCached.element)[PropertySymbol.tagName] === 'HTML') {
					rootFontSize = fs.value;
				} else {
					parentFontSize = fs.value;
				}
			}
			propertyManager = new CSSPropertyManager();
			propertyManager.properties = Object.assign({}, dstInherited);
		} else {
			propertyManager = new CSSPropertyManager();
		}

		for (let i = startIndex; i < totalParents; i++) {
			const parentElement = parentElements[i];
			if (parentElement.propertyManager) {
				if (parentElement.element === this.element) {
					return parentElement.propertyManager;
				}
				const cachedVars = (<Element>parentElement.element)[PropertySymbol.computedStyleCache]
					?.cssVariables;
				if (cachedVars) {
					Object.assign(cssVariables, cachedVars);
					hasVariables = true;
				}
				const srcProps = parentElement.propertyManager.properties;
				for (const name in srcProps) {
					const prop = srcProps[name];
					if (cachedVars === undefined && name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45) {
						cssVariables[name] = prop.value;
						hasVariables = true;
					}
					if ((<any>CSSComputedStyleInheritedProperties)[name]) {
						dstInherited[name] = prop;
					}
				}
				if (srcProps['font-size']) {
					if ((<Element>parentElement.element)[PropertySymbol.tagName] === 'HTML') {
						rootFontSize = srcProps['font-size'].value;
					} else {
						parentFontSize = srcProps['font-size'].value;
					}
				}
				propertyManager = new CSSPropertyManager();
				propertyManager.properties = Object.assign({}, dstInherited);
			} else {
				const el = <Element>parentElement.element;
				const isLast = i === totalParents - 1;
				const matchedRules = parentElement.matchedRules;

				if (matchedRules.length > 1) {
					matchedRules.sort((a, b) => a.priorityWeight - b.priorityWeight || a.order - b.order);
				}

				const parsedChunks: IParsedDeclarations[] = [];
				let parentInherited: { [k: string]: { value: string; important: boolean } } | null = null;

				// 1. Default element CSS
				const defaultCSS = (<any>CSSComputedStyleElementDefault)[el[PropertySymbol.tagName]!];
				// The initial value of "display" is "inline" for elements without a default.
				if (typeof defaultCSS === 'string' || !defaultCSS) {
					parsedChunks.push(getParsedDefaultCSS(INITIAL_DISPLAY_CSS + (defaultCSS || '')));
				} else {
					let defaultText = INITIAL_DISPLAY_CSS;
					for (const key in defaultCSS) {
						if (key === 'default' || !!(<any>el)[key]) {
							defaultText += defaultCSS[key];
						}
					}
					parsedChunks.push(getParsedDefaultCSS(defaultText));
				}

				addUserAgentDeclarations(el, parsedChunks, false);

				// 2. Matched stylesheet rules (already pre-parsed & cached per CSSStyleRule)
				for (let r = 0, rMax = matchedRules.length; r < rMax; r++) {
					const m = matchedRules[r];
					if (m.rule) {
						parsedChunks.push(getParsedRuleDeclarations(m.rule));
					} else if (m.cssText) {
						parsedChunks.push(buildParsedDeclarations(m.cssText));
					}
				}

				// 3. Inline style attribute
				const attrs = el[PropertySymbol.attributesMap];
				const styleEntry =
					attrs === null
						? null
						: attrs[PropertySymbol.attrHasNamespaced]
							? attrs.getNamedItem('style')
							: attrs[PropertySymbol.attrItems]?.get('style');
				const elementStyleAttribute =
					typeof styleEntry === 'string'
						? styleEntry
						: styleEntry
							? styleEntry[PropertySymbol.value]
							: null;
				if (elementStyleAttribute) {
					parsedChunks.push(buildParsedDeclarations(elementStyleAttribute));
				}

				addUserAgentDeclarations(el, parsedChunks, true);

				// Pass 1: Collect CSS variables across all chunks (matching original full-text variable scope)
				for (let c = 0, cMax = parsedChunks.length; c < cMax; c++) {
					if (parsedChunks[c].hasInherit && parentInherited === null) {
						// The parent's inherited properties, before this element's declarations change them.
						parentInherited = Object.assign({}, dstInherited);
					}
				}
				const declaredVariables = computeDeclaredVariables(parsedChunks, cssVariables);
				if (declaredVariables !== null) {
					Object.assign(cssVariables, declaredVariables);
					hasVariables = true;
				}

				// Pass 2: Apply CSS declarations
				const dstProps = propertyManager.properties;
				for (let c = 0, cMax = parsedChunks.length; c < cMax; c++) {
					const chunk = parsedChunks[c];
					const resolved = chunk.resolvedEntries;
					if (resolved !== null) {
						for (let k = 0, kMax = resolved.length; k < kMax; k++) {
							const entry = resolved[k];
							const existing = dstProps[entry.key];
							if (!existing || !existing.important || entry.prop.important) {
								dstProps[entry.key] = entry.prop;
								if (!isLast && entry.inherited) {
									dstInherited[entry.key] = entry.prop;
								}
							}
						}
						continue;
					}

					const rules = chunk.rules;
					for (let r = 0, rMax = rules.length; r < rMax; r++) {
						const rule = rules[r];
						const name = rule.name;
						const rawVal = rule.value.trim();
						const important = rule.important;
						// Custom properties are already computed on this element.
						let parsedValue =
							name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45
								? cssVariables[name]
								: rawVal.indexOf('var(') !== -1
									? CSSVariableFormatter.resolveVariables(rawVal, cssVariables)
									: rawVal;

						if (parsedValue === 'inherit') {
							if (propertyManager.get(name)?.important && !important) {
								continue;
							}
							// Without a snapshot ("inherit" came from a variable), fall back to the current inherited properties.
							const inheritValue = getInheritValue(parentInherited || dstInherited, name);
							// "inherit" overrides any earlier declaration, also when the parent has no value to inherit.
							if (!inheritValue) {
								propertyManager.remove(name);
								if (!isLast) {
									for (const key in dstInherited) {
										if (!dstProps[key]) {
											delete dstInherited[key];
										}
									}
								}
								continue;
							}
							parsedValue = inheritValue;
						}

						if (parsedValue && (!propertyManager.get(name)?.important || important)) {
							const affectedKeys = propertyManager.set(name, parsedValue, important);

							if (renderMeasurements && affectedKeys.length > 0) {
								for (let k = 0, kMax = affectedKeys.length; k < kMax; k++) {
									const key = affectedKeys[k];
									if (key === 'font-size') {
										const fontSize = dstProps['font-size'];
										if (fontSize) {
											let fsVal = fontSize.value;
											if (mayNeedMeasurementConversion(fsVal)) {
												fsVal = this.parseMeasurementsInValue({
													value: fsVal,
													rootFontSize,
													parentFontSize,
													parentSize: parentFontSize
												});
												dstProps['font-size'] = { value: fsVal, important: fontSize.important };
											}
											if (el[PropertySymbol.tagName] === 'HTML') {
												rootFontSize = fsVal;
											} else {
												parentFontSize = fsVal;
											}
										}
									} else if ((<any>CSSComputedStyleMeasurementProperties)[key]) {
										const property = dstProps[key];
										if (property && mayNeedMeasurementConversion(property.value)) {
											dstProps[key] = {
												value: this.parseMeasurementsInValue({
													value: property.value,
													rootFontSize,
													parentFontSize,
													// TODO: Only "font-size" is supported when using percentage values. Add support for other properties.
													parentSize: null
												}),
												important: property.important
											};
										}
									}
								}
							}

							if (!isLast && (<any>CSSComputedStyleInheritedProperties)[name]) {
								for (let k = 0, kMax = affectedKeys.length; k < kMax; k++) {
									const key = affectedKeys[k];
									const prop = dstProps[key];
									if (prop) {
										dstInherited[key] = prop;
									}
								}
							}
						}
					}
				}

				propertyManager.applyOverflowComputedValues();

				const cachedResult = {
					result: propertyManager,
					cssVariables: hasVariables ? Object.assign({}, cssVariables) : null
				};
				el[PropertySymbol.computedStyleCache] = cachedResult;
				ownerDocument[PropertySymbol.affectsComputedStyleCache].push(cachedResult);

				// All parents of current element affect cache
				for (let a = 0; a < i; a++) {
					const previousParent = parentElements[a];
					previousParent.element![PropertySymbol.affectsCache].push(cachedResult);
					const prevShadowRoot = (<Element>previousParent.element)[PropertySymbol.shadowRoot];
					if (prevShadowRoot) {
						prevShadowRoot[PropertySymbol.affectsCache].push(cachedResult);
					}
				}

				if (isLast) {
					return propertyManager;
				}

				propertyManager = new CSSPropertyManager();
				propertyManager.properties = Object.assign({}, dstInherited);
			}
		}

		propertyManager.applyOverflowComputedValues();
		return propertyManager;
	}

	/**
	 * Returns style sheets for a Document or ShadowRoot.
	 *
	 * @param root Root element.
	 * @returns Style sheets.
	 */
	private getStyleSheets(root: Document | ShadowRoot | null): CSSStyleSheet[] {
		if (!root) {
			return EMPTY_SHEETS;
		}

		const tracked = root[PropertySymbol.styleElements];
		const adopted = (<Document | ShadowRoot>root).adoptedStyleSheets;

		if (!tracked || tracked.size === 0) {
			return adopted && adopted.length > 0 ? adopted : EMPTY_SHEETS;
		}

		if (tracked.size === 1) {
			const onlyEl = <HTMLStyleElement | HTMLLinkElement>tracked.values().next().value;
			if (onlyEl) {
				const tagName = onlyEl[PropertySymbol.tagName];
				const isValid =
					tagName === 'STYLE' ||
					tagName === 'style' ||
					(tagName === 'LINK' && onlyEl.getAttribute('rel') === 'stylesheet');
				const sheet = isValid ? onlyEl.sheet : null;
				if (sheet) {
					if (adopted && adopted.length > 0) {
						return [sheet, ...adopted];
					}
					SINGLE_SHEET_HOLDER[0] = sheet;
					return SINGLE_SHEET_HOLDER;
				}
			}
			return adopted && adopted.length > 0 ? adopted : EMPTY_SHEETS;
		}

		const styleElements = <NodeList<HTMLStyleElement>>(
			root.querySelectorAll('style,link[rel="stylesheet"]')
		);
		const styleSheets: CSSStyleSheet[] = [];

		for (let i = 0, max = styleElements.length; i < max; i++) {
			const sheet = styleElements[i].sheet;
			if (sheet) {
				styleSheets.push(sheet);
			}
		}

		if (adopted && adopted.length > 0) {
			for (let i = 0, max = adopted.length; i < max; i++) {
				styleSheets.push(adopted[i]);
			}
		}

		return styleSheets;
	}

	/**
	 * Builds or retrieves a rule index for a CSSStyleSheet.
	 *
	 * @param styleSheet StyleSheet.
	 * @returns Rule index.
	 */
	private getOrBuildRuleIndex(styleSheet: CSSStyleSheet): IStyleSheetRuleIndex {
		const cssRules = styleSheet.cssRules;
		const cached = <IStyleSheetRuleIndex | null>styleSheet[PropertySymbol.ruleIndex];
		if (cached && cached.ruleCount === cssRules.length) {
			return cached;
		}

		const byId: Map<string, IIndexedStyleEntry[]> = new Map();
		const byClass: Map<string, IIndexedStyleEntry[]> = new Map();
		const byTag: Map<string, IIndexedStyleEntry[]> = new Map();
		const universal: IIndexedStyleEntry[] = [];
		const conditionalRules: Array<{ rule: CSSRule; order: number }> = [];
		let hasSiblingSelectors = false;
		const window = this.element[PropertySymbol.window];
		const scope = this.element[PropertySymbol.ownerDocument].documentElement || this.element;

		for (let i = 0, max = cssRules.length; i < max; i++) {
			const rule = cssRules[i];
			if (rule.type === CSSRuleTypeEnum.styleRule) {
				const styleRule = <CSSStyleRule>rule;
				const selectorText = styleRule[PropertySymbol.selectorText];
				if (!selectorText) {
					continue;
				}
				if (!hasSiblingSelectors && hasSiblingCombinator(selectorText)) {
					hasSiblingSelectors = true;
				}
				const groups = QuerySelector.getSelectorGroups({
					window,
					scope,
					selector: selectorText,
					ignoreErrors: true
				});
				for (let g = 0, gMax = groups.length; g < gMax; g++) {
					const selectorItems = groups[g];
					const len = selectorItems.length;
					if (len === 0) {
						continue;
					}
					const rightmost = selectorItems[len - 1];
					if (rightmost.isPseudoElement) {
						continue;
					}
					if (rightmost.id !== null) {
						const isTrivial =
							len === 1 &&
							rightmost.tagName === null &&
							rightmost.classNames === null &&
							rightmost.attributes === null &&
							rightmost.pseudos === null;
						const entry: IIndexedStyleEntry = {
							rule: styleRule,
							selectorItems,
							order: i,
							trivialWeight: isTrivial ? 100 : -1
						};
						let list = byId.get(rightmost.id);
						if (!list) {
							list = [];
							byId.set(rightmost.id, list);
						}
						list.push(entry);
					} else if (rightmost.classNames !== null && rightmost.classNames.length > 0) {
						const isTrivial =
							len === 1 &&
							rightmost.tagName === null &&
							rightmost.classNames.length === 1 &&
							rightmost.attributes === null &&
							rightmost.pseudos === null;
						const entry: IIndexedStyleEntry = {
							rule: styleRule,
							selectorItems,
							order: i,
							trivialWeight: isTrivial ? 10 : -1
						};
						const keyClass = rightmost.classNames[0];
						let list = byClass.get(keyClass);
						if (!list) {
							list = [];
							byClass.set(keyClass, list);
						}
						list.push(entry);
					} else if (rightmost.tagName !== null && rightmost.tagName !== '*') {
						const isTrivial =
							len === 1 && rightmost.attributes === null && rightmost.pseudos === null;
						const entry: IIndexedStyleEntry = {
							rule: styleRule,
							selectorItems,
							order: i,
							trivialWeight: isTrivial ? 1 : -1
						};
						let list = byTag.get(rightmost.tagName);
						if (!list) {
							list = [];
							byTag.set(rightmost.tagName, list);
						}
						list.push(entry);
					} else {
						universal.push({
							rule: styleRule,
							selectorItems,
							order: i,
							trivialWeight: -1
						});
					}
				}
			} else {
				conditionalRules.push({ rule, order: i });
			}
		}

		const index: IStyleSheetRuleIndex = {
			ruleCount: cssRules.length,
			byId,
			byClass,
			byTag,
			universal,
			conditionalRules,
			hasSiblingSelectors
		};
		styleSheet[PropertySymbol.ruleIndex] = index;
		return index;
	}

	/**
	 * Matches all rules in a CSSStyleSheet against target elements using the rule index.
	 *
	 * @param styleSheet StyleSheet.
	 * @param elements Target elements to compute styles for.
	 * @param scopeElements All elements in scope (for @scope rules).
	 * @param orderOffset Base rule order offset across stylesheets.
	 * @returns Updated orderOffset.
	 */
	private matchStyleSheet(
		styleSheet: CSSStyleSheet,
		elements: IStyleAndElement[],
		scopeElements: IStyleAndElement[] | undefined,
		orderOffset: number
	): number {
		const index = this.getOrBuildRuleIndex(styleSheet);

		if (index.hasSiblingSelectors) {
			this.element[PropertySymbol.ownerDocument][PropertySymbol.computedStyleDependsOnSiblings] =
				true;
		}

		for (let e = 0, eMax = elements.length; e < eMax; e++) {
			const item = elements[e];
			const el = <Element>item.element;
			const matched = item.matchedRules;
			const attrs = el[PropertySymbol.attributesMap];
			const attrItems = attrs !== null ? attrs[PropertySymbol.attrItems] : null;
			const isNamespaced = attrs !== null ? attrs[PropertySymbol.attrHasNamespaced] : false;

			// 1. ID bucket
			if (index.byId.size > 0 && attrItems && attrItems.size > 0) {
				const idEntry = isNamespaced ? attrs!.getNamedItem('id') : attrItems.get('id');
				const idVal =
					typeof idEntry === 'string' ? idEntry : idEntry ? idEntry[PropertySymbol.value] : null;
				if (idVal) {
					const entries = index.byId.get(idVal);
					if (entries) {
						this.testBucket(el, entries, matched, orderOffset);
					}
				}
			}

			// 2. Class buckets (zero-allocation tokenization of class attribute)
			if (index.byClass.size > 0 && attrItems && attrItems.size > 0) {
				const classEntry = isNamespaced ? attrs!.getNamedItem('class') : attrItems.get('class');
				const classVal =
					typeof classEntry === 'string'
						? classEntry
						: classEntry
							? classEntry[PropertySymbol.value]
							: null;
				if (classVal) {
					const cLen = classVal.length;
					let pos = 0;
					while (pos < cLen) {
						while (pos < cLen && isWhitespace(classVal.charCodeAt(pos))) {
							pos++;
						}
						if (pos >= cLen) {
							break;
						}
						const start = pos;
						while (pos < cLen && !isWhitespace(classVal.charCodeAt(pos))) {
							pos++;
						}
						const token = start === 0 && pos === cLen ? classVal : classVal.slice(start, pos);
						const entries = index.byClass.get(token);
						if (entries) {
							this.testBucket(el, entries, matched, orderOffset);
						}
					}
				}
			}

			// 3. Tag bucket
			if (index.byTag.size > 0) {
				const tagName = el[PropertySymbol.tagName];
				if (tagName) {
					const lookupTag =
						el[PropertySymbol.namespaceURI] === NamespaceURI.html
							? tagName
							: StringUtility.asciiUpperCase(tagName);
					const entries = index.byTag.get(lookupTag);
					if (entries) {
						this.testBucket(el, entries, matched, orderOffset);
					}
				}
			}

			// 4. Universal / attribute-only / pseudo-only bucket
			if (index.universal.length > 0) {
				this.testBucket(el, index.universal, matched, orderOffset);
			}
		}

		// 5. Conditional rules (@media, @supports, @scope)
		if (index.conditionalRules.length > 0) {
			for (let c = 0, cMax = index.conditionalRules.length; c < cMax; c++) {
				const cond = index.conditionalRules[c];
				this.parseCSSRules({
					elements,
					scopeElements,
					cssRules: [cond.rule],
					orderBase: orderOffset + cond.order,
					orderCounter: { value: 0 }
				});
			}
		}

		return orderOffset + index.ruleCount + 1;
	}

	/**
	 * Tests a bucket of indexed selector entries against an element.
	 * @param el
	 * @param entries
	 * @param matched
	 * @param orderOffset
	 */
	private testBucket(
		el: Element,
		entries: IIndexedStyleEntry[],
		matched: IMatchedRule[],
		orderOffset: number
	): void {
		for (let i = 0, max = entries.length; i < max; i++) {
			const entry = entries[i];
			const weight =
				entry.trivialWeight !== -1
					? entry.trivialWeight
					: QuerySelector.matchSelectorItems(el, el, entry.selectorItems, true);
			if (weight !== -1) {
				matched.push({
					rule: entry.rule,
					cssText: null,
					priorityWeight: weight,
					order: orderOffset + entry.order
				});
			}
		}
	}

	/**
	 * Applies CSS rules from conditional containers (@media, @supports, @scope).
	 *
	 * @param options Options.
	 * @param options.elements Elements.
	 * @param options.cssRules CSS rules.
	 * @param [options.scopeElements] Scope elements.
	 * @param [options.hostElement] Host element.
	 * @param [options.scopeElement] Scope element.
	 * @param [options.orderBase] Rule order base.
	 * @param [options.orderCounter] Monotonic counter for nested rules.
	 * @param [options.orderCounter.value] Counter value.
	 */
	private parseCSSRules(options: {
		cssRules: CSSRule[];
		elements: IStyleAndElement[];
		scopeElements?: IStyleAndElement[];
		hostElement?: IStyleAndElement | null;
		scopeElement?: IStyleAndElement | null;
		orderBase?: number;
		orderCounter?: { value: number };
	}): void {
		if (!options.hostElement && !options.elements.length) {
			return;
		}

		const window = this.element[PropertySymbol.window];
		const orderBase = options.orderBase ?? 0;
		const orderCounter = options.orderCounter ?? { value: 0 };

		for (let rIdx = 0, rMax = options.cssRules.length; rIdx < rMax; rIdx++) {
			const rule = options.cssRules[rIdx];
			if (rule.type === CSSRuleTypeEnum.styleRule) {
				const styleRule = <CSSStyleRule>rule;
				const selectorText: string = styleRule[PropertySymbol.selectorText];
				const ruleOrder = orderBase + ++orderCounter.value * 1e-6;
				if (selectorText) {
					if (hasSiblingCombinator(selectorText)) {
						this.element[PropertySymbol.ownerDocument][
							PropertySymbol.computedStyleDependsOnSiblings
						] = true;
					}
					for (let e = 0, eMax = options.elements.length; e < eMax; e++) {
						const element = options.elements[e];
						const match = QuerySelector.matches(<Element>element.element, selectorText, {
							ignoreErrors: true,
							scope: options.scopeElement?.element
						});
						if (match) {
							element.matchedRules.push({
								rule: styleRule,
								cssText: null,
								priorityWeight: match.priorityWeight,
								order: ruleOrder
							});
						}
					}
				}
			} else if (
				rule.type === CSSRuleTypeEnum.mediaRule &&
				// TODO: We need to send in a predefined root font size as it will otherwise be calculated using Window.getComputedStyle(), which will cause a never ending loop. Is there another solution?
				new MediaQueryList({
					window,
					media: (<CSSMediaRule>rule).conditionText,
					rootFontSize: this.element[PropertySymbol.tagName] === 'HTML' ? 16 : null
				}).matches
			) {
				this.parseCSSRules({
					elements: options.elements,
					cssRules: (<CSSMediaRule>rule).cssRules,
					hostElement: options.hostElement,
					scopeElement: options.scopeElement,
					orderBase,
					orderCounter
				});
			} else if (rule.type === CSSRuleTypeEnum.supportsRule) {
				if (window.CSS.supports((<CSSSupportsRule>rule).conditionText)) {
					this.parseCSSRules({
						elements: options.elements,
						cssRules: (<CSSSupportsRule>rule).cssRules,
						hostElement: options.hostElement,
						scopeElement: options.scopeElement,
						orderBase,
						orderCounter
					});
				}
			} else if (rule.type === CSSRuleTypeEnum.containerRule) {
				if (rule instanceof CSSScopeRule) {
					const scopedElements: IStyleAndElement[] = [];
					let scope: IStyleAndElement | null = null;

					for (const element of options.scopeElements || options.elements) {
						if (scope) {
							if (rule[PropertySymbol.end]) {
								const match = QuerySelector.matches(
									<Element>element.element,
									rule[PropertySymbol.end],
									{
										ignoreErrors: true,
										scope: scope.element
									}
								);
								if (match) {
									break;
								}
							}
							scopedElements.push(element);
						} else {
							const match = QuerySelector.matches(
								<Element>element.element,
								rule[PropertySymbol.start] || ':root',
								{
									ignoreErrors: true
								}
							);
							if (match) {
								scope = element;
								scopedElements.push(element);
							}
						}
					}

					if (scopedElements.length) {
						this.parseCSSRules({
							elements: scopedElements,
							cssRules: (<CSSScopeRule>rule).cssRules,
							hostElement: options.hostElement,
							scopeElement: scope,
							orderBase,
							orderCounter
						});
					}
				}
				// TODO: Add support for CSSContainerRule, which would require element sizes to be measured.
			}
		}
	}

	/**
	 * Parses measurements in a value.
	 *
	 * @param options Options.
	 * @param options.value Value.
	 * @param options.rootFontSize Root font size.
	 * @param options.parentFontSize Parent font size.
	 * @param [options.parentSize] Parent width.
	 * @returns CSS value.
	 */
	private parseMeasurementsInValue(options: {
		value: string;
		rootFontSize: string | number;
		parentFontSize: string | number;
		parentSize: string | number | null;
	}): string {
		const regexp = new RegExp(CSS_MEASUREMENT_REGEXP);
		let newValue = options.value;
		let match;

		while ((match = regexp.exec(options.value)) !== null) {
			if (match[1] !== 'px') {
				const valueInPixels = CSSMeasurementConverter.toPixels({
					window: this.element[PropertySymbol.window],
					value: match[0],
					rootFontSize: options.rootFontSize,
					parentFontSize: options.parentFontSize,
					parentSize: options.parentSize
				});

				if (valueInPixels !== null) {
					newValue = newValue.replace(match[0], valueInPixels + 'px');
				}
			}
		}

		return newValue;
	}

	/**
	 * Gets the cached property manager for a node.
	 *
	 * @param node Node.
	 * @returns CSS property manager or null if not available.
	 */
	private getCachedPropertyManager(node: Node | null): CSSPropertyManager | null {
		if (!node) {
			return null;
		}
		return node[PropertySymbol.computedStyleCache]?.result || null;
	}
}
