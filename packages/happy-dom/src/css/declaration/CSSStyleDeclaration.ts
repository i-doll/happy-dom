import type Element from '../../nodes/element/Element.js';
import type CSSRule from '../CSSRule.js';
import DOMExceptionNameEnum from '../../exception/DOMExceptionNameEnum.js';
import CSSPropertyManager from './property-manager/CSSPropertyManager.js';
import * as PropertySymbol from '../../PropertySymbol.js';
import type BrowserWindow from '../../window/BrowserWindow.js';
import CSSComputedStyle from './computed-style/CSSComputedStyle.js';
import type ICSSStyleDeclaration from './ICSSStyleDeclaration.js';
import CSSPropertyList from './CSSPropertyList.js';

/**
 * Returns whether a property is an expando, meaning not a CSS property or an index, so it is kept as a plain property.
 *
 * @param property Property.
 * @returns True if expando.
 */
function isExpando(property: string | symbol): boolean {
	return (
		typeof property === 'symbol' ||
		(!CSSPropertyList.kebabCase[<'color'>property] &&
			!CSSPropertyList.camelCase[<'color'>property] &&
			isNaN(Number(property)))
	);
}

const CSS_STYLE_DECLARATION_PROXY_HANDLER: ProxyHandler<CSSStyleDeclaration> = {
	get(target, property) {
		if (typeof property === 'symbol' || property in target) {
			return (<any>target)[property];
		}
		if (CSSPropertyList.kebabCase[<'color'>property]) {
			return target.getPropertyValue(property);
		}
		const kebab = CSSPropertyList.camelCase[<'color'>property];
		if (kebab) {
			return target.getPropertyValue(kebab);
		}
		const index = Number(property);
		if (!isNaN(index)) {
			return target.item(index) || undefined;
		}
	},
	set(target, property, newValue): boolean {
		if (typeof property === 'symbol' || property in target) {
			(<any>target)[property] = newValue;
			return true;
		}
		if (CSSPropertyList.kebabCase[<'color'>property]) {
			target.setProperty(<string>property, newValue);
			return true;
		}
		const kebab = CSSPropertyList.camelCase[<'color'>property];
		if (kebab) {
			target.setProperty(kebab, newValue);
			return true;
		}
		if (isExpando(property)) {
			(<any>target)[property] = newValue;
		}
		return true;
	},
	deleteProperty(target, property): boolean {
		if (typeof property === 'symbol' || property in target) {
			delete (<any>target)[property];
			return true;
		}
		return true;
	},
	ownKeys(target): string[] {
		const indexKeys: string[] = [];
		for (let i = 0, max = target.length; i < max; i++) {
			indexKeys.push(String(i));
		}
		return indexKeys.concat(Object.keys(CSSPropertyList.camelCase));
	},
	has(target, property): boolean {
		if (typeof property === 'symbol' || property in target) {
			return true;
		}
		if (
			CSSPropertyList.kebabCase[<'color'>property] ||
			CSSPropertyList.camelCase[<'color'>property]
		) {
			return true;
		}
		const index = Number(property);
		if (!isNaN(index)) {
			return true;
		}
		return false;
	},
	defineProperty(target, property, descriptor): boolean {
		if (property in target || isExpando(property)) {
			Object.defineProperty(target, property, descriptor);
			return true;
		}

		return false;
	},
	getOwnPropertyDescriptor(target, property): PropertyDescriptor | undefined {
		if (typeof property === 'symbol' || property in target) {
			return;
		}

		if (
			CSSPropertyList.kebabCase[<'color'>property] ||
			CSSPropertyList.camelCase[<'color'>property]
		) {
			return {
				value: target.getPropertyValue(property),
				writable: true,
				enumerable: true,
				configurable: true
			};
		}

		const index = Number(property);
		if (!isNaN(index)) {
			const propertyName = target.item(index);
			if (propertyName) {
				return {
					value: propertyName,
					writable: true,
					enumerable: true,
					configurable: true
				};
			}
		}
	}
};

/* eslint-disable @typescript-eslint/no-unsafe-declaration-merging */
/* eslint-disable @typescript-eslint/no-empty-object-type */
/* eslint-disable @typescript-eslint/naming-convention */

export default interface CSSStyleDeclaration extends ICSSStyleDeclaration {}

/* eslint-enable @typescript-eslint/no-empty-object-type */
/* eslint-enable @typescript-eslint/naming-convention */

/**
 * CSS Style Declaration.
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/CSSStyleDeclaration
 */
export default class CSSStyleDeclaration {
	[index: number]: string | undefined;

	// Public properties
	public readonly parentRule: CSSRule | null = null;

	// Internal properties
	public [PropertySymbol.window]: BrowserWindow;
	public [PropertySymbol.element]: Element | null;
	public [PropertySymbol.computed]: boolean;
	public [PropertySymbol.cache]: {
		attributeValue: string | null;
		propertyManager: CSSPropertyManager | null;
	};

	/**
	 * Constructor.
	 *
	 * @param illegalConstructorSymbol Illegal constructor symbol.
	 * @param window Window.
	 * @param [options] Options.
	 * @param [options.element] Element.
	 * @param [options.computed] Computed.
	 */
	constructor(
		illegalConstructorSymbol: symbol,
		window: BrowserWindow,
		options?: {
			element?: Element;
			computed?: boolean;
		}
	) {
		if (illegalConstructorSymbol !== PropertySymbol.illegalConstructor) {
			throw new TypeError('Illegal constructor');
		}
		this[PropertySymbol.window] = window;
		this[PropertySymbol.element] = options?.element || null;
		const isComputed = options?.element ? !!options?.computed : false;
		this[PropertySymbol.computed] = isComputed;
		this[PropertySymbol.cache] = isComputed
			? <any>null
			: {
					attributeValue: null,
					propertyManager: null
				};

		return new Proxy(this, CSS_STYLE_DECLARATION_PROXY_HANDLER);
	}

	/**
	 * Returns length.
	 *
	 * @returns Length.
	 */
	public get length(): number {
		return this[PropertySymbol.getPropertyManager]().size();
	}

	/**
	 * Returns the style declaration as a CSS text.
	 *
	 * @returns CSS text.
	 */
	public get cssText(): string {
		if (this[PropertySymbol.element] && this[PropertySymbol.computed]) {
			return '';
		}

		return this[PropertySymbol.getPropertyManager]().toString();
	}

	/**
	 * Sets CSS text.
	 *
	 * @param cssText CSS text.
	 */
	public set cssText(cssText: string) {
		if (this[PropertySymbol.computed]) {
			throw new this[PropertySymbol.window].DOMException(
				`Failed to execute 'cssText' on 'CSSStyleDeclaration': These styles are computed, and the properties are therefore read-only.`,
				DOMExceptionNameEnum.domException
			);
		}

		if (this[PropertySymbol.element]) {
			this[PropertySymbol.cache].propertyManager = new CSSPropertyManager({ cssText });
			this[PropertySymbol.cache].attributeValue = cssText;
			this[PropertySymbol.element].setAttribute(
				'style',
				this[PropertySymbol.cache].propertyManager.toString()
			);
		} else {
			this[PropertySymbol.cache].propertyManager = new CSSPropertyManager({ cssText });
		}
	}

	/**
	 * Returns an iterator, allowing you to go through all property names contained in this object.
	 *
	 * @returns Iterator.
	 */
	public [Symbol.iterator](): IterableIterator<string> {
		return Object.keys(this[PropertySymbol.getPropertyManager]().properties)[Symbol.iterator]();
	}

	/**
	 * Returns item.
	 *
	 * @param index Index.
	 * @returns Item.
	 */
	public item(index: number): string {
		return this[PropertySymbol.getPropertyManager]().item(index);
	}

	/**
	 * Set a property.
	 *
	 * @param name Property name.
	 * @param value Value. Must not contain "!important" as that should be set using the priority parameter.
	 * @param [priority] Can be "important", or an empty string.
	 */
	public setProperty(
		name: string,
		value: string | null,
		priority?: 'important' | '' | null | undefined
	): void {
		if (this[PropertySymbol.computed]) {
			throw new this[PropertySymbol.window].DOMException(
				`Failed to execute 'setProperty' on 'CSSStyleDeclaration': These styles are computed, and therefore the '${name}' property is read-only.`,
				DOMExceptionNameEnum.domException
			);
		}

		if (
			priority !== '' &&
			priority !== undefined &&
			priority !== null &&
			priority !== 'important'
		) {
			return;
		}

		// Per MDN spec: null value is treated the same as empty string
		const stringValue = String(value ?? '').trim();
		const propertyManager = this[PropertySymbol.getPropertyManager]();

		if (stringValue) {
			propertyManager.set(name, stringValue, !!priority);
		} else {
			propertyManager.remove(name);
		}

		if (this[PropertySymbol.element]) {
			this[PropertySymbol.cache].attributeValue = propertyManager.toString();
			if (this[PropertySymbol.cache].attributeValue) {
				this[PropertySymbol.element].setAttribute(
					'style',
					this[PropertySymbol.cache].attributeValue
				);
			} else {
				this[PropertySymbol.element].removeAttribute('style');
			}
		}
	}

	/**
	 * Removes a property.
	 *
	 * @param name Property name in kebab case.
	 * @param value Value. Must not contain "!important" as that should be set using the priority parameter.
	 * @param [priority] Can be "important", or an empty string.
	 */
	public removeProperty(name: string): void {
		if (this[PropertySymbol.computed]) {
			throw new this[PropertySymbol.window].DOMException(
				`Failed to execute 'removeProperty' on 'CSSStyleDeclaration': These styles are computed, and therefore the '${name}' property is read-only.`,
				DOMExceptionNameEnum.domException
			);
		}

		const propertyManager = this[PropertySymbol.getPropertyManager]();

		propertyManager.remove(name);

		if (this[PropertySymbol.element]) {
			this[PropertySymbol.cache].attributeValue = propertyManager.toString();

			if (this[PropertySymbol.cache].attributeValue) {
				this[PropertySymbol.element].setAttribute(
					'style',
					this[PropertySymbol.cache].attributeValue
				);
			} else {
				this[PropertySymbol.element].removeAttribute('style');
			}
		}
	}

	/**
	 * Returns a property.
	 *
	 * @param name Property name in kebab case.
	 * @returns Property value.
	 */
	public getPropertyValue(name: string): string {
		const pm = this[PropertySymbol.getPropertyManager]();
		const direct = pm.properties[name];
		if (direct?.value) {
			return direct.value;
		}
		const value = pm.get(name)?.value;
		if (value) {
			return value;
		}
		const element = this[PropertySymbol.element];
		if (element && this[PropertySymbol.computed]) {
			return CSSComputedStyle.getUnsetPropertyValue(element, pm, name);
		}
		return '';
	}

	/**
	 * Returns a property.
	 *
	 * @param name Property name in kebab case.
	 * @returns "important" if set to be important.
	 */
	public getPropertyPriority(name: string): string {
		return this[PropertySymbol.getPropertyManager]().get(name)?.important ? 'important' : '';
	}

	/**
	 * Returns property manager.
	 *
	 * @returns Property manager.
	 */
	private [PropertySymbol.getPropertyManager](): CSSPropertyManager {
		const element = this[PropertySymbol.element];
		const cache = this[PropertySymbol.cache];

		if (!element) {
			if (!cache.propertyManager) {
				cache.propertyManager = new CSSPropertyManager();
			}
			return cache.propertyManager;
		}

		if (this[PropertySymbol.computed]) {
			const cached = element[PropertySymbol.computedStyleCache]?.result;
			if (cached) {
				return cached;
			}
			return CSSComputedStyle.getComputedStyle(element);
		}

		const attributeValue = element.getAttribute('style') || '';

		if (cache.attributeValue !== attributeValue) {
			cache.propertyManager = new CSSPropertyManager({ cssText: attributeValue });
		}

		return <CSSPropertyManager>cache.propertyManager;
	}
}
