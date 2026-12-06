import * as PropertySymbol from '../../PropertySymbol.js';
import DOMExceptionNameEnum from '../../exception/DOMExceptionNameEnum.js';
import NamespaceURI from '../../config/NamespaceURI.js';
import StringUtility from '../../utilities/StringUtility.js';
import NodeFactory from '../NodeFactory.js';
const EMPTY_MAP = new Map();
/**
 * Named Node Map.
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/NamedNodeMap
 */
export default class NamedNodeMap {
    /**
     * Constructor.
     *
     * @param ownerElement Owner element.
     */
    constructor(ownerElement) {
        this[PropertySymbol.ownerElement] = ownerElement;
    }
    /**
     * Returns all items map (materializing any string-backed attributes into Attr nodes).
     */
    get [PropertySymbol.items]() {
        const items = this[PropertySymbol.attrItems];
        if (!items || items.size === 0) {
            return EMPTY_MAP;
        }
        if (!this[PropertySymbol.attrHasNamespaced]) {
            this.materializeAll(items);
        }
        return items;
    }
    /**
     * Returns items by namespaceURI map (lazily initialized).
     */
    get [PropertySymbol.itemsByNamespaceURI]() {
        if (!this[PropertySymbol.attrItemsByNamespaceURI]) {
            this.promoteToNamespaced();
        }
        return this[PropertySymbol.attrItemsByNamespaceURI];
    }
    /**
     * Returns items by name map (lazily initialized).
     */
    get [PropertySymbol.itemsByName]() {
        if (!this[PropertySymbol.attrItemsByName]) {
            this.promoteToNamespaced();
        }
        return this[PropertySymbol.attrItemsByName];
    }
    /**
     * Returns length.
     *
     * @returns Length.
     */
    get length() {
        return this[PropertySymbol.attrItems] ? this[PropertySymbol.attrItems].size : 0;
    }
    /**
     * Returns string.
     *
     * @returns string.
     */
    get [Symbol.toStringTag]() {
        return 'NamedNodeMap';
    }
    /**
     * Clears all internal maps.
     */
    [PropertySymbol.destroy]() {
        if (this[PropertySymbol.attrItems]) {
            this[PropertySymbol.attrItems].clear();
        }
        if (this[PropertySymbol.attrItemsByNamespaceURI]) {
            this[PropertySymbol.attrItemsByNamespaceURI].clear();
        }
        if (this[PropertySymbol.attrItemsByName]) {
            this[PropertySymbol.attrItemsByName].clear();
        }
        this[PropertySymbol.attrHasNamespaced] = false;
    }
    /**
     * Returns string.
     *
     * @returns string.
     */
    toString() {
        return '[object NamedNodeMap]';
    }
    /**
     * Iterator.
     *
     * @returns Iterator.
     */
    [Symbol.iterator]() {
        return this[PropertySymbol.items].values();
    }
    /**
     * Returns attribute string value without materializing an Attr node.
     *
     * @param name Attribute name.
     * @returns Attribute value or null.
     */
    [PropertySymbol.getAttributeValue](name) {
        const items = this[PropertySymbol.attrItems];
        if (!items || items.size === 0) {
            return null;
        }
        if (typeof name !== 'string') {
            name = String(name);
        }
        if (!this[PropertySymbol.attrHasNamespaced]) {
            let entry = items.get(name);
            if (entry !== undefined) {
                return typeof entry === 'string' ? entry : entry[PropertySymbol.value];
            }
            const owner = this[PropertySymbol.ownerElement];
            if (owner[PropertySymbol.namespaceURI] === NamespaceURI.html &&
                owner[PropertySymbol.ownerDocument][PropertySymbol.contentType] === 'text/html') {
                const lower = StringUtility.asciiLowerCase(name);
                if (lower !== name) {
                    entry = items.get(lower);
                    if (entry !== undefined) {
                        return typeof entry === 'string' ? entry : entry[PropertySymbol.value];
                    }
                }
            }
            return null;
        }
        const owner = this[PropertySymbol.ownerElement];
        const item = owner[PropertySymbol.namespaceURI] === NamespaceURI.html &&
            owner[PropertySymbol.ownerDocument][PropertySymbol.contentType] === 'text/html'
            ? this[PropertySymbol.attrItemsByName].get(StringUtility.asciiLowerCase(name))?.[0]
            : this[PropertySymbol.attrItemsByName].get(name)?.[0];
        return item ? item[PropertySymbol.value] : null;
    }
    /**
     * Returns item by index.
     *
     * @param index Index.
     */
    item(index) {
        const items = this[PropertySymbol.attrItems];
        if (!items || index < 0 || index >= items.size) {
            return null;
        }
        let i = 0;
        for (const [key, entry] of items) {
            if (i === index) {
                return typeof entry === 'string' ? this.materializeAttr(items, key, entry) : entry;
            }
            i++;
        }
        return null;
    }
    /**
     * Returns named item.
     *
     * @param name Name.
     * @returns Item.
     */
    getNamedItem(name) {
        const items = this[PropertySymbol.attrItems];
        if (!items || items.size === 0) {
            return null;
        }
        if (typeof name !== 'string') {
            name = String(name);
        }
        if (!this[PropertySymbol.attrHasNamespaced]) {
            const direct = items.get(name);
            if (direct !== undefined) {
                return typeof direct === 'string' ? this.materializeAttr(items, name, direct) : direct;
            }
            const owner = this[PropertySymbol.ownerElement];
            if (owner[PropertySymbol.namespaceURI] === NamespaceURI.html &&
                owner[PropertySymbol.ownerDocument][PropertySymbol.contentType] === 'text/html') {
                const lower = StringUtility.asciiLowerCase(name);
                if (lower !== name) {
                    const lowered = items.get(lower);
                    if (lowered !== undefined) {
                        return typeof lowered === 'string'
                            ? this.materializeAttr(items, lower, lowered)
                            : lowered;
                    }
                }
            }
            return null;
        }
        const owner = this[PropertySymbol.ownerElement];
        if (owner[PropertySymbol.namespaceURI] === NamespaceURI.html &&
            owner[PropertySymbol.ownerDocument][PropertySymbol.contentType] === 'text/html') {
            return (this[PropertySymbol.attrItemsByName].get(StringUtility.asciiLowerCase(name))?.[0] || null);
        }
        return this[PropertySymbol.attrItemsByName].get(name)?.[0] || null;
    }
    /**
     * Returns item by name and namespace.
     *
     * @param namespace Namespace.
     * @param localName Local name of the attribute.
     * @returns Item.
     */
    getNamedItemNS(namespace, localName) {
        const items = this[PropertySymbol.attrItems];
        if (!items || items.size === 0) {
            return null;
        }
        if (!this[PropertySymbol.attrHasNamespaced]) {
            if (namespace) {
                return null;
            }
            const entry = items.get(localName);
            if (entry !== undefined) {
                if (typeof entry === 'string') {
                    return this.materializeAttr(items, localName, entry);
                }
                if (!entry[PropertySymbol.prefix] || entry[PropertySymbol.namespaceURI]) {
                    return entry;
                }
            }
            return null;
        }
        const item = this[PropertySymbol.attrItemsByNamespaceURI].get(`${namespace || ''}\0${localName}`);
        // It seems like an item cant have a prefix without a namespaceURI
        // E.g. element.setAttribute('ns1:key', 'value1');
        // expect(element.attributes.getNamedItemNS(null, 'key')).toBeNull();
        if (item && (!item[PropertySymbol.prefix] || item[PropertySymbol.namespaceURI])) {
            return item;
        }
        return null;
    }
    /**
     * Sets named item.
     *
     * @param item Item.
     * @returns Replaced item.
     */
    setNamedItem(item) {
        return this[PropertySymbol.setNamedItem](item);
    }
    /**
     * Adds a new namespaced item.
     *
     * @alias setNamedItem()
     * @param item Item.
     * @returns Replaced item.
     */
    setNamedItemNS(item) {
        return this[PropertySymbol.setNamedItem](item);
    }
    /**
     * Removes an item.
     *
     * @throws DOMException
     * @param name Name of item.
     * @returns Removed item.
     */
    removeNamedItem(name) {
        const item = this.getNamedItem(name);
        if (!item) {
            throw new this[PropertySymbol.ownerElement][PropertySymbol.window].DOMException(`Failed to execute 'removeNamedItem' on 'NamedNodeMap': No item with name '${name}' was found.`, DOMExceptionNameEnum.notFoundError);
        }
        this[PropertySymbol.removeNamedItem](item);
        return item;
    }
    /**
     * Removes a namespaced item.
     *
     * @param namespace Namespace.
     * @param localName Local name of the item.
     * @returns Removed item.
     */
    removeNamedItemNS(namespace, localName) {
        const item = this.getNamedItemNS(namespace, localName);
        if (!item) {
            throw new this[PropertySymbol.ownerElement][PropertySymbol.window].DOMException(`Failed to execute 'removeNamedItemNS' on 'NamedNodeMap': No item with name '${localName}' in namespace '${namespace}' was found.`, DOMExceptionNameEnum.notFoundError);
        }
        this[PropertySymbol.removeNamedItem](item);
        return item;
    }
    /**
     * Sets named item.
     *
     * @param item Item.
     * @param [ignoreListeners] Ignore listeners.
     * @returns Replaced item.
     */
    [PropertySymbol.setNamedItem](item, ignoreListeners = false) {
        const ownerElement = this[PropertySymbol.ownerElement];
        if (item[PropertySymbol.ownerElement] !== null &&
            item[PropertySymbol.ownerElement] !== ownerElement) {
            throw new ownerElement[PropertySymbol.window].DOMException('The attribute is in use.', DOMExceptionNameEnum.inUseAttributeError);
        }
        item[PropertySymbol.ownerElement] = ownerElement;
        const ns = item[PropertySymbol.namespaceURI];
        const prefix = item[PropertySymbol.prefix];
        const name = item[PropertySymbol.name];
        // Fast path: standard non-namespaced attribute without prefix
        if (!this[PropertySymbol.attrHasNamespaced] && !ns && !prefix) {
            let items = this[PropertySymbol.attrItems];
            if (!items) {
                items = new Map();
                this[PropertySymbol.attrItems] = items;
            }
            const existing = items.get(name);
            if (existing === item) {
                return item;
            }
            const replacedItem = typeof existing === 'string'
                ? this.materializeAttr(items, name, existing)
                : existing || null;
            items.set(name, item);
            if (!ignoreListeners) {
                ownerElement[PropertySymbol.onSetAttribute](item, replacedItem);
            }
            return replacedItem;
        }
        if (!this[PropertySymbol.attrHasNamespaced]) {
            this.promoteToNamespaced();
        }
        const replacedItem = this.getNamedItemNS(ns, item[PropertySymbol.localName]) || null;
        const itemsByName = this[PropertySymbol.attrItemsByName].get(name);
        if (replacedItem === item) {
            return item;
        }
        this[PropertySymbol.attrItemsByNamespaceURI].set(`${ns || ''}\0${item[PropertySymbol.localName]}`, item);
        if (replacedItem && replacedItem[PropertySymbol.name] !== name) {
            const oldName = replacedItem[PropertySymbol.name];
            this[PropertySymbol.attrItems].delete(`${ns || ''}\0${oldName}`);
            const oldItemsByName = this[PropertySymbol.attrItemsByName].get(oldName);
            if (oldItemsByName?.length) {
                const oldIndex = oldItemsByName.indexOf(replacedItem);
                if (oldIndex !== -1) {
                    oldItemsByName.splice(oldIndex, 1);
                }
                if (!oldItemsByName.length) {
                    this[PropertySymbol.attrItemsByName].delete(oldName);
                }
            }
        }
        this[PropertySymbol.attrItems].set(`${ns || ''}\0${name}`, item);
        if (!itemsByName?.length) {
            this[PropertySymbol.attrItemsByName].set(name, [item]);
        }
        else {
            const index = itemsByName.indexOf(replacedItem);
            if (index !== -1) {
                itemsByName.splice(index, 1);
            }
            itemsByName.push(item);
        }
        if (!ignoreListeners) {
            ownerElement[PropertySymbol.onSetAttribute](item, replacedItem);
        }
        return replacedItem;
    }
    /**
     * Removes named item.
     *
     * @param item Item.
     * @param ignoreListeners
     */
    [PropertySymbol.removeNamedItem](item, ignoreListeners = false) {
        item[PropertySymbol.ownerElement] = null;
        const name = item[PropertySymbol.name];
        if (!this[PropertySymbol.attrHasNamespaced]) {
            if (this[PropertySymbol.attrItems]) {
                this[PropertySymbol.attrItems].delete(name);
            }
            if (!ignoreListeners) {
                this[PropertySymbol.ownerElement][PropertySymbol.onRemoveAttribute](item);
            }
            return;
        }
        const ns = item[PropertySymbol.namespaceURI];
        this[PropertySymbol.attrItemsByNamespaceURI].delete(`${ns || ''}\0${item[PropertySymbol.localName]}`);
        this[PropertySymbol.attrItems].delete(`${ns || ''}\0${name}`);
        const itemsByName = this[PropertySymbol.attrItemsByName].get(name);
        if (itemsByName?.length) {
            const index = itemsByName.indexOf(item);
            if (index !== -1) {
                itemsByName.splice(index, 1);
            }
            if (!itemsByName.length) {
                this[PropertySymbol.attrItemsByName].delete(name);
            }
        }
        if (!ignoreListeners) {
            this[PropertySymbol.ownerElement][PropertySymbol.onRemoveAttribute](item);
        }
    }
    /**
     * Materializes a single string-backed attribute into an Attr node in-place.
     * @param items
     * @param name
     * @param value
     */
    materializeAttr(items, name, value) {
        const owner = this[PropertySymbol.ownerElement];
        const attr = NodeFactory.createNode(owner[PropertySymbol.ownerDocument], owner[PropertySymbol.window].Attr);
        attr[PropertySymbol.name] = name;
        attr[PropertySymbol.localName] = name;
        attr[PropertySymbol.value] = value;
        attr[PropertySymbol.ownerElement] = owner;
        items.set(name, attr);
        return attr;
    }
    /**
     * Materializes all string-backed attributes in the map into Attr nodes.
     * @param items
     */
    materializeAll(items) {
        for (const [key, entry] of items) {
            if (typeof entry === 'string') {
                this.materializeAttr(items, key, entry);
            }
        }
    }
    /**
     * Promotes internal storage to support namespaced / prefixed attributes.
     */
    promoteToNamespaced() {
        this[PropertySymbol.attrHasNamespaced] = true;
        const oldItems = this[PropertySymbol.attrItems];
        const items = new Map();
        this[PropertySymbol.attrItems] = items;
        const itemsByNS = (this[PropertySymbol.attrItemsByNamespaceURI] = new Map());
        const itemsByName = (this[PropertySymbol.attrItemsByName] = new Map());
        if (oldItems && oldItems.size > 0) {
            this.materializeAll(oldItems);
            for (const attr of oldItems.values()) {
                const ns = attr[PropertySymbol.namespaceURI];
                const name = attr[PropertySymbol.name];
                items.set(`${ns || ''}\0${name}`, attr);
                itemsByNS.set(`${ns || ''}\0${attr[PropertySymbol.localName]}`, attr);
                const list = itemsByName.get(name);
                if (list) {
                    list.push(attr);
                }
                else {
                    itemsByName.set(name, [attr]);
                }
            }
        }
    }
}
NamedNodeMap.prototype[PropertySymbol.attrItems] = null;
NamedNodeMap.prototype[PropertySymbol.attrItemsByNamespaceURI] = null;
NamedNodeMap.prototype[PropertySymbol.attrItemsByName] = null;
NamedNodeMap.prototype[PropertySymbol.attrHasNamespaced] = false;
//# sourceMappingURL=NamedNodeMap.js.map