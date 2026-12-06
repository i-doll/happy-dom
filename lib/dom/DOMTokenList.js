import * as PropertySymbol from '../PropertySymbol.js';
const ATTRIBUTE_SPLIT_REGEXP = /[\t\f\n\r ]+/;
const EMPTY_STRING_ARRAY = Object.freeze([]);
const DOM_TOKEN_LIST_PROXY_HANDLER = {
    get(target, property) {
        if (property === 'length') {
            return target[PropertySymbol.getTokenList]().length;
        }
        if (typeof property === 'symbol' || property in target) {
            return target[property];
        }
        const index = Number(property);
        if (!isNaN(index)) {
            return target[PropertySymbol.getTokenList]()[index];
        }
    },
    set(target, property, newValue) {
        if (typeof property === 'symbol') {
            target[property] = newValue;
            return true;
        }
        const index = Number(property);
        if (isNaN(index)) {
            target[property] = newValue;
        }
        return true;
    },
    deleteProperty(target, property) {
        if (typeof property === 'symbol') {
            delete target[property];
            return true;
        }
        const index = Number(property);
        if (isNaN(index)) {
            delete target[property];
        }
        return true;
    },
    ownKeys(target) {
        return Object.keys(target[PropertySymbol.getTokenList]());
    },
    has(target, property) {
        if (property in target) {
            return true;
        }
        if (typeof property === 'symbol') {
            return false;
        }
        const index = Number(property);
        return !isNaN(index) && index >= 0 && index < target[PropertySymbol.getTokenList]().length;
    },
    defineProperty(target, property, descriptor) {
        if (property in target) {
            Object.defineProperty(target, property, descriptor);
            return true;
        }
        return false;
    },
    getOwnPropertyDescriptor(target, property) {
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
 * DOM Token List.
 *
 * Reference:
 * https://developer.mozilla.org/en-US/docs/Web/API/DOMTokenList.
 */
export default class DOMTokenList {
    [PropertySymbol.ownerElement];
    [PropertySymbol.attributeName];
    [PropertySymbol.cache] = null;
    [PropertySymbol.supports];
    [PropertySymbol.proxy];
    /**
     * Constructor.
     *
     * @param illegalConstructorSymbol Illegal constructor symbol.
     * @param ownerElement Owner element.
     * @param attributeName Attribute name.
     * @param [supports] Supports.
     */
    constructor(illegalConstructorSymbol, ownerElement, attributeName, supports) {
        if (illegalConstructorSymbol !== PropertySymbol.illegalConstructor) {
            throw new TypeError('Illegal constructor');
        }
        this[PropertySymbol.ownerElement] = ownerElement;
        this[PropertySymbol.attributeName] = attributeName;
        this[PropertySymbol.supports] = supports || EMPTY_STRING_ARRAY;
        const proxy = new Proxy(this, DOM_TOKEN_LIST_PROXY_HANDLER);
        this[PropertySymbol.proxy] = proxy;
        return proxy;
    }
    /**
     * Returns length.
     *
     * @returns Length.
     */
    get length() {
        return this[PropertySymbol.getTokenList]().length;
    }
    /**
     * Set value.
     *
     * @param value Value.
     */
    set value(value) {
        this[PropertySymbol.ownerElement].setAttribute(this[PropertySymbol.attributeName], value);
    }
    /**
     * Get value.
     */
    get value() {
        return this[PropertySymbol.ownerElement].getAttribute(this[PropertySymbol.attributeName]) || '';
    }
    /**
     * Returns an iterator, allowing you to go through all values of the key/value pairs contained in this object.
     */
    [Symbol.iterator]() {
        return this[PropertySymbol.getTokenList]().values();
    }
    /**
     * Get ClassName.
     *
     * @param index Index.
     * */
    item(index) {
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
    replace(token, newToken) {
        const list = this[PropertySymbol.getTokenList]().slice();
        const index = list.indexOf(token);
        if (index === -1) {
            return false;
        }
        list[index] = newToken;
        this[PropertySymbol.ownerElement].setAttribute(this[PropertySymbol.attributeName], list.join(' '));
        return true;
    }
    /**
     * Supports.
     *
     * @param token Token.
     */
    supports(token) {
        return this[PropertySymbol.supports].includes(token);
    }
    /**
     * Returns an iterator, allowing you to go through all values of the key/value pairs contained in this object.
     */
    values() {
        return this[PropertySymbol.getTokenList]().values();
    }
    /**
     * Returns an iterator, allowing you to go through all key/value pairs contained in this object.
     */
    entries() {
        return this[PropertySymbol.getTokenList]().entries();
    }
    /**
     * Executes a provided callback function once for each DOMTokenList element.
     *
     * @param callback
     * @param thisArg
     */
    forEach(callback, thisArg) {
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
    keys() {
        return this[PropertySymbol.getTokenList]().keys();
    }
    /**
     * Adds tokens.
     *
     * @param tokens Tokens.
     */
    add(...tokens) {
        const tokenLen = tokens.length;
        const owner = this[PropertySymbol.ownerElement];
        const attrName = this[PropertySymbol.attributeName];
        const currentAttr = owner.getAttribute(attrName);
        if (!currentAttr) {
            if (tokenLen === 0) {
                owner.setAttribute(attrName, '');
                return;
            }
            if (tokenLen === 1) {
                owner.setAttribute(attrName, tokens[0]);
                return;
            }
            if (tokenLen === 2) {
                owner.setAttribute(attrName, tokens[0] === tokens[1] ? tokens[0] : `${tokens[0]} ${tokens[1]}`);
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
        }
        else {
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
    remove(...tokens) {
        const list = this[PropertySymbol.getTokenList]();
        const tokenLen = tokens.length;
        let newList;
        if (tokenLen === 1) {
            const toRemove = tokens[0];
            newList = [];
            for (let i = 0, max = list.length; i < max; i++) {
                if (list[i] !== toRemove) {
                    newList.push(list[i]);
                }
            }
        }
        else {
            const tokensToRemove = new Set(tokens);
            newList = list.filter((item) => !tokensToRemove.has(item));
        }
        this[PropertySymbol.ownerElement].setAttribute(this[PropertySymbol.attributeName], newList.join(' '));
    }
    /**
     * Check if the list contains a class.
     *
     * @param className Class name.
     * @returns TRUE if it contains.
     */
    contains(className) {
        return this[PropertySymbol.getTokenList]().includes(className);
    }
    /**
     * Toggle a class name.
     *
     * @param token A string representing the class name you want to toggle.
     * @param [force] If included, turns the toggle into a one way-only operation. If set to `false`, then class name will only be removed, but not added. If set to `true`, then class name will only be added, but not removed.
     * @returns A boolean value, `true` or `false`, indicating whether class name is in the list after the call or not.
     */
    toggle(token, force) {
        let shouldAdd;
        if (force !== undefined) {
            shouldAdd = force;
        }
        else {
            shouldAdd = !this.contains(token);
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
    [PropertySymbol.getTokenList]() {
        const attributeValue = this[PropertySymbol.ownerElement].getAttribute(this[PropertySymbol.attributeName]) ?? '';
        let cache = this[PropertySymbol.cache];
        if (cache) {
            if (cache.attributeValue === attributeValue) {
                return cache.items;
            }
        }
        else if (!attributeValue) {
            return EMPTY_STRING_ARRAY;
        }
        else {
            cache = { items: EMPTY_STRING_ARRAY, attributeValue: '' };
            this[PropertySymbol.cache] = cache;
        }
        // It is possible to make this statement shorter by using Array.from() and Set, but this is faster when comparing using a bench test.
        const items = [];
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
    toString() {
        return this.value || '';
    }
}
//# sourceMappingURL=DOMTokenList.js.map