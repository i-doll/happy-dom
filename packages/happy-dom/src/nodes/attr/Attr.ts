import type Element from '../element/Element.js';
import Node from '../node/Node.js';
import * as PropertySymbol from '../../PropertySymbol.js';
import NodeTypeEnum from '../node/NodeTypeEnum.js';

/**
 * Attribute node interface.
 *
 * Reference: https://developer.mozilla.org/en-US/docs/Web/API/Attr.
 */
export default class Attr extends Node implements Attr {
	// Public properties
	public declare cloneNode: (deep?: boolean) => Attr;

	public declare [PropertySymbol.nodeType]: NodeTypeEnum;
	public declare [PropertySymbol.namespaceURI]: string | null;
	public declare [PropertySymbol.name]: string | null;
	public declare [PropertySymbol.localName]: string | null;
	public declare [PropertySymbol.prefix]: string | null;
	public declare [PropertySymbol.value]: string;
	public declare [PropertySymbol.specified]: boolean;
	public declare [PropertySymbol.ownerElement]: Element | null;

	/**
	 * Returns specified.
	 *
	 * @deprecated
	 * @returns Specified.
	 */
	public get specified(): boolean {
		return this[PropertySymbol.specified];
	}

	/**
	 * Returns owner element.
	 *
	 * @returns Owner element.
	 */
	public get ownerElement(): Element | null {
		return this[PropertySymbol.ownerElement];
	}

	/**
	 * Returns value.
	 *
	 * @returns Value.
	 */
	public get value(): string {
		return this[PropertySymbol.value];
	}

	/**
	 * Sets value.
	 *
	 * @param value Value.
	 */
	public set value(value: string | null) {
		this[PropertySymbol.value] = value === null ? 'null' : String(value);
	}

	/**
	 * Returns name.
	 *
	 * @returns Name.
	 */
	public get name(): string {
		return this[PropertySymbol.name] || '';
	}

	/**
	 * Returns local name.
	 *
	 * @returns Local name.
	 */
	public get localName(): string {
		return this[PropertySymbol.localName] || '';
	}

	/**
	 * Returns prefix.
	 *
	 * @returns Prefix.
	 */
	public get prefix(): string | null {
		return this[PropertySymbol.prefix];
	}

	/**
	 * @override
	 */
	public get textContent(): string {
		return this[PropertySymbol.value] || '';
	}

	/**
	 * @override
	 */
	public override get nodeValue(): string | null {
		return this[PropertySymbol.value];
	}

	/**
	 * @override
	 */
	public override set nodeValue(value: string | null) {
		this[PropertySymbol.value] = value === null ? '' : String(value);
	}

	/**
	 * Returns namespace URI.
	 *
	 * @returns Namespace URI.
	 */
	public get namespaceURI(): string | null {
		return this[PropertySymbol.namespaceURI];
	}

	/**
	 * @override
	 */
	public override [PropertySymbol.cloneNode](deep = false): Attr {
		const clone = <Attr>super[PropertySymbol.cloneNode](deep);

		clone[PropertySymbol.namespaceURI] = this[PropertySymbol.namespaceURI];
		clone[PropertySymbol.name] = this[PropertySymbol.name];
		clone[PropertySymbol.localName] = this[PropertySymbol.localName];
		clone[PropertySymbol.prefix] = this[PropertySymbol.prefix];
		clone[PropertySymbol.value] = this[PropertySymbol.value];
		clone[PropertySymbol.specified] = this[PropertySymbol.specified];

		return clone;
	}
}

Attr.prototype[PropertySymbol.nodeType] = NodeTypeEnum.attributeNode;
Attr.prototype[PropertySymbol.namespaceURI] = null;
Attr.prototype[PropertySymbol.name] = null;
Attr.prototype[PropertySymbol.localName] = null;
Attr.prototype[PropertySymbol.prefix] = null;
Attr.prototype[PropertySymbol.value] = '';
Attr.prototype[PropertySymbol.specified] = true;
Attr.prototype[PropertySymbol.ownerElement] = null;
