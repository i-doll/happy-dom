import type Element from '../nodes/element/Element.js';
import SelectorCombinatorEnum from './SelectorCombinatorEnum.js';
import type ISelectorAttribute from './ISelectorAttribute.js';
import type ISelectorMatch from './ISelectorMatch.js';
import type ISelectorPseudo from './ISelectorPseudo.js';
import type DocumentFragment from '../nodes/document-fragment/DocumentFragment.js';
import type ShadowRoot from '../nodes/shadow-root/ShadowRoot.js';
import type { TGlobalMatchFunction } from './TGlobalMatchFunction.js';
/**
 * Zero-allocation check for whether a whitespace-delimited class string contains a token.
 *
 * @param classValue Class attribute value.
 * @param token Class name token.
 * @returns True if token is present.
 */
export declare function hasClassToken(classValue: string, token: string): boolean;
/**
 * Selector item.
 */
export default class SelectorItem {
    tagName: string | null;
    id: string | null;
    classNames: string[] | null;
    attributes: ISelectorAttribute[] | null;
    pseudos: ISelectorPseudo[] | null;
    isPseudoElement: boolean;
    combinator: SelectorCombinatorEnum;
    globalMatchFunction: TGlobalMatchFunction;
    /**
     * Constructor.
     *
     * @param options Options.
     * @param options.globalMatchFunction Global match function.
     * @param [options.combinator] Combinator.
     * @param [options.tagName] Tag name.
     * @param [options.id] ID.
     * @param [options.classNames] Class names.
     * @param [options.attributes] Attributes.
     * @param [options.pseudos] Pseudos.
     * @param [options.isPseudoElement] Is pseudo element.
     * @param [options.ignoreErrors] Ignore errors.
     */
    constructor(options: {
        globalMatchFunction: TGlobalMatchFunction;
        tagName?: string;
        id?: string;
        classNames?: string[];
        attributes?: ISelectorAttribute[];
        pseudos?: ISelectorPseudo[];
        isPseudoElement?: boolean;
        combinator?: SelectorCombinatorEnum;
    });
    /**
     * Matches a selector against an element.
     *
     * @param scope Scope.
     * @param element HTML element.
     * @param [ignoreErrors] Ignores errors.
     * @returns Result.
     */
    match(scope: Element | DocumentFragment | null, element: Element | ShadowRoot, ignoreErrors?: boolean): ISelectorMatch | null;
    /**
     * Zero-allocation selector match returning priority weight, or -1 if it does not match.
     *
     * @param scope Scope.
     * @param element HTML element or ShadowRoot.
     * @param [ignoreErrors] Ignores errors.
     * @returns Priority weight (>= 0) on match, or -1 on mismatch.
     */
    matchWeight(scope: Element | DocumentFragment | null, element: Element | ShadowRoot, ignoreErrors?: boolean): number;
    /**
     * Matches a pseudo selector, returning priorityWeight or -1.
     *
     * @param scope Scope.
     * @param element Element.
     * @param [ignoreErrors] Ignores errors.
     * @returns Priority weight or -1.
     */
    private matchPseudoWeight;
    /**
     * Matches a single pseudo selector item, returning priority weight or -1.
     *
     * @param scope Scope.
     * @param element Element.
     * @param parentChildren Parent children.
     * @param pseudo Pseudo.
     * @param [ignoreErrors] Ignores errors.
     * @returns Priority weight or -1.
     */
    private matchPseudoItemWeight;
    /**
     * Matches a selector item against children of an element.
     *
     * @param scope Scope.
     * @param selectorItem Selector item.
     * @param element Element.
     * @param [ignoreErrors] Ignores errors.
     * @returns Priority weight or -1.
     */
    private matchChildOfElementWeight;
    /**
     * Returns the selector string.
     *
     * @returns Selector string.
     */
    private getSelectorString;
    /**
     * Returns the root element.
     *
     * @param scope Scope.
     * @returns Root element.
     */
    private getRootElement;
}
//# sourceMappingURL=SelectorItem.d.ts.map