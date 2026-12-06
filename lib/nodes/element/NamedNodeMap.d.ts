import * as PropertySymbol from '../../PropertySymbol.js';
import type Attr from '../attr/Attr.js';
import type Element from './Element.js';
/**
 * Named Node Map.
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/NamedNodeMap
 */
export default class NamedNodeMap {
    [index: number]: Attr;
    [PropertySymbol.attrItems]: Map<string, string | Attr> | null;
    [PropertySymbol.attrItemsByNamespaceURI]: Map<string, Attr> | null;
    [PropertySymbol.attrItemsByName]: Map<string, Attr[]> | null;
    [PropertySymbol.attrHasNamespaced]: boolean;
    [PropertySymbol.ownerElement]: Element;
    /**
     * Constructor.
     *
     * @param ownerElement Owner element.
     */
    constructor(ownerElement: Element);
    /**
     * Returns all items map (materializing any string-backed attributes into Attr nodes).
     */
    get [PropertySymbol.items](): Map<string, Attr>;
    /**
     * Returns items by namespaceURI map (lazily initialized).
     */
    get [PropertySymbol.itemsByNamespaceURI](): Map<string, Attr>;
    /**
     * Returns items by name map (lazily initialized).
     */
    get [PropertySymbol.itemsByName](): Map<string, Attr[]>;
    /**
     * Returns length.
     *
     * @returns Length.
     */
    get length(): number;
    /**
     * Returns string.
     *
     * @returns string.
     */
    get [Symbol.toStringTag](): string;
    /**
     * Clears all internal maps.
     */
    [PropertySymbol.destroy](): void;
    /**
     * Returns string.
     *
     * @returns string.
     */
    toString(): string;
    /**
     * Iterator.
     *
     * @returns Iterator.
     */
    [Symbol.iterator](): ArrayIterator<Attr>;
    /**
     * Returns attribute string value without materializing an Attr node.
     *
     * @param name Attribute name.
     * @returns Attribute value or null.
     */
    [PropertySymbol.getAttributeValue](name: string): string | null;
    /**
     * Returns item by index.
     *
     * @param index Index.
     */
    item(index: number): Attr | null;
    /**
     * Returns named item.
     *
     * @param name Name.
     * @returns Item.
     */
    getNamedItem(name: string): Attr | null;
    /**
     * Returns item by name and namespace.
     *
     * @param namespace Namespace.
     * @param localName Local name of the attribute.
     * @returns Item.
     */
    getNamedItemNS(namespace: string | null, localName: string): Attr | null;
    /**
     * Sets named item.
     *
     * @param item Item.
     * @returns Replaced item.
     */
    setNamedItem(item: Attr): Attr | null;
    /**
     * Adds a new namespaced item.
     *
     * @alias setNamedItem()
     * @param item Item.
     * @returns Replaced item.
     */
    setNamedItemNS(item: Attr): Attr | null;
    /**
     * Removes an item.
     *
     * @throws DOMException
     * @param name Name of item.
     * @returns Removed item.
     */
    removeNamedItem(name: string): Attr;
    /**
     * Removes a namespaced item.
     *
     * @param namespace Namespace.
     * @param localName Local name of the item.
     * @returns Removed item.
     */
    removeNamedItemNS(namespace: string | null, localName: string): Attr | null;
    /**
     * Sets named item.
     *
     * @param item Item.
     * @param [ignoreListeners] Ignore listeners.
     * @returns Replaced item.
     */
    [PropertySymbol.setNamedItem](item: Attr, ignoreListeners?: boolean): Attr | null;
    /**
     * Removes named item.
     *
     * @param item Item.
     * @param ignoreListeners
     */
    [PropertySymbol.removeNamedItem](item: Attr, ignoreListeners?: boolean): void;
    /**
     * Materializes a single string-backed attribute into an Attr node in-place.
     * @param items
     * @param name
     * @param value
     */
    private materializeAttr;
    /**
     * Materializes all string-backed attributes in the map into Attr nodes.
     * @param items
     */
    private materializeAll;
    /**
     * Promotes internal storage to support namespaced / prefixed attributes.
     */
    private promoteToNamespaced;
}
//# sourceMappingURL=NamedNodeMap.d.ts.map