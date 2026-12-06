import type Element from '../nodes/element/Element.js';
import * as PropertySymbol from '../PropertySymbol.js';
import type SelectorItem from './SelectorItem.js';
import { hasClassToken } from './SelectorItem.js';
import NamespaceURI from '../config/NamespaceURI.js';
import NodeList from '../nodes/node/NodeList.js';
import NodeTypeEnum from '../nodes/node/NodeTypeEnum.js';
import DOMExceptionNameEnum from '../exception/DOMExceptionNameEnum.js';
import SelectorCombinatorEnum from './SelectorCombinatorEnum.js';
import type Document from '../nodes/document/Document.js';
import type DocumentFragment from '../nodes/document-fragment/DocumentFragment.js';
import SelectorParser from './SelectorParser.js';
import type ISelectorMatch from './ISelectorMatch.js';
import type IHTMLElementTagNameMap from '../config/IHTMLElementTagNameMap.js';
import type ISVGElementTagNameMap from '../config/ISVGElementTagNameMap.js';
import type ShadowRoot from '../nodes/shadow-root/ShadowRoot.js';
import type Node from '../nodes/node/Node.js';
import type { TGlobalMatchFunction } from './TGlobalMatchFunction.js';

/**
 * Invalid Selector RegExp.
 */
const INVALID_SELECTOR_REGEXP = /^[.#\[]?\d|[.#]$/;

/**
 * Shared global parsed-selector cache across Window instances (bounded to prevent unbounded growth).
 * SelectorItem instances do not retain references to Window or DOM nodes.
 */
const GLOBAL_SELECTOR_CACHE: Map<string, Array<Array<SelectorItem>>> = new Map();
const MAX_GLOBAL_SELECTOR_CACHE_SIZE = 4096;

/**
 * Selector groups whose result must not be stored in the query caches, as they depend on state
 * that does not invalidate them (":valid" and ":invalid" read live constraint validation state,
 * such as the current value of an input).
 */
const UNCACHEABLE_SELECTOR_GROUPS: WeakSet<Array<Array<SelectorItem>>> = new WeakSet();
const UNCACHEABLE_SELECTOR_REGEXP = /:(?:in)?valid(?![\w-])/i;
const NO_CACHE = { set: (): void => {} };

/**
 * Namespace-aware tag name comparison matching SelectorItem.matchWeight().
 *
 * @param element Element to test.
 * @param tagName Uppercased selector tag name.
 * @returns True if element matches tagName.
 */
function matchesTagName(element: Element, tagName: string): boolean {
	const elTag = element[PropertySymbol.tagName]!;
	return (
		elTag === tagName ||
		(element[PropertySymbol.namespaceURI] !== NamespaceURI.html && elTag.toUpperCase() === tagName)
	);
}

/**
 * Utility for query selection in an HTML element.
 *
 * @class QuerySelector
 */
export default class QuerySelector {
	public static globalMatchFunction: TGlobalMatchFunction = this.matches.bind(this);

	/**
	 * Parses selector groups using global + per-window cache.
	 *
	 * @param options Options.
	 * @param options.window Window.
	 * @param options.scope Scope.
	 * @param options.selector Selector string.
	 * @param [options.ignoreErrors] Ignore errors.
	 * @returns Parsed selector groups.
	 */
	public static getSelectorGroups(options: {
		window: any;
		scope: Element | DocumentFragment;
		selector: string;
		ignoreErrors?: boolean;
	}): Array<Array<SelectorItem>> {
		const trimmed = options.selector.trim();
		const globalCached = GLOBAL_SELECTOR_CACHE.get(trimmed);
		if (globalCached !== undefined) {
			return globalCached;
		}
		const groups = new SelectorParser({
			window: options.window,
			scope: options.scope,
			globalMatchFunction: this.globalMatchFunction,
			ignoreErrors: options.ignoreErrors
		}).getSelectorGroups(trimmed);

		if (UNCACHEABLE_SELECTOR_REGEXP.test(trimmed)) {
			UNCACHEABLE_SELECTOR_GROUPS.add(groups);
		}

		// Only cache non-empty valid selector groups globally (invalid selectors with ignoreErrors=true
		// return [], which must still throw when ignoreErrors=false).
		if (groups.length > 0 && GLOBAL_SELECTOR_CACHE.size < MAX_GLOBAL_SELECTOR_CACHE_SIZE) {
			GLOBAL_SELECTOR_CACHE.set(trimmed, groups);
		}
		return groups;
	}

	/**
	 * Finds elements based on a query selector.
	 *
	 * @param node Node to search in.
	 * @param selector Selector.
	 * @returns HTML elements.
	 */
	public static querySelectorAll<K extends keyof IHTMLElementTagNameMap>(
		node: Element | Document | DocumentFragment,
		selector: K
	): NodeList<IHTMLElementTagNameMap[K]>;

	/**
	 * Finds elements based on a query selector.
	 *
	 * @param node Node to search in.
	 * @param selector Selector.
	 * @returns HTML elements.
	 */
	public static querySelectorAll<K extends keyof ISVGElementTagNameMap>(
		node: Element | Document | DocumentFragment,
		selector: K
	): NodeList<ISVGElementTagNameMap[K]>;

	/**
	 * Finds elements based on a query selector.
	 *
	 * @param node Node to search in.
	 * @param selector Selector.
	 * @returns HTML elements.
	 */
	public static querySelectorAll<E extends Element = Element>(
		node: Element | Document | DocumentFragment,
		selector: string
	): NodeList<E>;

	/**
	 * Finds elements based on a query selector.
	 *
	 * @param node Node to search in.
	 * @param selector Selector.
	 * @returns HTML elements.
	 */
	public static querySelectorAll(
		node: Element | Document | DocumentFragment,
		selector: string
	): NodeList<Element> {
		const window = node[PropertySymbol.window];

		if (<string>selector === '') {
			throw new window.DOMException(
				`Failed to execute 'querySelectorAll' on '${node.constructor.name}': The provided selector is empty.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		if (typeof selector === 'function') {
			throw new window.DOMException(
				`Failed to execute 'querySelectorAll' on '${node.constructor.name}': '${selector}' is not a valid selector.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		if (typeof selector === 'symbol') {
			throw new window.TypeError(
				`Failed to execute 'querySelectorAll' on '${node.constructor.name}': Cannot convert a Symbol value to a string`
			);
		}

		if (typeof selector !== 'string') {
			selector = String(selector);
		}

		if (INVALID_SELECTOR_REGEXP.test(selector)) {
			throw new window.DOMException(
				`Failed to execute 'querySelectorAll' on '${node.constructor.name}': '${selector}' is not a valid selector.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		const selectorCache = node[PropertySymbol.cache].querySelectorAll;
		const rootForVersion = this.getVersionRoot(node);
		const nodeVersion = node[PropertySymbol.subtreeVersion];
		const docVersion = rootForVersion[PropertySymbol.subtreeVersion];

		const cachedResult = selectorCache.get(selector);

		if (cachedResult) {
			if (
				cachedResult.result !== null &&
				cachedResult.version === nodeVersion &&
				cachedResult.docVersion === docVersion
			) {
				return cachedResult.result;
			}
			selectorCache.delete(selector);
		}

		const isDoc = node[PropertySymbol.nodeType] === NodeTypeEnum.documentNode;
		const scope = isDoc ? (<Document>node).documentElement : node;
		const groups = this.getSelectorGroups({ window, scope, selector });
		const cache = UNCACHEABLE_SELECTOR_GROUPS.has(groups) ? NO_CACHE : selectorCache;
		const items: Element[] = [];
		const nodeList = new NodeList<Element>(PropertySymbol.illegalConstructor, items);

		const isElementOrShadow =
			node[PropertySymbol.nodeType] === NodeTypeEnum.elementNode ||
			(node[PropertySymbol.nodeType] === NodeTypeEnum.documentFragmentNode &&
				Boolean((<ShadowRoot>node)[PropertySymbol.host]));
		const rootElement = isElementOrShadow ? <Element>node : null;
		const stopBoundary = rootElement ? rootElement[PropertySymbol.parentNode] : node;

		if (groups.length === 1) {
			const selectorItems = groups[0];
			if (selectorItems.length > 0) {
				// Fast O(1) ID index path when querying inside Document (not ShadowRoot) and first item has #id
				if (
					selectorItems[0].id !== null &&
					node[PropertySymbol.isConnected] &&
					!(<Node>node)[PropertySymbol.rootNode]
				) {
					const doc = <Document>(isDoc ? node : node[PropertySymbol.ownerDocument]);
					const entry = doc[PropertySymbol.elementIdMap].get(selectorItems[0].id);
					if (!entry) {
						cache.set(selector, { result: nodeList, version: nodeVersion, docVersion });
						return nodeList;
					}
					const isSingleEl = (<Element>entry)[PropertySymbol.nodeType] !== undefined;
					if (!isSingleEl && (<{ elements: Element[] }>entry).elements.length === 0) {
						cache.set(selector, { result: nodeList, version: nodeVersion, docVersion });
						return nodeList;
					}
					const singleIdEl = isSingleEl
						? <Element>entry
						: (<{ elements: Element[] }>entry).elements.length === 1
							? (<{ elements: Element[] }>entry).elements[0]
							: null;
					if (singleIdEl !== null) {
						const idEl = singleIdEl;
						if (isDoc || this.isInclusiveDescendant(idEl, node)) {
							if (selectorItems.length === 1) {
								if (idEl !== rootElement && selectorItems[0].matchWeight(scope, idEl) !== -1) {
									items.push(idEl);
								}
								cache.set(selector, { result: nodeList, version: nodeVersion, docVersion });
								return nodeList;
							}
							const nextComb = selectorItems[1].combinator;
							if (
								(nextComb === SelectorCombinatorEnum.descendant ||
									nextComb === SelectorCombinatorEnum.child ||
									nextComb === SelectorCombinatorEnum.none) &&
								selectorItems[0].matchWeight(scope, idEl) !== -1
							) {
								const idStop = idEl[PropertySymbol.parentNode];
								if (nextComb === SelectorCombinatorEnum.child && selectorItems.length === 2) {
									const children = idEl[PropertySymbol.elementArray];
									const targetItem = selectorItems[1];
									for (let i = 0, max = children.length; i < max; i++) {
										if (targetItem.matchWeight(scope, children[i]) !== -1) {
											items.push(children[i]);
										}
									}
								} else {
									this.collectSingleGroup(
										scope,
										idEl[PropertySymbol.elementArray],
										selectorItems,
										selectorItems.length - 1,
										idStop,
										idEl,
										items
									);
								}
								cache.set(selector, { result: nodeList, version: nodeVersion, docVersion });
								return nodeList;
							}
						}
					}
				}

				const topChildren = node[PropertySymbol.elementArray];
				if (selectorItems.length === 1) {
					this.collectSimple(scope, topChildren, selectorItems[0], items);
				} else if (
					selectorItems.length === 2 &&
					selectorItems[1].combinator === SelectorCombinatorEnum.child &&
					(selectorItems[0].id !== null ||
						selectorItems[0].attributes !== null ||
						selectorItems[0].classNames !== null) &&
					selectorItems[1].id === null &&
					selectorItems[1].attributes === null &&
					selectorItems[1].classNames === null &&
					selectorItems[1].pseudos === null &&
					!selectorItems[0].isPseudoElement &&
					!selectorItems[1].isPseudoElement
				) {
					// Fast parent-first path for selective parent > simple child (e.g. tr[data-id="5"] > td)
					if (rootElement && selectorItems[0].matchWeight(scope, rootElement) !== -1) {
						this.collectChildCombinatorFromMatchedParent(
							scope,
							topChildren,
							selectorItems[0],
							selectorItems[1],
							items
						);
					} else {
						this.collectChildCombinatorParentFirst(
							scope,
							topChildren,
							selectorItems[0],
							selectorItems[1],
							items
						);
					}
				} else if (
					selectorItems.length === 2 &&
					selectorItems[1].combinator === SelectorCombinatorEnum.descendant &&
					selectorItems[0].pseudos === null
				) {
					// Fast top-down 2-stage collector for `ancestor descendant` (e.g. `table .btn.btn-primary`, `tbody tr.row:nth-child(odd)`).
					let ancestorAlreadyMatched = false;
					if (rootElement) {
						let anc: Node | null = rootElement;
						while (anc && anc !== stopBoundary) {
							if (
								anc[PropertySymbol.nodeType] === NodeTypeEnum.elementNode &&
								selectorItems[0].matchWeight(scope, <Element>anc) !== -1
							) {
								ancestorAlreadyMatched = true;
								break;
							}
							anc = anc[PropertySymbol.parentNode];
						}
					}
					if (ancestorAlreadyMatched) {
						this.collectSimple(scope, topChildren, selectorItems[1], items);
					} else {
						this.collectDescendantTopDown(
							scope,
							topChildren,
							selectorItems[0],
							selectorItems[1],
							items
						);
					}
				} else {
					this.collectSingleGroup(
						scope,
						topChildren,
						selectorItems,
						selectorItems.length - 1,
						stopBoundary,
						rootElement,
						items
					);
				}
			}
		} else if (groups.length > 1) {
			this.collectMultiGroup(
				scope,
				node[PropertySymbol.elementArray],
				groups,
				stopBoundary,
				rootElement,
				items
			);
		}

		cache.set(selector, {
			result: nodeList,
			version: nodeVersion,
			docVersion
		});

		return nodeList;
	}

	/**
	 * Finds an element based on a query selector.
	 *
	 * @param node Node to search in.
	 * @param selector Selector.
	 * @returns HTML element.
	 */
	public static querySelector<K extends keyof IHTMLElementTagNameMap>(
		node: Element | Document | DocumentFragment,
		selector: K
	): IHTMLElementTagNameMap[K] | null;

	/**
	 * Finds an element based on a query selector.
	 *
	 * @param node Node to search in.
	 * @param selector Selector.
	 * @returns HTML element.
	 */
	public static querySelector<K extends keyof ISVGElementTagNameMap>(
		node: Element | Document | DocumentFragment,
		selector: K
	): ISVGElementTagNameMap[K] | null;

	/**
	 * Finds an element based on a query selector.
	 *
	 * @param node Node to search in.
	 * @param selector Selector.
	 * @returns HTML element.
	 */
	public static querySelector<E extends Element = Element>(
		node: Element | Document | DocumentFragment,
		selector: string
	): E | null;

	/**
	 * Finds an element based on a query selector.
	 *
	 * @param node Node to search in.
	 * @param selector Selector.
	 * @returns HTML element.
	 */
	public static querySelector(
		node: Element | Document | DocumentFragment,
		selector: string
	): Element | null {
		const window = node[PropertySymbol.window];

		if (selector === '') {
			throw new window.DOMException(
				`Failed to execute 'querySelector' on '${node.constructor.name}': The provided selector is empty.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		if (typeof selector === 'function') {
			throw new window.DOMException(
				`Failed to execute 'querySelector' on '${node.constructor.name}': '${selector}' is not a valid selector.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		if (typeof selector === 'symbol') {
			throw new window.TypeError(
				`Failed to execute 'querySelector' on '${node.constructor.name}': Cannot convert a Symbol value to a string`
			);
		}

		if (typeof selector !== 'string') {
			selector = String(selector);
		}

		if (INVALID_SELECTOR_REGEXP.test(selector)) {
			throw new window.DOMException(
				`Failed to execute 'querySelector' on '${node.constructor.name}': '${selector}' is not a valid selector.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		const selectorCache = node[PropertySymbol.cache].querySelector;
		const rootForVersion = this.getVersionRoot(node);
		const nodeVersion = node[PropertySymbol.subtreeVersion];
		const docVersion = rootForVersion[PropertySymbol.subtreeVersion];

		const cachedResult = selectorCache.get(selector);

		if (cachedResult) {
			if (
				cachedResult.result !== null &&
				cachedResult.version === nodeVersion &&
				cachedResult.docVersion === docVersion
			) {
				return cachedResult.result.element;
			}
			selectorCache.delete(selector);
		}

		const isDoc = node[PropertySymbol.nodeType] === NodeTypeEnum.documentNode;
		const scope = isDoc ? (<Document>node).documentElement : node;
		const groups = this.getSelectorGroups({ window, scope, selector });
		const cache = UNCACHEABLE_SELECTOR_GROUPS.has(groups) ? NO_CACHE : selectorCache;

		const isElementOrShadow =
			node[PropertySymbol.nodeType] === NodeTypeEnum.elementNode ||
			(node[PropertySymbol.nodeType] === NodeTypeEnum.documentFragmentNode &&
				Boolean((<ShadowRoot>node)[PropertySymbol.host]));
		const rootElement = isElementOrShadow ? <Element>node : null;
		const stopBoundary = rootElement ? rootElement[PropertySymbol.parentNode] : node;

		let element: Element | null = null;

		if (groups.length === 1) {
			const selectorItems = groups[0];
			if (selectorItems.length > 0) {
				// Fast O(1) ID index path
				if (
					selectorItems[0].id !== null &&
					node[PropertySymbol.isConnected] &&
					!(<Node>node)[PropertySymbol.rootNode]
				) {
					const doc = <Document>(isDoc ? node : node[PropertySymbol.ownerDocument]);
					const entry = doc[PropertySymbol.elementIdMap].get(selectorItems[0].id);
					if (!entry) {
						cache.set(selector, {
							result: { element: null },
							version: nodeVersion,
							docVersion
						});
						return null;
					}
					const isSingleEl = (<Element>entry)[PropertySymbol.nodeType] !== undefined;
					if (!isSingleEl && (<{ elements: Element[] }>entry).elements.length === 0) {
						cache.set(selector, {
							result: { element: null },
							version: nodeVersion,
							docVersion
						});
						return null;
					}
					const singleIdEl = isSingleEl
						? <Element>entry
						: (<{ elements: Element[] }>entry).elements.length === 1
							? (<{ elements: Element[] }>entry).elements[0]
							: null;
					if (singleIdEl !== null) {
						const idEl = singleIdEl;
						if (isDoc || this.isInclusiveDescendant(idEl, node)) {
							if (selectorItems.length === 1) {
								element =
									idEl !== rootElement && selectorItems[0].matchWeight(scope, idEl) !== -1
										? idEl
										: null;
								cache.set(selector, { result: { element }, version: nodeVersion, docVersion });
								return element;
							}
							const nextComb = selectorItems[1].combinator;
							if (
								(nextComb === SelectorCombinatorEnum.descendant ||
									nextComb === SelectorCombinatorEnum.child ||
									nextComb === SelectorCombinatorEnum.none) &&
								selectorItems[0].matchWeight(scope, idEl) !== -1
							) {
								const idStop = idEl[PropertySymbol.parentNode];
								if (nextComb === SelectorCombinatorEnum.child && selectorItems.length === 2) {
									const children = idEl[PropertySymbol.elementArray];
									const targetItem = selectorItems[1];
									for (let i = 0, max = children.length; i < max; i++) {
										if (targetItem.matchWeight(scope, children[i]) !== -1) {
											element = children[i];
											break;
										}
									}
								} else {
									element = this.findFirstSingleGroup(
										scope,
										idEl[PropertySymbol.elementArray],
										selectorItems,
										selectorItems.length - 1,
										idStop,
										idEl
									);
								}
								cache.set(selector, { result: { element }, version: nodeVersion, docVersion });
								return element;
							}
						}
					}
				}

				const topChildren = node[PropertySymbol.elementArray];
				if (selectorItems.length === 1) {
					element = this.findFirstSimple(scope, topChildren, selectorItems[0]);
				} else if (
					selectorItems.length === 2 &&
					(selectorItems[1].combinator === SelectorCombinatorEnum.descendant ||
						selectorItems[1].combinator === SelectorCombinatorEnum.none) &&
					selectorItems[0].attributes !== null &&
					selectorItems[1].id === null
				) {
					// Fast top-down path for selective ancestor + descendant (e.g. [data-id="5"] .btn-primary)
					if (rootElement && selectorItems[0].matchWeight(scope, rootElement) !== -1) {
						element = this.findFirstSimple(scope, topChildren, selectorItems[1]);
					}
					if (!element) {
						element = this.findFirstDescendantTopDown(
							scope,
							topChildren,
							selectorItems[0],
							selectorItems[1]
						);
					}
				} else {
					element = this.findFirstSingleGroup(
						scope,
						topChildren,
						selectorItems,
						selectorItems.length - 1,
						stopBoundary,
						rootElement
					);
				}
			}
		} else if (groups.length > 1) {
			element = this.findFirstMultiGroup(
				scope,
				node[PropertySymbol.elementArray],
				groups,
				stopBoundary,
				rootElement
			);
		}

		cache.set(selector, {
			result: { element },
			version: nodeVersion,
			docVersion
		});

		return element;
	}

	/**
	 * Checks if an element matches a selector and returns priority weight.
	 *
	 * @param element Element to match.
	 * @param selector Selector to match with.
	 * @param [options] Options.
	 * @param [options.scope] Scope.
	 * @param [options.ignoreErrors] Ignores errors.
	 * @returns Result.
	 */
	public static matches(
		element: Element,
		selector: string,
		options?: { scope?: Element | Document | DocumentFragment | null; ignoreErrors?: boolean }
	): ISelectorMatch | null {
		const ignoreErrors = options?.ignoreErrors;
		const window = element[PropertySymbol.window];

		if (selector === '*') {
			return {
				priorityWeight: 1
			};
		}

		if (<string>selector === '') {
			if (ignoreErrors) {
				return null;
			}
			throw new window.DOMException(
				`Failed to execute 'matches' on '${element.constructor.name}': The provided selector is empty.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		if (typeof selector === 'function') {
			if (ignoreErrors) {
				return null;
			}
			throw new window.DOMException(
				`Failed to execute 'matches' on '${element.constructor.name}': '${selector}' is not a valid selector.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		if (typeof selector === 'symbol') {
			if (ignoreErrors) {
				return null;
			}
			throw new window.TypeError(`Cannot convert a Symbol value to a string`);
		}

		if (typeof selector !== 'string') {
			selector = String(selector);
		}

		if (INVALID_SELECTOR_REGEXP.test(selector)) {
			if (ignoreErrors) {
				return null;
			}
			throw new window.DOMException(
				`Failed to execute 'matches' on '${element.constructor.name}': '${selector}' is not a valid selector.`,
				DOMExceptionNameEnum.syntaxError
			);
		}

		const hasCustomScope = options?.scope !== undefined && options.scope !== null;
		const cache = !hasCustomScope ? element[PropertySymbol.cache].matches : null;
		let docVersion = -1;
		if (cache) {
			const rootForVersion = this.getVersionRoot(element);
			docVersion = rootForVersion[PropertySymbol.subtreeVersion];
			const cachedResult = cache.get(selector);
			if (cachedResult) {
				if (cachedResult.result !== null && cachedResult.docVersion === docVersion) {
					return cachedResult.result.match;
				}
				cache.delete(selector);
			}
		}

		const scopeOrElement = options?.scope || element;
		const scope =
			scopeOrElement[PropertySymbol.nodeType] === NodeTypeEnum.documentNode
				? (<Document>scopeOrElement).documentElement
				: scopeOrElement;

		const groups = this.getSelectorGroups({
			window,
			scope,
			selector,
			ignoreErrors
		});

		const cacheResult = cache !== null && !UNCACHEABLE_SELECTOR_GROUPS.has(groups);
		let matchResult: ISelectorMatch | null = null;

		for (let i = 0, max = groups.length; i < max; i++) {
			const items = groups[i];
			const len = items.length;
			if (len === 0) {
				continue;
			}
			const weight = this.matchChain(scope, element, items, len - 1, null, null, ignoreErrors);
			if (weight !== -1) {
				matchResult = { priorityWeight: weight };
				break;
			}
		}

		if (cacheResult) {
			cache.set(selector, {
				result: { match: matchResult },
				docVersion
			});
		}

		return matchResult;
	}

	/**
	 * Returns the root node whose subtreeVersion tracks mutations for this node.
	 *
	 * @param node Node.
	 * @returns Root node.
	 */
	private static getVersionRoot(node: Node): Node {
		if (node[PropertySymbol.isConnected]) {
			return node[PropertySymbol.ownerDocument] || node;
		}
		let root: Node = node;
		let next: Node | null =
			root[PropertySymbol.parentNode] || (<any>root)[PropertySymbol.host] || null;
		while (next) {
			root = next;
			next = root[PropertySymbol.parentNode] || (<any>root)[PropertySymbol.host] || null;
		}
		if (root[PropertySymbol.cacheData] === null) {
			// Ensure the detached root tracks mutations in Node.clearCache().
			void root[PropertySymbol.cache];
		}
		return root;
	}

	/**
	 * Matches a pre-parsed selector group (right-to-left) against an element, returning priority weight or -1.
	 * Used directly by CSSComputedStyle for zero-overhead rule matching.
	 *
	 * @param scope Scope.
	 * @param element Target element.
	 * @param selectorItems Selector items in left-to-right order.
	 * @param [ignoreErrors] Ignore errors.
	 * @returns Priority weight (>= 0) on match, or -1 on mismatch.
	 */
	public static matchSelectorItems(
		scope: Element | DocumentFragment | null,
		element: Element,
		selectorItems: SelectorItem[],
		ignoreErrors?: boolean
	): number {
		const len = selectorItems.length;
		if (len === 0) {
			return -1;
		}
		return this.matchChain(scope, element, selectorItems, len - 1, null, null, ignoreErrors);
	}

	/**
	 * Right-to-left selector chain matcher with zero allocations.
	 *
	 * @param scope Scope.
	 * @param element Current element.
	 * @param selectorItems Selector items (left-to-right).
	 * @param index Current index in selectorItems (matching right-to-left).
	 * @param stopBoundary Ancestor node that cannot be matched (exclusive), or null to stop at Document.
	 * @param rootElement Root element of querySelector/All (cannot match siblings outside rootElement).
	 * @param [ignoreErrors] Ignore errors.
	 * @returns Priority weight (>= 0) on match, or -1 on mismatch.
	 */
	private static matchChain(
		scope: Element | DocumentFragment | null,
		element: Element | ShadowRoot,
		selectorItems: SelectorItem[],
		index: number,
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null,
		ignoreErrors?: boolean
	): number {
		const item = selectorItems[index];
		const weight = item.matchWeight(scope, element, ignoreErrors);
		if (weight === -1) {
			return -1;
		}
		if (index === 0) {
			return weight;
		}

		switch (item.combinator) {
			case SelectorCombinatorEnum.child: {
				const parent = element[PropertySymbol.parentNode];
				if (
					!parent ||
					parent === stopBoundary ||
					parent[PropertySymbol.nodeType] === NodeTypeEnum.documentNode
				) {
					return -1;
				}
				const prevWeight = this.matchChain(
					scope,
					<Element>parent,
					selectorItems,
					index - 1,
					stopBoundary,
					rootElement,
					ignoreErrors
				);
				return prevWeight === -1 ? -1 : weight + prevWeight;
			}
			case SelectorCombinatorEnum.descendant:
			case SelectorCombinatorEnum.none: {
				let parent = element[PropertySymbol.parentNode];
				while (
					parent &&
					parent !== stopBoundary &&
					parent[PropertySymbol.nodeType] !== NodeTypeEnum.documentNode
				) {
					const prevWeight = this.matchChain(
						scope,
						<Element>parent,
						selectorItems,
						index - 1,
						stopBoundary,
						rootElement,
						ignoreErrors
					);
					if (prevWeight !== -1) {
						return weight + prevWeight;
					}
					parent = parent[PropertySymbol.parentNode];
				}
				return -1;
			}
			case SelectorCombinatorEnum.adjacentSibling: {
				if (element === rootElement) {
					return -1;
				}
				const parent = element[PropertySymbol.parentNode];
				if (!parent) {
					return -1;
				}
				const siblings = parent[PropertySymbol.elementArray];
				const idx = siblings.indexOf(<Element>element);
				if (idx <= 0) {
					return -1;
				}
				const prevWeight = this.matchChain(
					scope,
					siblings[idx - 1],
					selectorItems,
					index - 1,
					stopBoundary,
					rootElement,
					ignoreErrors
				);
				return prevWeight === -1 ? -1 : weight + prevWeight;
			}
			case SelectorCombinatorEnum.subsequentSibling: {
				if (element === rootElement) {
					return -1;
				}
				const parent = element[PropertySymbol.parentNode];
				if (!parent) {
					return -1;
				}
				const siblings = parent[PropertySymbol.elementArray];
				for (let i = siblings.indexOf(<Element>element) - 1; i >= 0; i--) {
					const prevWeight = this.matchChain(
						scope,
						siblings[i],
						selectorItems,
						index - 1,
						stopBoundary,
						rootElement,
						ignoreErrors
					);
					if (prevWeight !== -1) {
						return weight + prevWeight;
					}
				}
				return -1;
			}
		}

		return -1;
	}

	/**
	 * Checks whether el is an inclusive descendant of ancestor.
	 *
	 * @param el Element.
	 * @param ancestor Ancestor node.
	 * @returns True if inclusive descendant.
	 */
	private static isInclusiveDescendant(el: Node, ancestor: Node): boolean {
		let cur: Node | null = el;
		while (cur) {
			if (cur === ancestor) {
				return true;
			}
			cur = cur[PropertySymbol.parentNode];
		}
		return false;
	}

	/**
	 * Collects all matching elements for a single-item selector (DFS pre-order).
	 * @param scope
	 * @param children
	 * @param selectorItem
	 * @param results
	 */
	private static collectSimple(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItem: SelectorItem,
		results: Element[]
	): void {
		if (selectorItem.isPseudoElement) {
			return;
		}
		const tagName = selectorItem.tagName;
		const id = selectorItem.id;
		const classNames = selectorItem.classNames;
		const attributes = selectorItem.attributes;
		const pseudos = selectorItem.pseudos;

		// Specialized fast loops for the most common single-item selector shapes
		if (id === null && pseudos === null) {
			if (attributes === null) {
				if (classNames === null && tagName !== null) {
					if (tagName === '*') {
						this.collectAllElements(children, results);
					} else {
						this.collectByTag(children, tagName, results);
					}
					return;
				}
				if (classNames !== null && classNames.length === 1) {
					if (tagName === null || tagName === '*') {
						this.collectBySingleClass(children, classNames[0], results);
					} else {
						this.collectByTagAndClass(children, tagName, classNames[0], results);
					}
					return;
				}
				if (classNames !== null && classNames.length === 2) {
					if (tagName === null || tagName === '*') {
						this.collectByTwoClasses(children, classNames[0], classNames[1], results);
					} else {
						this.collectByTagAndTwoClasses(
							children,
							tagName,
							classNames[0],
							classNames[1],
							results
						);
					}
					return;
				}
			} else if (
				classNames === null &&
				attributes.length === 1 &&
				attributes[0].regExp === null &&
				attributes[0].name === attributes[0].name.toLowerCase()
			) {
				const attr = attributes[0];
				if (tagName === null || tagName === '*') {
					this.collectByExactAttribute(children, attr.name, attr.value, results);
				} else {
					this.collectByTagAndExactAttribute(children, tagName, attr.name, attr.value, results);
				}
				return;
			}
		}

		this.collectSimpleGeneric(scope, children, selectorItem, results);
	}

	/**
	 *
	 * @param children
	 * @param cls1
	 * @param cls2
	 * @param results
	 */
	private static collectByTwoClasses(
		children: Element[],
		cls1: string,
		cls2: string,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const attrs = child[PropertySymbol.attributesMap];
			if (attrs !== null) {
				const items = attrs[PropertySymbol.attrItems];
				if (items !== null && items.size > 0) {
					const entry = attrs[PropertySymbol.attrHasNamespaced]
						? attrs.getNamedItem('class')
						: items.get('class');
					if (entry !== undefined && entry !== null) {
						const classVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
						if (classVal && hasClassToken(classVal, cls1) && hasClassToken(classVal, cls2)) {
							results.push(child);
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectByTwoClasses(grandChildren, cls1, cls2, results);
			}
		}
	}

	/**
	 *
	 * @param children
	 * @param tagName
	 * @param cls1
	 * @param cls2
	 * @param results
	 */
	private static collectByTagAndTwoClasses(
		children: Element[],
		tagName: string,
		cls1: string,
		cls2: string,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const elTag = child[PropertySymbol.tagName]!;
			if (
				elTag === tagName ||
				(child[PropertySymbol.namespaceURI] !== NamespaceURI.html &&
					elTag.toUpperCase() === tagName)
			) {
				const attrs = child[PropertySymbol.attributesMap];
				if (attrs !== null) {
					const items = attrs[PropertySymbol.attrItems];
					if (items !== null && items.size > 0) {
						const entry = attrs[PropertySymbol.attrHasNamespaced]
							? attrs.getNamedItem('class')
							: items.get('class');
						if (entry !== undefined && entry !== null) {
							const classVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
							if (classVal && hasClassToken(classVal, cls1) && hasClassToken(classVal, cls2)) {
								results.push(child);
							}
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectByTagAndTwoClasses(grandChildren, tagName, cls1, cls2, results);
			}
		}
	}

	/**
	 *
	 * @param children
	 * @param attrName
	 * @param attrValue
	 * @param results
	 */
	private static collectByExactAttribute(
		children: Element[],
		attrName: string,
		attrValue: string | null,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const attrs = child[PropertySymbol.attributesMap];
			if (attrs !== null) {
				const items = attrs[PropertySymbol.attrItems];
				if (items !== null && items.size > 0) {
					const entry = attrs[PropertySymbol.attrHasNamespaced]
						? attrs.getNamedItem(attrName)
						: items.get(attrName);
					if (entry !== undefined && entry !== null) {
						if (attrValue === null) {
							results.push(child);
						} else {
							const val = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
							if (val === attrValue) {
								results.push(child);
							}
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectByExactAttribute(grandChildren, attrName, attrValue, results);
			}
		}
	}

	/**
	 *
	 * @param children
	 * @param tagName
	 * @param attrName
	 * @param attrValue
	 * @param results
	 */
	private static collectByTagAndExactAttribute(
		children: Element[],
		tagName: string,
		attrName: string,
		attrValue: string | null,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const elTag = child[PropertySymbol.tagName]!;
			if (
				elTag === tagName ||
				(child[PropertySymbol.namespaceURI] !== NamespaceURI.html &&
					elTag.toUpperCase() === tagName)
			) {
				const attrs = child[PropertySymbol.attributesMap];
				if (attrs !== null) {
					const items = attrs[PropertySymbol.attrItems];
					if (items !== null && items.size > 0) {
						const entry = attrs[PropertySymbol.attrHasNamespaced]
							? attrs.getNamedItem(attrName)
							: items.get(attrName);
						if (entry !== undefined && entry !== null) {
							if (attrValue === null) {
								results.push(child);
							} else {
								const val = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
								if (val === attrValue) {
									results.push(child);
								}
							}
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectByTagAndExactAttribute(grandChildren, tagName, attrName, attrValue, results);
			}
		}
	}

	/**
	 * Top-down 2-stage collector for `ancestorSelector descendantSelector` in exact DFS document order.
	 * @param scope
	 * @param children
	 * @param ancestorSelector
	 * @param descendantSelector
	 * @param results
	 */
	private static collectDescendantTopDown(
		scope: Element | DocumentFragment | null,
		children: Element[],
		ancestorSelector: SelectorItem,
		descendantSelector: SelectorItem,
		results: Element[]
	): void {
		const ancTag = ancestorSelector.tagName;
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length === 0) {
				continue;
			}
			if (
				(ancTag === null ||
					ancTag === '*' ||
					child[PropertySymbol.tagName] === ancTag ||
					(child[PropertySymbol.namespaceURI] !== NamespaceURI.html &&
						child[PropertySymbol.tagName]!.toUpperCase() === ancTag)) &&
				ancestorSelector.matchWeight(scope, child) !== -1
			) {
				this.collectSimple(scope, grandChildren, descendantSelector, results);
			} else {
				this.collectDescendantTopDown(
					scope,
					grandChildren,
					ancestorSelector,
					descendantSelector,
					results
				);
			}
		}
	}

	/**
	 *
	 * @param children
	 * @param results
	 */
	private static collectAllElements(children: Element[], results: Element[]): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			results.push(child);
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectAllElements(grandChildren, results);
			}
		}
	}

	/**
	 *
	 * @param children
	 * @param tagName
	 * @param results
	 */
	private static collectByTag(children: Element[], tagName: string, results: Element[]): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const elTag = child[PropertySymbol.tagName]!;
			if (
				elTag === tagName ||
				(child[PropertySymbol.namespaceURI] !== NamespaceURI.html &&
					elTag.toUpperCase() === tagName)
			) {
				results.push(child);
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectByTag(grandChildren, tagName, results);
			}
		}
	}

	/**
	 *
	 * @param children
	 * @param className
	 * @param results
	 */
	private static collectBySingleClass(
		children: Element[],
		className: string,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const attrs = child[PropertySymbol.attributesMap];
			if (attrs !== null) {
				const items = attrs[PropertySymbol.attrItems];
				if (items !== null && items.size > 0) {
					const entry = attrs[PropertySymbol.attrHasNamespaced]
						? attrs.getNamedItem('class')
						: items.get('class');
					if (entry !== undefined && entry !== null) {
						const classVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
						if (classVal && hasClassToken(classVal, className)) {
							results.push(child);
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectBySingleClass(grandChildren, className, results);
			}
		}
	}

	/**
	 *
	 * @param children
	 * @param tagName
	 * @param className
	 * @param results
	 */
	private static collectByTagAndClass(
		children: Element[],
		tagName: string,
		className: string,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const elTag = child[PropertySymbol.tagName]!;
			if (
				elTag === tagName ||
				(child[PropertySymbol.namespaceURI] !== NamespaceURI.html &&
					elTag.toUpperCase() === tagName)
			) {
				const attrs = child[PropertySymbol.attributesMap];
				if (attrs !== null) {
					const items = attrs[PropertySymbol.attrItems];
					if (items !== null && items.size > 0) {
						const entry = attrs[PropertySymbol.attrHasNamespaced]
							? attrs.getNamedItem('class')
							: items.get('class');
						if (entry !== undefined && entry !== null) {
							const classVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
							if (classVal && hasClassToken(classVal, className)) {
								results.push(child);
							}
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectByTagAndClass(grandChildren, tagName, className, results);
			}
		}
	}

	/**
	 *
	 * @param scope
	 * @param children
	 * @param selectorItem
	 * @param results
	 */
	private static collectSimpleGeneric(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItem: SelectorItem,
		results: Element[]
	): void {
		const tagName = selectorItem.tagName;
		if (tagName !== null && tagName !== '*') {
			this.collectSimpleGenericByTag(scope, children, selectorItem, tagName, results);
			return;
		}
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			if (selectorItem.matchWeight(scope, child) !== -1) {
				results.push(child);
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectSimpleGeneric(scope, grandChildren, selectorItem, results);
			}
		}
	}

	/**
	 *
	 * @param scope
	 * @param children
	 * @param selectorItem
	 * @param tagName
	 * @param results
	 */
	private static collectSimpleGenericByTag(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItem: SelectorItem,
		tagName: string,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const elTag = child[PropertySymbol.tagName]!;
			if (
				(elTag === tagName ||
					(child[PropertySymbol.namespaceURI] !== NamespaceURI.html &&
						elTag.toUpperCase() === tagName)) &&
				selectorItem.matchWeight(scope, child) !== -1
			) {
				results.push(child);
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectSimpleGenericByTag(scope, grandChildren, selectorItem, tagName, results);
			}
		}
	}

	/**
	 * Finds first matching element for a single-item selector (DFS pre-order).
	 * @param scope
	 * @param children
	 * @param selectorItem
	 */
	private static findFirstSimple(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItem: SelectorItem
	): Element | null {
		if (selectorItem.isPseudoElement) {
			return null;
		}
		if (
			selectorItem.id === null &&
			selectorItem.attributes === null &&
			selectorItem.pseudos === null &&
			selectorItem.classNames !== null &&
			selectorItem.classNames.length === 1 &&
			(selectorItem.tagName === null || selectorItem.tagName === '*')
		) {
			return this.findFirstBySingleClass(children, selectorItem.classNames[0]);
		}
		return this.findFirstSimpleGeneric(scope, children, selectorItem);
	}

	/**
	 *
	 * @param children
	 * @param className
	 */
	private static findFirstBySingleClass(children: Element[], className: string): Element | null {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const attrs = child[PropertySymbol.attributesMap];
			if (attrs !== null) {
				const items = attrs[PropertySymbol.attrItems];
				if (items !== null && items.size > 0) {
					const entry = attrs[PropertySymbol.attrHasNamespaced]
						? attrs.getNamedItem('class')
						: items.get('class');
					if (entry !== undefined && entry !== null) {
						const classVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
						if (classVal && hasClassToken(classVal, className)) {
							return child;
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				const found = this.findFirstBySingleClass(grandChildren, className);
				if (found) {
					return found;
				}
			}
		}
		return null;
	}

	/**
	 *
	 * @param scope
	 * @param children
	 * @param selectorItem
	 */
	private static findFirstSimpleGeneric(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItem: SelectorItem
	): Element | null {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			if (selectorItem.matchWeight(scope, child) !== -1) {
				return child;
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				const found = this.findFirstSimpleGeneric(scope, grandChildren, selectorItem);
				if (found) {
					return found;
				}
			}
		}
		return null;
	}

	/**
	 * Top-down parent-first collector for `parentSelector > simpleChildSelector` in exact document order.
	 * @param scope
	 * @param children
	 * @param parentSelector
	 * @param childSelector
	 * @param results
	 */
	private static collectChildCombinatorParentFirst(
		scope: Element | DocumentFragment | null,
		children: Element[],
		parentSelector: SelectorItem,
		childSelector: SelectorItem,
		results: Element[]
	): void {
		if (parentSelector.isPseudoElement || childSelector.isPseudoElement) {
			return;
		}
		const parentTag = parentSelector.tagName;
		const childTag = childSelector.tagName;

		// Specialized fast path for `tag[attr="val"] > childTag` (e.g. `tr[data-id="5"] > td`)
		if (
			parentSelector.id === null &&
			parentSelector.classNames === null &&
			parentSelector.pseudos === null &&
			parentSelector.attributes !== null &&
			parentSelector.attributes.length === 1 &&
			parentSelector.attributes[0].regExp === null &&
			parentSelector.attributes[0].name === parentSelector.attributes[0].name.toLowerCase()
		) {
			const attrName = parentSelector.attributes[0].name;
			const attrVal = parentSelector.attributes[0].value;
			this.collectChildCombinatorByAttrParent(
				children,
				parentTag,
				attrName,
				attrVal,
				childTag,
				results
			);
			return;
		}

		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length === 0) {
				continue;
			}
			const parentMatched =
				(parentTag === null || parentTag === '*' || matchesTagName(child, parentTag)) &&
				parentSelector.matchWeight(scope, child) !== -1;

			if (parentMatched) {
				for (let j = 0, gMax = grandChildren.length; j < gMax; j++) {
					const gc = grandChildren[j];
					if (childTag === null || childTag === '*' || matchesTagName(gc, childTag)) {
						results.push(gc);
					}
					const ggc = gc[PropertySymbol.elementArray];
					if (ggc.length > 0) {
						if (
							(parentTag === null || parentTag === '*' || matchesTagName(gc, parentTag)) &&
							parentSelector.matchWeight(scope, gc) !== -1
						) {
							this.collectChildCombinatorFromMatchedParent(
								scope,
								ggc,
								parentSelector,
								childSelector,
								results
							);
						} else {
							this.collectChildCombinatorParentFirst(
								scope,
								ggc,
								parentSelector,
								childSelector,
								results
							);
						}
					}
				}
			} else {
				this.collectChildCombinatorParentFirst(
					scope,
					grandChildren,
					parentSelector,
					childSelector,
					results
				);
			}
		}
	}

	/**
	 * Tests whether an element matches a tag + single exact attribute parent selector.
	 *
	 * @param element Element to test.
	 * @param parentTag Optional uppercased parent tag name.
	 * @param attrName Lowercased attribute name.
	 * @param attrVal Expected attribute value, or null for presence-only check.
	 * @returns True if element matches.
	 */
	private static matchesAttrParent(
		element: Element,
		parentTag: string | null,
		attrName: string,
		attrVal: string | null
	): boolean {
		if (parentTag !== null && parentTag !== '*' && !matchesTagName(element, parentTag)) {
			return false;
		}
		const attrs = element[PropertySymbol.attributesMap];
		if (attrs === null) {
			return false;
		}
		const items = attrs[PropertySymbol.attrItems];
		if (items === null || items.size === 0) {
			return false;
		}
		const entry = attrs[PropertySymbol.attrHasNamespaced]
			? attrs.getNamedItem(attrName)
			: items.get(attrName);
		if (entry === undefined || entry === null) {
			return false;
		}
		if (attrVal === null) {
			return true;
		}
		const v = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
		return v === attrVal;
	}

	/**
	 *
	 * @param children
	 * @param parentTag
	 * @param attrName
	 * @param attrVal
	 * @param childTag
	 * @param results
	 * @param isParentMatched
	 */
	private static collectChildCombinatorByAttrParent(
		children: Element[],
		parentTag: string | null,
		attrName: string,
		attrVal: string | null,
		childTag: string | null,
		results: Element[],
		isParentMatched = false
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			if (
				isParentMatched &&
				(childTag === null || childTag === '*' || matchesTagName(child, childTag))
			) {
				results.push(child);
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length === 0) {
				continue;
			}
			const childIsMatchingParent = this.matchesAttrParent(child, parentTag, attrName, attrVal);
			this.collectChildCombinatorByAttrParent(
				grandChildren,
				parentTag,
				attrName,
				attrVal,
				childTag,
				results,
				childIsMatchingParent
			);
		}
	}

	/**
	 *
	 * @param scope
	 * @param grandChildren
	 * @param parentSelector
	 * @param childSelector
	 * @param results
	 */
	private static collectChildCombinatorFromMatchedParent(
		scope: Element | DocumentFragment | null,
		grandChildren: Element[],
		parentSelector: SelectorItem,
		childSelector: SelectorItem,
		results: Element[]
	): void {
		if (childSelector.isPseudoElement) {
			return;
		}
		const parentTag = parentSelector.tagName;
		const childTag = childSelector.tagName;
		for (let j = 0, gMax = grandChildren.length; j < gMax; j++) {
			const gc = grandChildren[j];
			if (childTag === null || childTag === '*' || matchesTagName(gc, childTag)) {
				results.push(gc);
			}
			const ggc = gc[PropertySymbol.elementArray];
			if (ggc.length > 0) {
				if (
					(parentTag === null || parentTag === '*' || matchesTagName(gc, parentTag)) &&
					parentSelector.matchWeight(scope, gc) !== -1
				) {
					this.collectChildCombinatorFromMatchedParent(
						scope,
						ggc,
						parentSelector,
						childSelector,
						results
					);
				} else {
					this.collectChildCombinatorParentFirst(
						scope,
						ggc,
						parentSelector,
						childSelector,
						results
					);
				}
			}
		}
	}

	/**
	 * Top-down first-match finder for `ancestorSelector descendantSelector` in exact document order.
	 * @param scope
	 * @param children
	 * @param ancestorSelector
	 * @param descendantSelector
	 */
	private static findFirstDescendantTopDown(
		scope: Element | DocumentFragment | null,
		children: Element[],
		ancestorSelector: SelectorItem,
		descendantSelector: SelectorItem
	): Element | null {
		if (ancestorSelector.isPseudoElement || descendantSelector.isPseudoElement) {
			return null;
		}
		const ancTag = ancestorSelector.tagName;
		// Specialized fast path for `[attr="val"] descendant` (e.g. `[data-id="5"] .btn-primary`)
		if (
			ancestorSelector.id === null &&
			ancestorSelector.classNames === null &&
			ancestorSelector.pseudos === null &&
			ancestorSelector.attributes !== null &&
			ancestorSelector.attributes.length === 1 &&
			ancestorSelector.attributes[0].regExp === null &&
			ancestorSelector.attributes[0].name === ancestorSelector.attributes[0].name.toLowerCase()
		) {
			return this.findFirstDescendantByAttrAncestor(
				scope,
				children,
				ancTag,
				ancestorSelector.attributes[0].name,
				ancestorSelector.attributes[0].value,
				descendantSelector
			);
		}
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length === 0) {
				continue;
			}
			if (
				(ancTag === null || ancTag === '*' || matchesTagName(child, ancTag)) &&
				ancestorSelector.matchWeight(scope, child) !== -1
			) {
				const found = this.findFirstSimple(scope, grandChildren, descendantSelector);
				if (found) {
					return found;
				}
			} else {
				const found = this.findFirstDescendantTopDown(
					scope,
					grandChildren,
					ancestorSelector,
					descendantSelector
				);
				if (found) {
					return found;
				}
			}
		}
		return null;
	}

	/**
	 *
	 * @param scope
	 * @param children
	 * @param ancTag
	 * @param attrName
	 * @param attrVal
	 * @param descendantSelector
	 */
	private static findFirstDescendantByAttrAncestor(
		scope: Element | DocumentFragment | null,
		children: Element[],
		ancTag: string | null,
		attrName: string,
		attrVal: string | null,
		descendantSelector: SelectorItem
	): Element | null {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length === 0) {
				continue;
			}
			let matched = false;
			if (ancTag === null || ancTag === '*' || matchesTagName(child, ancTag)) {
				const attrs = child[PropertySymbol.attributesMap];
				if (attrs !== null) {
					const items = attrs[PropertySymbol.attrItems];
					if (items !== null && items.size > 0) {
						const entry = attrs[PropertySymbol.attrHasNamespaced]
							? attrs.getNamedItem(attrName)
							: items.get(attrName);
						if (entry !== undefined && entry !== null) {
							if (attrVal === null) {
								matched = true;
							} else {
								const v = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
								matched = v === attrVal;
							}
						}
					}
				}
			}
			if (matched) {
				const found = this.findFirstSimple(scope, grandChildren, descendantSelector);
				if (found) {
					return found;
				}
			} else {
				const found = this.findFirstDescendantByAttrAncestor(
					scope,
					grandChildren,
					ancTag,
					attrName,
					attrVal,
					descendantSelector
				);
				if (found) {
					return found;
				}
			}
		}
		return null;
	}

	/**
	 * Collects all matching elements for a single multi-item selector group (DFS pre-order, right-to-left match).
	 * @param scope
	 * @param children
	 * @param selectorItems
	 * @param lastIndex
	 * @param stopBoundary
	 * @param rootElement
	 * @param results
	 */
	private static collectSingleGroup(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItems: SelectorItem[],
		lastIndex: number,
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null,
		results: Element[]
	): void {
		const target = selectorItems[lastIndex];
		const targetTag = target.tagName !== null && target.tagName !== '*' ? target.tagName : null;
		const targetClass =
			targetTag === null && target.classNames !== null && target.classNames.length > 0
				? target.classNames[0]
				: null;

		if (targetTag !== null) {
			if (target.classNames !== null && target.classNames.length > 0) {
				this.collectSingleGroupByTagAndClass(
					scope,
					children,
					selectorItems,
					lastIndex,
					stopBoundary,
					rootElement,
					targetTag,
					target.classNames[0],
					results
				);
				return;
			}
			this.collectSingleGroupByTag(
				scope,
				children,
				selectorItems,
				lastIndex,
				stopBoundary,
				rootElement,
				targetTag,
				results
			);
			return;
		}
		if (targetClass !== null) {
			this.collectSingleGroupByClass(
				scope,
				children,
				selectorItems,
				lastIndex,
				stopBoundary,
				rootElement,
				targetClass,
				results
			);
			return;
		}
		this.collectSingleGroupGeneric(
			scope,
			children,
			selectorItems,
			lastIndex,
			stopBoundary,
			rootElement,
			results
		);
	}

	/**
	 *
	 * @param scope
	 * @param children
	 * @param selectorItems
	 * @param lastIndex
	 * @param stopBoundary
	 * @param rootElement
	 * @param targetTag
	 * @param targetClass
	 * @param results
	 */
	private static collectSingleGroupByTagAndClass(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItems: SelectorItem[],
		lastIndex: number,
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null,
		targetTag: string,
		targetClass: string,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const elTag = child[PropertySymbol.tagName]!;
			if (
				elTag === targetTag ||
				(child[PropertySymbol.namespaceURI] !== NamespaceURI.html &&
					elTag.toUpperCase() === targetTag)
			) {
				const attrs = child[PropertySymbol.attributesMap];
				if (attrs !== null) {
					const items = attrs[PropertySymbol.attrItems];
					if (items !== null && items.size > 0) {
						const entry = attrs[PropertySymbol.attrHasNamespaced]
							? attrs.getNamedItem('class')
							: items.get('class');
						if (entry !== undefined && entry !== null) {
							const classVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
							if (
								classVal &&
								hasClassToken(classVal, targetClass) &&
								this.matchChain(
									scope,
									child,
									selectorItems,
									lastIndex,
									stopBoundary,
									rootElement
								) !== -1
							) {
								results.push(child);
							}
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectSingleGroupByTagAndClass(
					scope,
					grandChildren,
					selectorItems,
					lastIndex,
					stopBoundary,
					rootElement,
					targetTag,
					targetClass,
					results
				);
			}
		}
	}

	/**
	 *
	 * @param scope
	 * @param children
	 * @param selectorItems
	 * @param lastIndex
	 * @param stopBoundary
	 * @param rootElement
	 * @param targetTag
	 * @param results
	 */
	private static collectSingleGroupByTag(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItems: SelectorItem[],
		lastIndex: number,
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null,
		targetTag: string,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const elTag = child[PropertySymbol.tagName]!;
			if (
				(elTag === targetTag ||
					(child[PropertySymbol.namespaceURI] !== NamespaceURI.html &&
						elTag.toUpperCase() === targetTag)) &&
				this.matchChain(scope, child, selectorItems, lastIndex, stopBoundary, rootElement) !== -1
			) {
				results.push(child);
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectSingleGroupByTag(
					scope,
					grandChildren,
					selectorItems,
					lastIndex,
					stopBoundary,
					rootElement,
					targetTag,
					results
				);
			}
		}
	}

	/**
	 *
	 * @param scope
	 * @param children
	 * @param selectorItems
	 * @param lastIndex
	 * @param stopBoundary
	 * @param rootElement
	 * @param targetClass
	 * @param results
	 */
	private static collectSingleGroupByClass(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItems: SelectorItem[],
		lastIndex: number,
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null,
		targetClass: string,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			const attrs = child[PropertySymbol.attributesMap];
			if (attrs !== null) {
				const items = attrs[PropertySymbol.attrItems];
				if (items !== null && items.size > 0) {
					const entry = attrs[PropertySymbol.attrHasNamespaced]
						? attrs.getNamedItem('class')
						: items.get('class');
					if (entry !== undefined && entry !== null) {
						const classVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
						if (
							classVal &&
							hasClassToken(classVal, targetClass) &&
							this.matchChain(scope, child, selectorItems, lastIndex, stopBoundary, rootElement) !==
								-1
						) {
							results.push(child);
						}
					}
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectSingleGroupByClass(
					scope,
					grandChildren,
					selectorItems,
					lastIndex,
					stopBoundary,
					rootElement,
					targetClass,
					results
				);
			}
		}
	}

	/**
	 *
	 * @param scope
	 * @param children
	 * @param selectorItems
	 * @param lastIndex
	 * @param stopBoundary
	 * @param rootElement
	 * @param results
	 */
	private static collectSingleGroupGeneric(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItems: SelectorItem[],
		lastIndex: number,
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null,
		results: Element[]
	): void {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			if (
				this.matchChain(scope, child, selectorItems, lastIndex, stopBoundary, rootElement) !== -1
			) {
				results.push(child);
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectSingleGroupGeneric(
					scope,
					grandChildren,
					selectorItems,
					lastIndex,
					stopBoundary,
					rootElement,
					results
				);
			}
		}
	}

	/**
	 * Finds first matching element for a single multi-item selector group (DFS pre-order).
	 * @param scope
	 * @param children
	 * @param selectorItems
	 * @param lastIndex
	 * @param stopBoundary
	 * @param rootElement
	 */
	private static findFirstSingleGroup(
		scope: Element | DocumentFragment | null,
		children: Element[],
		selectorItems: SelectorItem[],
		lastIndex: number,
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null
	): Element | null {
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			if (
				this.matchChain(scope, child, selectorItems, lastIndex, stopBoundary, rootElement) !== -1
			) {
				return child;
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				const found = this.findFirstSingleGroup(
					scope,
					grandChildren,
					selectorItems,
					lastIndex,
					stopBoundary,
					rootElement
				);
				if (found) {
					return found;
				}
			}
		}
		return null;
	}

	/**
	 * Collects all matching elements across multiple comma-separated selector groups in a single DFS pass.
	 * @param scope
	 * @param children
	 * @param groups
	 * @param stopBoundary
	 * @param rootElement
	 * @param results
	 */
	private static collectMultiGroup(
		scope: Element | DocumentFragment | null,
		children: Element[],
		groups: SelectorItem[][],
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null,
		results: Element[]
	): void {
		const groupCount = groups.length;
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			for (let g = 0; g < groupCount; g++) {
				const selectorItems = groups[g];
				const lastIndex = selectorItems.length - 1;
				if (
					lastIndex >= 0 &&
					this.matchChain(scope, child, selectorItems, lastIndex, stopBoundary, rootElement) !== -1
				) {
					results.push(child);
					break;
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				this.collectMultiGroup(scope, grandChildren, groups, stopBoundary, rootElement, results);
			}
		}
	}

	/**
	 * Finds first matching element across multiple comma-separated selector groups in a single DFS pass.
	 * @param scope
	 * @param children
	 * @param groups
	 * @param stopBoundary
	 * @param rootElement
	 */
	private static findFirstMultiGroup(
		scope: Element | DocumentFragment | null,
		children: Element[],
		groups: SelectorItem[][],
		stopBoundary: Node | null,
		rootElement: Element | ShadowRoot | null
	): Element | null {
		const groupCount = groups.length;
		for (let i = 0, max = children.length; i < max; i++) {
			const child = children[i];
			for (let g = 0; g < groupCount; g++) {
				const selectorItems = groups[g];
				const lastIndex = selectorItems.length - 1;
				if (
					lastIndex >= 0 &&
					this.matchChain(scope, child, selectorItems, lastIndex, stopBoundary, rootElement) !== -1
				) {
					return child;
				}
			}
			const grandChildren = child[PropertySymbol.elementArray];
			if (grandChildren.length > 0) {
				const found = this.findFirstMultiGroup(
					scope,
					grandChildren,
					groups,
					stopBoundary,
					rootElement
				);
				if (found) {
					return found;
				}
			}
		}
		return null;
	}
}
