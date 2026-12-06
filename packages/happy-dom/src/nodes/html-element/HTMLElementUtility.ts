import FocusEvent from '../../event/events/FocusEvent.js';
import * as PropertySymbol from '../../PropertySymbol.js';
import NodeFilter from '../../tree-walker/NodeFilter.js';
import NodeTypeEnum from '../node/NodeTypeEnum.js';
import type HTMLElement from '../html-element/HTMLElement.js';
import type Node from '../node/Node.js';
import type SVGElement from '../svg-element/SVGElement.js';
import type Text from '../text/Text.js';
import type Element from '../element/Element.js';

/**
 * HTMLElement utility.
 */
export default class HTMLElementUtility {
	/**
	 * Triggers a blur event.
	 *
	 * @param element Element.
	 */
	public static blur(element: HTMLElement | SVGElement): void {
		const target = element[PropertySymbol.proxy] || element;
		const document = target[PropertySymbol.ownerDocument];

		if (
			document[PropertySymbol.activeElement] !== target ||
			!target[PropertySymbol.isConnected] ||
			(<any>target).disabled
		) {
			return;
		}

		const relatedTarget = document[PropertySymbol.nextActiveElement] ?? null;

		document[PropertySymbol.activeElement] = null;

		document[PropertySymbol.clearCache]();

		target.dispatchEvent(
			new FocusEvent('blur', {
				relatedTarget,
				bubbles: false,
				composed: true,
				cancelable: true
			})
		);
		target.dispatchEvent(
			new FocusEvent('focusout', {
				relatedTarget,
				bubbles: true,
				composed: true,
				cancelable: true
			})
		);
	}

	/**
	 * Triggers a focus event.
	 *
	 * @param element Element.
	 */
	public static focus(element: HTMLElement | SVGElement): void {
		const target = element[PropertySymbol.proxy] || element;
		const document = target[PropertySymbol.ownerDocument];

		if (
			document[PropertySymbol.activeElement] === target ||
			!target[PropertySymbol.isConnected] ||
			(<any>target).disabled ||
			this.isInert(<HTMLElement | SVGElement>target)
		) {
			return;
		}

		// Set the next active element so `blur` can use it for `relatedTarget`.
		document[PropertySymbol.nextActiveElement] = <HTMLElement>target;

		const relatedTarget = document[PropertySymbol.activeElement];

		if (document[PropertySymbol.activeElement] !== null) {
			document[PropertySymbol.activeElement].blur();
		}

		// Clean up after blur, so it does not affect next blur call.
		document[PropertySymbol.nextActiveElement] = null;

		document[PropertySymbol.activeElement] = <HTMLElement>target;

		document[PropertySymbol.clearCache]();

		target.dispatchEvent(
			new FocusEvent('focus', {
				relatedTarget,
				bubbles: false,
				composed: true
			})
		);
		target.dispatchEvent(
			new FocusEvent('focusin', {
				relatedTarget,
				bubbles: true,
				composed: true
			})
		);

		if ((<HTMLElement>target).isContentEditable) {
			HTMLElementUtility.placeCaretInContentEditable(<HTMLElement>target);
		}
	}

	/**
	 * Places a collapsed selection at the first editable text node in a contenteditable root.
	 *
	 * @param root Contenteditable root element.
	 */
	public static placeCaretInContentEditable(root: HTMLElement): void {
		const firstText = HTMLElementUtility.findFirstEditableTextNode(root);
		const sel = root[PropertySymbol.ownerDocument].getSelection();
		if (firstText) {
			sel?.collapse(firstText, 0);
		} else {
			sel?.collapse(root, 0);
		}
	}

	/**
	 * Returns the outermost contenteditable root for a node.
	 *
	 * @param node Node.
	 * @returns Contenteditable root element, or null if none exists.
	 */
	public static getContentEditableRoot(node: Node): HTMLElement | null {
		let current: Node | null = node;
		let root: HTMLElement | null = null;
		while (current && current.nodeType === NodeTypeEnum.elementNode) {
			const el = <HTMLElement>current;
			if (el.isContentEditable) {
				root = el;
			}
			current = el[PropertySymbol.parentNode];
		}
		return root;
	}

	/**
	 * Returns the first Text node that is not inside a contenteditable=false subtree.
	 *
	 * @param root Root element to search within.
	 * @returns First editable Text node, or null if none exists.
	 */
	private static findFirstEditableTextNode(root: HTMLElement): Text | null {
		const walker = root[PropertySymbol.ownerDocument].createTreeWalker(root, NodeFilter.SHOW_ALL, {
			acceptNode(node: Node): number {
				if (
					node !== root &&
					node.nodeType === NodeTypeEnum.elementNode &&
					(<HTMLElement>node).contentEditable === 'false'
				) {
					return NodeFilter.FILTER_REJECT;
				}
				return node.nodeType === NodeTypeEnum.textNode
					? NodeFilter.FILTER_ACCEPT
					: NodeFilter.FILTER_SKIP;
			}
		});
		return <Text | null>walker.nextNode();
	}

	/**
	 * Returns whether an element is a form-associated custom element (its class declared
	 * `static formAssociated = true`, recorded by CustomElementRegistry.define()).
	 *
	 * @param element Element to check.
	 * @returns True if the element is a form-associated custom element.
	 */
	public static isFormAssociatedCustomElement(element: HTMLElement): boolean {
		return !!element[PropertySymbol.formAssociated];
	}

	/**
	 * Returns whether an element is disabled per the HTML "concept of disabled": its own
	 * `disabled` attribute, or being a descendant of a disabled <fieldset>, except inside
	 * that fieldset's first <legend> child.
	 *
	 * @param element Element to check.
	 * @returns True if the element is effectively disabled.
	 */
	public static isEffectivelyDisabled(element: Element): boolean {
		if (element.hasAttribute('disabled')) {
			return true;
		}
		let ancestor = element.parentElement;
		while (ancestor) {
			if (ancestor[PropertySymbol.tagName] === 'FIELDSET' && ancestor.hasAttribute('disabled')) {
				const legend = ancestor[PropertySymbol.elementArray].find(
					(child) => child[PropertySymbol.tagName] === 'LEGEND'
				);
				if (!legend || !legend.contains(element)) {
					return true;
				}
			}
			ancestor = ancestor.parentElement;
		}
		return false;
	}

	/**
	 * Returns whether an element or any of its ancestors has the inert attribute.
	 *
	 * @param element Element to check.
	 * @returns True if the element is in an inert tree.
	 */
	private static isInert(element: HTMLElement | SVGElement): boolean {
		let current: HTMLElement | SVGElement | null = <HTMLElement | SVGElement>(
			(element[PropertySymbol.proxy] || element)
		);
		while (current && typeof current.getAttribute === 'function') {
			if (current.getAttribute('inert') !== null) {
				return true;
			}
			current = <HTMLElement | SVGElement | null>current[PropertySymbol.parentNode];
		}
		return false;
	}

	/**
	 * Closes other auto popovers when a new auto popover is opened.  If the new
	 * popover is not an auto popover, this function does nothing.
	 *
	 * @param targetPopover The popover that was opened.
	 */
	public static maybeCloseOtherAutoPopovers(targetPopover: HTMLElement): void {
		if (targetPopover.popover !== 'auto') {
			return;
		}

		const document = targetPopover.ownerDocument;
		if (!document) {
			return;
		}

		// Find all popover elements in the document that are currently open.
		const openElements = document.querySelectorAll('[popover]');

		for (const el of openElements) {
			const htmlEl = <HTMLElement>el;

			// Skip if it's the target element itself.
			if (htmlEl === targetPopover) {
				continue;
			}

			// Skip manual popovers - only auto popovers light-dismiss.
			if (htmlEl.popover !== 'auto') {
				continue;
			}

			// Skip if the open popover is an ancestor of the newly opened popover.
			if (htmlEl.contains(targetPopover)) {
				continue;
			}

			// Close the other auto popover if it is open.
			if (htmlEl[PropertySymbol.popoverOpen]) {
				htmlEl.hidePopover();
			}
		}
	}

	/**
	 * Acts upon a popover element based on the action specified.
	 *
	 * @param popover The popover to act upon.
	 * @param action The action to perform on the popover.
	 * @param [source] The element that triggered the action.
	 */
	public static handlePopoverTargetAction(
		popover: HTMLElement,
		action: string,
		source?: HTMLElement
	): void {
		if (popover) {
			if (action === 'show' && !popover[PropertySymbol.popoverOpen]) {
				popover.showPopover({ source });
			} else if (action === 'hide' && popover[PropertySymbol.popoverOpen]) {
				popover.hidePopover();
			} else if (action === 'toggle') {
				popover.togglePopover({ source });
			}
		}
	}
}
