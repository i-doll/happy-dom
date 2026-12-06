import type Element from '../nodes/element/Element.js';
import * as PropertySymbol from '../PropertySymbol.js';
import DOMException from '../exception/DOMException.js';
import DOMExceptionNameEnum from '../exception/DOMExceptionNameEnum.js';

const ATTRIBUTE_SPLIT_REGEXP = /[\t\f\n\r ]+/;
const ASCII_WHITESPACE_REGEXP = /[\t\f\n\r ]/;
const EMPTY_STRING_ARRAY: string[] = <string[]>(<unknown>Object.freeze([]));

const DOM_TOKEN_LIST_PROXY_HANDLER: ProxyHandler<DOMTokenList> = {
	get(target, property) {
		if (property === 'length') {
			return target[PropertySymbol.getTokenList]().length;
		}
		if (typeof property === 'symbol' || property in target) {
			return (<any>target)[property];
		}
		const index = Number(property);
		if (!isNaN(index)) {
			return target[PropertySymbol.getTokenList]()[index];
		}
	},
	set(target, property, newValue): boolean {
		if (typeof property === 'symbol') {
			(<any>target)[property] = newValue;
			return true;
		}
		const index = Number(property);
		if (isNaN(index)) {
			(<any>target)[property] = newValue;
		}
		return true;
	},
	deleteProperty(target, property): boolean {
		if (typeof property === 'symbol') {
			delete (<any>target)[property];
			return true;
		}
		const index = Number(property);
		if (isNaN(index)) {
			delete (<any>target)[property];
		}
		return true;
	},
	ownKeys(target): string[] {
		return Object.keys(target[PropertySymbol.getTokenList]());
	},
	has(target, property): boolean {
		if (property in target) {
			return true;
		}

		if (typeof property === 'symbol') {
			return false;
		}

		const index = Number(property);
		return !isNaN(index) && index >= 0 && index < target[PropertySymbol.getTokenList]().length;
	},
	defineProperty(target, property, descriptor): boolean {
		if (property in target) {
			Object.defineProperty(target, property, descriptor);
			return true;
		}

		return false;
	},
	getOwnPropertyDescriptor(target, property): PropertyDescriptor | undefined {
		if (property in target || typeof property === 'symbol') {
			return;
		}

		const index = Number(property);
		const items = target[PropertySymbol.getTokenList]();

		if (!isNaN(index) && items[index]) {
			return {
				value: items[index],
				writable: false,
				enumerable: true,
				configurable: true
			};
		}
	}
};

/**
 * Validates a token.
 *
 * @see https://dom.spec.whatwg.org/#interface-domtokenlist
 * @param ownerElement Owner element.
 * @param token Token.
 */
function validateToken(ownerElement: Element, token: string): void {
	if (token === '') {
		const DOMExceptionClass = ownerElement[PropertySymbol.window]?.DOMException ?? DOMException;
		throw new DOMExceptionClass(
			'The token provided must not be empty.',
			DOMExceptionNameEnum.syntaxError
		);
	}
	if (ASCII_WHITESPACE_REGEXP.test(token)) {
		const DOMExceptionClass = ownerElement[PropertySymbol.window]?.DOMException ?? DOMException;
		throw new DOMExceptionClass(
			`The token provided ('${token}') contains HTML space characters, which are not valid in tokens.`,
			DOMExceptionNameEnum.invalidCharacterError
		);
	}
}

/**
 * Stringifies and validates tokens.
 *
 * @param ownerElement Owner element.
 * @param tokens Tokens.
 * @returns String tokens.
 */
function getValidatedTokens(ownerElement: Element, tokens: unknown[]): string[] {
	const stringTokens: string[] = new Array(tokens.length);
	for (let i = 0, max = tokens.length; i < max; i++) {
		const token = typeof tokens[i] === 'string' ? <string>tokens[i] : String(tokens[i]);
		validateToken(ownerElement, token);
		stringTokens[i] = token;
	}
	return stringTokens;
}

/**
 * DOM Token List.
 *
 * Reference:
 * https://developer.mozilla.org/en-US/docs/Web/API/DOMTokenList.
 */
export default class DOMTokenList {
	[index: number]: string;

	private [PropertySymbol.ownerElement]: Element;
	private [PropertySymbol.attributeName]: string;
	private [PropertySymbol.cache]: { items: string[]; attributeValue: string } | null = null;
	private [PropertySymbol.supports]: string[] | null;
	private [PropertySymbol.proxy]?: this;

	/**
	 * Constructor.
	 *
	 * @param illegalConstructorSymbol Illegal constructor symbol.
	 * @param ownerElement Owner element.
	 * @param attributeName Attribute name.
	 * @param [supports] Supports.
	 */
	constructor(
		illegalConstructorSymbol: symbol,
		ownerElement: Element,
		attributeName: string,
		supports?: string[]
	) {
		if (illegalConstructorSymbol !== PropertySymbol.illegalConstructor) {
			throw new TypeError('Illegal constructor');
		}

		this[PropertySymbol.ownerElement] = ownerElement;
		this[PropertySymbol.attributeName] = attributeName;
		this[PropertySymbol.supports] = supports ?? null;

		const proxy = <this>new Proxy(this, DOM_TOKEN_LIST_PROXY_HANDLER);
		this[PropertySymbol.proxy] = proxy;

		return proxy;
	}

	/**
	 * Returns length.
	 *
	 * @returns Length.
	 */
	public get length(): number {
		return this[PropertySymbol.getTokenList]().length;
	}

	/**
	 * Set value.
	 *
	 * @param value Value.
	 */
	public set value(value: string) {
		this[PropertySymbol.ownerElement].setAttribute(this[PropertySymbol.attributeName], value);
	}

	/**
	 * Get value.
	 */
	public get value(): string {
		return this[PropertySymbol.ownerElement].getAttribute(this[PropertySymbol.attributeName]) || '';
	}

	/**
	 * Returns an iterator, allowing you to go through all values of the key/value pairs contained in this object.
	 */
	public [Symbol.iterator](): ArrayIterator<string> {
		return this[PropertySymbol.getTokenList]().values();
	}

	/**
	 * Get ClassName.
	 *
	 * @param index Index.
	 * */
	public item(index: number | string): string | null {
		const items = this[PropertySymbol.getTokenList]();
		if (typeof index === 'number') {
			return items[index] ? items[index] : null;
		}
		index = Number(index);
		index = isNaN(index) ? 0 : index;
		return items[index] ? items[index] : null;
	}

	/**
	 * Replace Token.
	 *
	 * @param token Token.
	 * @param newToken NewToken.
	 */
	public replace(token: string, newToken: string): boolean {
		const owner = this[PropertySymbol.ownerElement];
		token = String(token);
		newToken = String(newToken);
		validateToken(owner, token);
		validateToken(owner, newToken);

		const list = this[PropertySymbol.getTokenList]().slice();
		const index = list.indexOf(token);
		if (index === -1) {
			return false;
		}
		const newIndex = list.indexOf(newToken);
		if (newIndex !== -1 && newIndex !== index) {
			list.splice(index, 1);
		} else {
			list[index] = newToken;
		}
		owner.setAttribute(this[PropertySymbol.attributeName], list.join(' '));
		return true;
	}

	/**
	 * Supports.
	 *
	 * @param token Token.
	 */
	public supports(token: string): boolean {
		const supports = this[PropertySymbol.supports];
		if (!supports) {
			throw new TypeError(
				`Failed to execute 'supports' on 'DOMTokenList': DOMTokenList has no supported tokens.`
			);
		}
		return supports.includes(String(token).toLowerCase());
	}

	/**
	 * Returns an iterator, allowing you to go through all values of the key/value pairs contained in this object.
	 */
	public values(): ArrayIterator<string> {
		return this[PropertySymbol.getTokenList]().values();
	}

	/**
	 * Returns an iterator, allowing you to go through all key/value pairs contained in this object.
	 */
	public entries(): ArrayIterator<[number, string]> {
		return this[PropertySymbol.getTokenList]().entries();
	}

	/**
	 * Executes a provided callback function once for each DOMTokenList element.
	 *
	 * @param callback
	 * @param thisArg
	 */
	public forEach(
		callback: (currentValue: string, currentIndex: number, parent: this) => void,
		thisArg?: any
	): void {
		const thisArgValue = thisArg ?? this[PropertySymbol.ownerElement][PropertySymbol.window];
		const items = this[PropertySymbol.getTokenList]();
		const proxy = this[PropertySymbol.proxy] ?? this;
		for (let i = 0, max = items.length; i < max; i++) {
			callback.call(thisArgValue, items[i], i, proxy);
		}
	}

	/**
	 * Returns an iterator, allowing you to go through all keys of the key/value pairs contained in this object.
	 *
	 */
	public keys(): ArrayIterator<number> {
		return this[PropertySymbol.getTokenList]().keys();
	}

	/**
	 * Adds tokens.
	 *
	 * @param tokens Tokens.
	 */
	public add(...tokens: string[]): void {
		const owner = this[PropertySymbol.ownerElement];
		tokens = getValidatedTokens(owner, tokens);
		const tokenLen = tokens.length;
		const attrName = this[PropertySymbol.attributeName];
		const currentAttr = owner.getAttribute(attrName);

		if (!currentAttr) {
			if (tokenLen === 0) {
				// The attribute is not created when the token set is empty.
				if (currentAttr === '') {
					owner.setAttribute(attrName, '');
				}
				return;
			}
			if (tokenLen === 1) {
				owner.setAttribute(attrName, tokens[0]);
				return;
			}
			if (tokenLen === 2) {
				owner.setAttribute(
					attrName,
					tokens[0] === tokens[1] ? tokens[0] : `${tokens[0]} ${tokens[1]}`
				);
				return;
			}
		}

		const list = this[PropertySymbol.getTokenList]().slice();
		if (list.length + tokenLen <= 12) {
			for (let i = 0; i < tokenLen; i++) {
				const token = tokens[i];
				if (!list.includes(token)) {
					list.push(token);
				}
			}
		} else {
			const existingTokens = new Set(list);
			for (let i = 0; i < tokenLen; i++) {
				const token = tokens[i];
				if (!existingTokens.has(token)) {
					existingTokens.add(token);
					list.push(token);
				}
			}
		}

		owner.setAttribute(attrName, list.join(' '));
	}

	/**
	 * Removes tokens.
	 *
	 * @param tokens Tokens.
	 */
	public remove(...tokens: string[]): void {
		const owner = this[PropertySymbol.ownerElement];
		tokens = getValidatedTokens(owner, tokens);
		const attrName = this[PropertySymbol.attributeName];

		// The attribute is not created when it doesn't exist and the token set is empty.
		if (owner.getAttribute(attrName) === null) {
			return;
		}

		const list = this[PropertySymbol.getTokenList]();
		const tokenLen = tokens.length;
		let newList: string[];
		if (tokenLen === 1) {
			const toRemove = tokens[0];
			newList = [];
			for (let i = 0, max = list.length; i < max; i++) {
				if (list[i] !== toRemove) {
					newList.push(list[i]);
				}
			}
		} else {
			const tokensToRemove = new Set(tokens);
			newList = list.filter((item) => !tokensToRemove.has(item));
		}

		owner.setAttribute(attrName, newList.join(' '));
	}

	/**
	 * Check if the list contains a class.
	 *
	 * @param className Class name.
	 * @returns TRUE if it contains.
	 */
	public contains(className: string): boolean {
		return this[PropertySymbol.getTokenList]().includes(String(className));
	}

	/**
	 * Toggle a class name.
	 *
	 * @param token A string representing the class name you want to toggle.
	 * @param [force] If included, turns the toggle into a one way-only operation. If set to `false`, then class name will only be removed, but not added. If set to `true`, then class name will only be added, but not removed.
	 * @returns A boolean value, `true` or `false`, indicating whether class name is in the list after the call or not.
	 */
	public toggle(token: string, force?: boolean): boolean {
		token = String(token);
		validateToken(this[PropertySymbol.ownerElement], token);

		const contains = this.contains(token);
		const shouldAdd = force !== undefined ? !!force : !contains;

		// The attribute is left untouched when the token set doesn't change.
		// @see https://dom.spec.whatwg.org/#dom-domtokenlist-toggle
		if (shouldAdd === contains) {
			return contains;
		}

		if (shouldAdd) {
			this.add(token);
			return true;
		}

		this.remove(token);

		return false;
	}

	/**
	 * Returns token list from attribute value.
	 *
	 * @see https://infra.spec.whatwg.org/#split-on-ascii-whitespace
	 */
	public [PropertySymbol.getTokenList](): string[] {
		const attributeValue =
			this[PropertySymbol.ownerElement].getAttribute(this[PropertySymbol.attributeName]) ?? '';

		let cache = this[PropertySymbol.cache];

		if (cache) {
			if (cache.attributeValue === attributeValue) {
				return cache.items;
			}
		} else if (!attributeValue) {
			return EMPTY_STRING_ARRAY;
		} else {
			cache = { items: EMPTY_STRING_ARRAY, attributeValue: '' };
			this[PropertySymbol.cache] = cache;
		}

		// It is possible to make this statement shorter by using Array.from() and Set, but this is faster when comparing using a bench test.
		const items: string[] = [];
		const trimmed = attributeValue.trim();

		if (trimmed) {
			for (const item of trimmed.split(ATTRIBUTE_SPLIT_REGEXP)) {
				if (!items.includes(item)) {
					items.push(item);
				}
			}
		}

		cache.attributeValue = attributeValue;
		cache.items = items;

		return items;
	}

	/**
	 * Returns DOMTokenList value.
	 */
	public toString(): string {
		return this.value || '';
	}
}
