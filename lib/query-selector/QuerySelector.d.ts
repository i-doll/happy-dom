import type Element from '../nodes/element/Element.js';
import type SelectorItem from './SelectorItem.js';
import NodeList from '../nodes/node/NodeList.js';
import type Document from '../nodes/document/Document.js';
import type DocumentFragment from '../nodes/document-fragment/DocumentFragment.js';
import type ISelectorMatch from './ISelectorMatch.js';
import type IHTMLElementTagNameMap from '../config/IHTMLElementTagNameMap.js';
import type ISVGElementTagNameMap from '../config/ISVGElementTagNameMap.js';
import type { TGlobalMatchFunction } from './TGlobalMatchFunction.js';
/**
 * Utility for query selection in an HTML element.
 *
 * @class QuerySelector
 */
export default class QuerySelector {
    static globalMatchFunction: TGlobalMatchFunction;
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
    static getSelectorGroups(options: {
        window: any;
        scope: Element | DocumentFragment;
        selector: string;
        ignoreErrors?: boolean;
    }): Array<Array<SelectorItem>>;
    /**
     * Finds elements based on a query selector.
     *
     * @param node Node to search in.
     * @param selector Selector.
     * @returns HTML elements.
     */
    static querySelectorAll<K extends keyof IHTMLElementTagNameMap>(node: Element | Document | DocumentFragment, selector: K): NodeList<IHTMLElementTagNameMap[K]>;
    /**
     * Finds elements based on a query selector.
     *
     * @param node Node to search in.
     * @param selector Selector.
     * @returns HTML elements.
     */
    static querySelectorAll<K extends keyof ISVGElementTagNameMap>(node: Element | Document | DocumentFragment, selector: K): NodeList<ISVGElementTagNameMap[K]>;
    /**
     * Finds elements based on a query selector.
     *
     * @param node Node to search in.
     * @param selector Selector.
     * @returns HTML elements.
     */
    static querySelectorAll<E extends Element = Element>(node: Element | Document | DocumentFragment, selector: string): NodeList<E>;
    /**
     * Finds an element based on a query selector.
     *
     * @param node Node to search in.
     * @param selector Selector.
     * @returns HTML element.
     */
    static querySelector<K extends keyof IHTMLElementTagNameMap>(node: Element | Document | DocumentFragment, selector: K): IHTMLElementTagNameMap[K] | null;
    /**
     * Finds an element based on a query selector.
     *
     * @param node Node to search in.
     * @param selector Selector.
     * @returns HTML element.
     */
    static querySelector<K extends keyof ISVGElementTagNameMap>(node: Element | Document | DocumentFragment, selector: K): ISVGElementTagNameMap[K] | null;
    /**
     * Finds an element based on a query selector.
     *
     * @param node Node to search in.
     * @param selector Selector.
     * @returns HTML element.
     */
    static querySelector<E extends Element = Element>(node: Element | Document | DocumentFragment, selector: string): E | null;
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
    static matches(element: Element, selector: string, options?: {
        scope?: Element | Document | DocumentFragment | null;
        ignoreErrors?: boolean;
    }): ISelectorMatch | null;
    /**
     * Returns the root node whose subtreeVersion tracks mutations for this node.
     *
     * @param node Node.
     * @returns Root node.
     */
    private static getVersionRoot;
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
    static matchSelectorItems(scope: Element | DocumentFragment | null, element: Element, selectorItems: SelectorItem[], ignoreErrors?: boolean): number;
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
    private static matchChain;
    /**
     * Checks whether el is an inclusive descendant of ancestor.
     *
     * @param el Element.
     * @param ancestor Ancestor node.
     * @returns True if inclusive descendant.
     */
    private static isInclusiveDescendant;
    /**
     * Collects all matching elements for a single-item selector (DFS pre-order).
     * @param scope
     * @param children
     * @param selectorItem
     * @param results
     */
    private static collectSimple;
    /**
     *
     * @param children
     * @param cls1
     * @param cls2
     * @param results
     */
    private static collectByTwoClasses;
    /**
     *
     * @param children
     * @param tagName
     * @param cls1
     * @param cls2
     * @param results
     */
    private static collectByTagAndTwoClasses;
    /**
     *
     * @param children
     * @param attrName
     * @param attrValue
     * @param results
     */
    private static collectByExactAttribute;
    /**
     *
     * @param children
     * @param tagName
     * @param attrName
     * @param attrValue
     * @param results
     */
    private static collectByTagAndExactAttribute;
    /**
     * Top-down 2-stage collector for `ancestorSelector descendantSelector` in exact DFS document order.
     * @param scope
     * @param children
     * @param ancestorSelector
     * @param descendantSelector
     * @param results
     */
    private static collectDescendantTopDown;
    /**
     *
     * @param children
     * @param results
     */
    private static collectAllElements;
    /**
     *
     * @param children
     * @param tagName
     * @param results
     */
    private static collectByTag;
    /**
     *
     * @param children
     * @param className
     * @param results
     */
    private static collectBySingleClass;
    /**
     *
     * @param children
     * @param tagName
     * @param className
     * @param results
     */
    private static collectByTagAndClass;
    /**
     *
     * @param scope
     * @param children
     * @param selectorItem
     * @param results
     */
    private static collectSimpleGeneric;
    /**
     *
     * @param scope
     * @param children
     * @param selectorItem
     * @param tagName
     * @param results
     */
    private static collectSimpleGenericByTag;
    /**
     * Finds first matching element for a single-item selector (DFS pre-order).
     * @param scope
     * @param children
     * @param selectorItem
     */
    private static findFirstSimple;
    /**
     *
     * @param children
     * @param className
     */
    private static findFirstBySingleClass;
    /**
     *
     * @param scope
     * @param children
     * @param selectorItem
     */
    private static findFirstSimpleGeneric;
    /**
     * Top-down parent-first collector for `parentSelector > simpleChildSelector` in exact document order.
     * @param scope
     * @param children
     * @param parentSelector
     * @param childSelector
     * @param results
     */
    private static collectChildCombinatorParentFirst;
    /**
     * Tests whether an element matches a tag + single exact attribute parent selector.
     *
     * @param element Element to test.
     * @param parentTag Optional uppercased parent tag name.
     * @param attrName Lowercased attribute name.
     * @param attrVal Expected attribute value, or null for presence-only check.
     * @returns True if element matches.
     */
    private static matchesAttrParent;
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
    private static collectChildCombinatorByAttrParent;
    /**
     *
     * @param scope
     * @param grandChildren
     * @param parentSelector
     * @param childSelector
     * @param results
     */
    private static collectChildCombinatorFromMatchedParent;
    /**
     * Top-down first-match finder for `ancestorSelector descendantSelector` in exact document order.
     * @param scope
     * @param children
     * @param ancestorSelector
     * @param descendantSelector
     */
    private static findFirstDescendantTopDown;
    /**
     *
     * @param scope
     * @param children
     * @param ancTag
     * @param attrName
     * @param attrVal
     * @param descendantSelector
     */
    private static findFirstDescendantByAttrAncestor;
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
    private static collectSingleGroup;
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
    private static collectSingleGroupByTagAndClass;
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
    private static collectSingleGroupByTag;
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
    private static collectSingleGroupByClass;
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
    private static collectSingleGroupGeneric;
    /**
     * Finds first matching element for a single multi-item selector group (DFS pre-order).
     * @param scope
     * @param children
     * @param selectorItems
     * @param lastIndex
     * @param stopBoundary
     * @param rootElement
     */
    private static findFirstSingleGroup;
    /**
     * Collects all matching elements across multiple comma-separated selector groups in a single DFS pass.
     * @param scope
     * @param children
     * @param groups
     * @param stopBoundary
     * @param rootElement
     * @param results
     */
    private static collectMultiGroup;
    /**
     * Finds first matching element across multiple comma-separated selector groups in a single DFS pass.
     * @param scope
     * @param children
     * @param groups
     * @param stopBoundary
     * @param rootElement
     */
    private static findFirstMultiGroup;
}
//# sourceMappingURL=QuerySelector.d.ts.map