import type Element from '../../../nodes/element/Element.js';
import CSSPropertyManager from '../property-manager/CSSPropertyManager.js';
/**
 * CSS Style Declaration utility
 */
export default class CSSComputedStyle {
    private static sharedInstance;
    private element;
    /**
     * Constructor.
     *
     * @param element Element.
     * @param [computed] Computed.
     */
    constructor(element: Element);
    /**
     * Static fast path that avoids allocating a CSSComputedStyle instance per call.
     *
     * @param element Element.
     * @returns Property manager.
     */
    static getComputedStyle(element: Element): CSSPropertyManager;
    /**
     * Returns style sheets.
     *
     * @returns Style sheets.
     */
    getComputedStyle(): CSSPropertyManager;
    /**
     * Returns style sheets for a Document or ShadowRoot.
     *
     * @param root Root element.
     * @returns Style sheets.
     */
    private getStyleSheets;
    /**
     * Builds or retrieves a rule index for a CSSStyleSheet.
     *
     * @param styleSheet StyleSheet.
     * @returns Rule index.
     */
    private getOrBuildRuleIndex;
    /**
     * Matches all rules in a CSSStyleSheet against target elements using the rule index.
     *
     * @param styleSheet StyleSheet.
     * @param elements Target elements to compute styles for.
     * @param scopeElements All elements in scope (for @scope rules).
     * @param orderOffset Base rule order offset across stylesheets.
     * @returns Updated orderOffset.
     */
    private matchStyleSheet;
    /**
     * Tests a bucket of indexed selector entries against an element.
     * @param el
     * @param entries
     * @param matched
     * @param orderOffset
     */
    private testBucket;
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
    private parseCSSRules;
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
    private parseMeasurementsInValue;
    /**
     * Gets the cached property manager for a node.
     *
     * @param node Node.
     * @returns CSS property manager or null if not available.
     */
    private getCachedPropertyManager;
}
//# sourceMappingURL=CSSComputedStyle.d.ts.map