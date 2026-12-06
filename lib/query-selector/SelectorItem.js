import * as PropertySymbol from '../PropertySymbol.js';
import SelectorCombinatorEnum from './SelectorCombinatorEnum.js';
import NodeTypeEnum from '../nodes/node/NodeTypeEnum.js';
import NamespaceURI from '../config/NamespaceURI.js';
const SIBLING_INDEX_CACHE = new WeakMap();
/**
 * O(1) amortized indexOf for large sibling arrays (e.g. 250+ table rows under :nth-child).
 * @param parentChildren
 * @param element
 */
function getSiblingIndex(parentChildren, element) {
    const len = parentChildren.length;
    if (len < 32) {
        return parentChildren.indexOf(element);
    }
    let cached = SIBLING_INDEX_CACHE.get(parentChildren);
    if (!cached ||
        cached.len !== len ||
        cached.first !== parentChildren[0] ||
        cached.last !== parentChildren[len - 1]) {
        const map = new Map();
        for (let i = 0; i < len; i++) {
            map.set(parentChildren[i], i);
        }
        cached = { len, first: parentChildren[0], last: parentChildren[len - 1], map };
        SIBLING_INDEX_CACHE.set(parentChildren, cached);
    }
    const idx = cached.map.get(element);
    if (idx !== undefined && parentChildren[idx] === element) {
        return idx;
    }
    // Array was mutated in-place without changing length/first/last; rebuild once
    const map = new Map();
    for (let i = 0; i < len; i++) {
        map.set(parentChildren[i], i);
    }
    cached.map = map;
    const rebuilt = map.get(element);
    return rebuilt !== undefined ? rebuilt : -1;
}
/**
 * ASCII whitespace check for class attribute token matching.
 * Matches /[\t\f\n\r ]/.
 *
 * @param c Char code.
 * @returns True if whitespace.
 */
function isClassWhitespace(c) {
    return c === 32 || c === 9 || c === 10 || c === 13 || c === 12;
}
/**
 * Zero-allocation check for whether a whitespace-delimited class string contains a token.
 *
 * @param classValue Class attribute value.
 * @param token Class name token.
 * @returns True if token is present.
 */
export function hasClassToken(classValue, token) {
    if (classValue === token) {
        return token.length > 0;
    }
    const tokenLen = token.length;
    const valLen = classValue.length;
    if (tokenLen === 0 || valLen <= tokenLen) {
        return false;
    }
    let idx = classValue.indexOf(token);
    while (idx !== -1) {
        const afterIdx = idx + tokenLen;
        if ((idx === 0 || isClassWhitespace(classValue.charCodeAt(idx - 1))) &&
            (afterIdx === valLen || isClassWhitespace(classValue.charCodeAt(afterIdx)))) {
            return true;
        }
        idx = classValue.indexOf(token, idx + 1);
    }
    return false;
}
/**
 * Selector item.
 */
export default class SelectorItem {
    tagName;
    id;
    classNames;
    attributes;
    pseudos;
    isPseudoElement;
    combinator;
    globalMatchFunction;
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
    constructor(options) {
        this.globalMatchFunction = options.globalMatchFunction;
        this.tagName = options?.tagName || null;
        this.id = options?.id || null;
        this.classNames = options?.classNames || null;
        this.attributes = options?.attributes || null;
        this.pseudos = options?.pseudos || null;
        this.isPseudoElement = options?.isPseudoElement || false;
        this.combinator = options?.combinator || SelectorCombinatorEnum.none;
    }
    /**
     * Matches a selector against an element.
     *
     * @param scope Scope.
     * @param element HTML element.
     * @param [ignoreErrors] Ignores errors.
     * @returns Result.
     */
    match(scope, element, ignoreErrors) {
        const priorityWeight = this.matchWeight(scope, element, ignoreErrors);
        return priorityWeight === -1 ? null : { priorityWeight };
    }
    /**
     * Zero-allocation selector match returning priority weight, or -1 if it does not match.
     *
     * @param scope Scope.
     * @param element HTML element or ShadowRoot.
     * @param [ignoreErrors] Ignores errors.
     * @returns Priority weight (>= 0) on match, or -1 on mismatch.
     */
    matchWeight(scope, element, ignoreErrors) {
        if (this.isPseudoElement) {
            return -1;
        }
        if (element[PropertySymbol.nodeType] === NodeTypeEnum.documentFragmentNode) {
            element = element[PropertySymbol.host];
            if (!element) {
                return -1;
            }
        }
        let priorityWeight = 0;
        // Tag name match
        const tagName = this.tagName;
        if (tagName !== null) {
            if (tagName !== '*') {
                const elTag = element[PropertySymbol.tagName];
                if (elTag !== tagName &&
                    (element[PropertySymbol.namespaceURI] === NamespaceURI.html ||
                        elTag.toUpperCase() !== tagName)) {
                    return -1;
                }
            }
            priorityWeight += 1;
        }
        // ID Match
        const id = this.id;
        if (id !== null) {
            const attrs = element[PropertySymbol.attributesMap];
            if (attrs === null) {
                return -1;
            }
            const idEntry = attrs[PropertySymbol.attrHasNamespaced]
                ? attrs.getNamedItem('id')
                : attrs[PropertySymbol.attrItems]?.get('id');
            const idVal = typeof idEntry === 'string' ? idEntry : idEntry ? idEntry[PropertySymbol.value] : null;
            if (idVal !== id) {
                return -1;
            }
            priorityWeight += 100;
        }
        // Class match (zero-allocation direct check on class attribute)
        const classNames = this.classNames;
        if (classNames !== null) {
            const attrs = element[PropertySymbol.attributesMap];
            if (attrs === null) {
                return -1;
            }
            const classEntry = attrs[PropertySymbol.attrHasNamespaced]
                ? attrs.getNamedItem('class')
                : attrs[PropertySymbol.attrItems]?.get('class');
            const classValue = typeof classEntry === 'string'
                ? classEntry
                : classEntry
                    ? classEntry[PropertySymbol.value]
                    : null;
            if (!classValue) {
                return -1;
            }
            const classLen = classNames.length;
            if (classLen === 1) {
                if (!hasClassToken(classValue, classNames[0])) {
                    return -1;
                }
                priorityWeight += 10;
            }
            else {
                for (let i = 0; i < classLen; i++) {
                    if (!hasClassToken(classValue, classNames[i])) {
                        return -1;
                    }
                    priorityWeight += 10;
                }
            }
        }
        // Attribute match
        const attributes = this.attributes;
        if (attributes !== null) {
            const attrs = element[PropertySymbol.attributesMap];
            if (attrs === null) {
                return -1;
            }
            const attrItems = attrs[PropertySymbol.attrItems];
            if (!attrItems || attrItems.size === 0) {
                return -1;
            }
            const isNamespaced = attrs[PropertySymbol.attrHasNamespaced];
            for (let i = 0, max = attributes.length; i < max; i++) {
                const attribute = attributes[i];
                let attrVal;
                if (isNamespaced) {
                    const found = attrs.getNamedItem(attribute.name);
                    if (!found) {
                        return -1;
                    }
                    attrVal = found[PropertySymbol.value];
                }
                else {
                    const entry = attrItems.get(attribute.name);
                    if (entry !== undefined) {
                        attrVal = typeof entry === 'string' ? entry : entry[PropertySymbol.value];
                    }
                    else {
                        attrVal = attrs[PropertySymbol.getAttributeValue](attribute.name);
                        if (attrVal === null) {
                            return -1;
                        }
                    }
                }
                priorityWeight += 10;
                if (attribute.value !== null) {
                    if (attrVal === null ||
                        (attribute.regExp ? !attribute.regExp.test(attrVal) : attribute.value !== attrVal)) {
                        return -1;
                    }
                }
            }
        }
        // Pseudo match
        if (this.pseudos !== null) {
            const pseudoWeight = this.matchPseudoWeight(scope, element, ignoreErrors);
            if (pseudoWeight === -1) {
                return -1;
            }
            priorityWeight += pseudoWeight;
        }
        return priorityWeight;
    }
    /**
     * Matches a pseudo selector, returning priorityWeight or -1.
     *
     * @param scope Scope.
     * @param element Element.
     * @param [ignoreErrors] Ignores errors.
     * @returns Priority weight or -1.
     */
    matchPseudoWeight(scope, element, ignoreErrors) {
        const pseudos = this.pseudos;
        if (!pseudos) {
            return 0;
        }
        const parent = element[PropertySymbol.parentNode];
        const parentChildren = parent ? parent[PropertySymbol.elementArray] : null;
        let priorityWeight = 0;
        for (let i = 0, max = pseudos.length; i < max; i++) {
            const pseudo = pseudos[i];
            // Validation
            switch (pseudo.name) {
                case 'not':
                case 'nth-child':
                case 'nth-of-type':
                case 'nth-last-child':
                case 'nth-last-of-type':
                case 'is':
                case 'where':
                case 'host-context':
                    if (!pseudo.arguments) {
                        if (ignoreErrors) {
                            return -1;
                        }
                        throw new element[PropertySymbol.window].DOMException(`Failed to execute 'matches' on '${element.constructor.name}': '${this.getSelectorString()}' is not a valid selector.`);
                    }
                    break;
            }
            // Check if parent exists
            if (!parent) {
                switch (pseudo.name) {
                    case 'first-child':
                    case 'last-child':
                    case 'only-child':
                    case 'first-of-type':
                    case 'last-of-type':
                    case 'only-of-type':
                    case 'nth-child':
                    case 'nth-of-type':
                    case 'nth-last-child':
                    case 'nth-last-of-type':
                        return -1;
                }
            }
            const itemWeight = this.matchPseudoItemWeight(scope, element, parentChildren, pseudo, ignoreErrors);
            if (itemWeight === -1) {
                return -1;
            }
            priorityWeight += itemWeight;
        }
        return priorityWeight;
    }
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
    matchPseudoItemWeight(scope, element, parentChildren, pseudo, ignoreErrors) {
        switch (pseudo.name) {
            case 'first-child':
                return parentChildren[0] === element ? 10 : -1;
            case 'last-child':
                return parentChildren.length > 0 && parentChildren[parentChildren.length - 1] === element
                    ? 10
                    : -1;
            case 'only-child':
                return parentChildren.length === 1 && parentChildren[0] === element ? 10 : -1;
            case 'first-of-type': {
                const tag = element[PropertySymbol.tagName];
                for (let i = 0, max = parentChildren.length; i < max; i++) {
                    const child = parentChildren[i];
                    if (child[PropertySymbol.tagName] === tag) {
                        return child === element ? 10 : -1;
                    }
                }
                return -1;
            }
            case 'last-of-type': {
                const tag = element[PropertySymbol.tagName];
                for (let i = parentChildren.length - 1; i >= 0; i--) {
                    const child = parentChildren[i];
                    if (child[PropertySymbol.tagName] === tag) {
                        return child === element ? 10 : -1;
                    }
                }
                return -1;
            }
            case 'only-of-type': {
                const tag = element[PropertySymbol.tagName];
                let isFound = false;
                for (let i = 0, max = parentChildren.length; i < max; i++) {
                    const child = parentChildren[i];
                    if (child[PropertySymbol.tagName] === tag) {
                        if (isFound || child !== element) {
                            return -1;
                        }
                        isFound = true;
                    }
                }
                return isFound ? 10 : -1;
            }
            case 'checked':
                return element[PropertySymbol.tagName] === 'INPUT' && element.checked
                    ? 10
                    : -1;
            case 'disabled':
                return 'disabled' in element && element.hasAttribute('disabled') ? 10 : -1;
            case 'empty':
                return !element[PropertySymbol.elementArray].length ? 10 : -1;
            case 'root': {
                const root = this.getRootElement(scope);
                return root && element === root ? 10 : -1;
            }
            case 'host':
                if (pseudo.arguments) {
                    return element[PropertySymbol.shadowRoot] &&
                        this.globalMatchFunction(element, pseudo.arguments, { ignoreErrors: ignoreErrors })
                        ? 10
                        : -1;
                }
                return element[PropertySymbol.shadowRoot] ? 10 : -1;
            case 'host-context':
                return element[PropertySymbol.shadowRoot] &&
                    this.globalMatchFunction(element, pseudo.arguments, { ignoreErrors: ignoreErrors })
                    ? 10
                    : -1;
            case 'not': {
                const items = pseudo.selectorItems;
                for (let i = 0, max = items.length; i < max; i++) {
                    if (items[i].matchWeight(scope, element) !== -1) {
                        return -1;
                    }
                }
                return 10;
            }
            case 'nth-child': {
                const filter = pseudo.selectorItems?.[0];
                if (!filter) {
                    const idx = getSiblingIndex(parentChildren, element);
                    return idx !== -1 && pseudo.nthFunction(idx + 1) ? 10 : -1;
                }
                if (filter.matchWeight(scope, element) === -1) {
                    return -1;
                }
                let nthChildIndex = -1;
                for (let i = 0, max = parentChildren.length; i < max; i++) {
                    if (filter.matchWeight(scope, parentChildren[i]) !== -1) {
                        nthChildIndex++;
                    }
                    if (parentChildren[i] === element) {
                        return nthChildIndex !== -1 && pseudo.nthFunction(nthChildIndex + 1) ? 10 : -1;
                    }
                }
                return -1;
            }
            case 'nth-of-type': {
                const tag = element[PropertySymbol.tagName];
                let nthOfTypeIndex = -1;
                for (let i = 0, max = parentChildren.length; i < max; i++) {
                    if (parentChildren[i][PropertySymbol.tagName] === tag) {
                        nthOfTypeIndex++;
                    }
                    if (parentChildren[i] === element) {
                        return nthOfTypeIndex !== -1 && pseudo.nthFunction(nthOfTypeIndex + 1) ? 10 : -1;
                    }
                }
                return -1;
            }
            case 'nth-last-child': {
                const filter = pseudo.selectorItems?.[0];
                if (!filter) {
                    const idx = getSiblingIndex(parentChildren, element);
                    return idx !== -1 && pseudo.nthFunction(parentChildren.length - idx) ? 10 : -1;
                }
                if (filter.matchWeight(scope, element) === -1) {
                    return -1;
                }
                let nthLastChildIndex = -1;
                for (let i = parentChildren.length - 1; i >= 0; i--) {
                    if (filter.matchWeight(scope, parentChildren[i]) !== -1) {
                        nthLastChildIndex++;
                    }
                    if (parentChildren[i] === element) {
                        return nthLastChildIndex !== -1 && pseudo.nthFunction(nthLastChildIndex + 1) ? 10 : -1;
                    }
                }
                return -1;
            }
            case 'nth-last-of-type': {
                const tag = element[PropertySymbol.tagName];
                let nthLastOfTypeIndex = -1;
                for (let i = parentChildren.length - 1; i >= 0; i--) {
                    if (parentChildren[i][PropertySymbol.tagName] === tag) {
                        nthLastOfTypeIndex++;
                    }
                    if (parentChildren[i] === element) {
                        return nthLastOfTypeIndex !== -1 && pseudo.nthFunction(nthLastOfTypeIndex + 1)
                            ? 10
                            : -1;
                    }
                }
                return -1;
            }
            case 'target': {
                const hash = element[PropertySymbol.ownerDocument].location.hash;
                if (!hash) {
                    return -1;
                }
                return element[PropertySymbol.isConnected] && element.id === hash.slice(1) ? 10 : -1;
            }
            case 'is': {
                let priorityWeightForIs = 0;
                if (!pseudo.selectorItems) {
                    return -1;
                }
                for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
                    const w = pseudo.selectorItems[i].matchWeight(scope, element);
                    if (w !== -1 && priorityWeightForIs < w) {
                        priorityWeightForIs = w;
                    }
                }
                return priorityWeightForIs ? priorityWeightForIs : -1;
            }
            case 'where': {
                if (!pseudo.selectorItems) {
                    return -1;
                }
                for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
                    if (pseudo.selectorItems[i].matchWeight(scope, element) !== -1) {
                        return 0;
                    }
                }
                return -1;
            }
            case 'has': {
                let priorityWeightForHas = 0;
                if (pseudo.arguments && pseudo.selectorItems) {
                    if (pseudo.arguments[0] === '+') {
                        const nextSibling = element.nextElementSibling;
                        if (!nextSibling) {
                            return -1;
                        }
                        for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
                            const w = pseudo.selectorItems[i].matchWeight(scope, nextSibling);
                            if (w !== -1 && priorityWeightForHas < w) {
                                priorityWeightForHas = w;
                            }
                        }
                    }
                    else if (pseudo.arguments[0] === '>') {
                        const children = element[PropertySymbol.elementArray];
                        for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
                            const selectorItem = pseudo.selectorItems[i];
                            for (let j = 0, cMax = children.length; j < cMax; j++) {
                                const w = selectorItem.matchWeight(scope, children[j]);
                                if (w !== -1 && priorityWeightForHas < w) {
                                    priorityWeightForHas = w;
                                    break;
                                }
                            }
                        }
                    }
                    else {
                        for (let i = 0, max = pseudo.selectorItems.length; i < max; i++) {
                            const w = this.matchChildOfElementWeight(scope, pseudo.selectorItems[i], element, ignoreErrors);
                            if (w !== -1 && priorityWeightForHas < w) {
                                priorityWeightForHas = w;
                            }
                        }
                    }
                }
                return priorityWeightForHas ? priorityWeightForHas : -1;
            }
            case 'focus':
            case 'focus-visible':
                return element[PropertySymbol.ownerDocument].activeElement === element ? 10 : -1;
            case 'scope':
                return scope && scope === element ? 10 : -1;
            default:
                return -1;
        }
    }
    /**
     * Matches a selector item against children of an element.
     *
     * @param scope Scope.
     * @param selectorItem Selector item.
     * @param element Element.
     * @param [ignoreErrors] Ignores errors.
     * @returns Priority weight or -1.
     */
    matchChildOfElementWeight(scope, selectorItem, element, ignoreErrors) {
        const children = element[PropertySymbol.elementArray];
        for (let i = 0, max = children.length; i < max; i++) {
            const child = children[i];
            const w = selectorItem.matchWeight(scope, child, ignoreErrors);
            if (w !== -1) {
                return w;
            }
            if (child[PropertySymbol.elementArray].length > 0) {
                const childW = this.matchChildOfElementWeight(scope, selectorItem, child, ignoreErrors);
                if (childW !== -1) {
                    return childW;
                }
            }
        }
        return -1;
    }
    /**
     * Returns the selector string.
     *
     * @returns Selector string.
     */
    getSelectorString() {
        return `${this.tagName ? this.tagName.toLowerCase() : ''}${this.id ? `#${this.id}` : ''}${this.classNames ? `.${this.classNames.join('.')}` : ''}${this.attributes
            ? this.attributes
                .map((attribute) => `[${attribute.name}${attribute.value ? `${attribute.operator || ''}="${attribute.value}"` : ''}]`)
                .join('')
            : ''}${this.pseudos
            ? this.pseudos
                .map((pseudo) => `:${pseudo.name}${pseudo.arguments ? `(${pseudo.arguments})` : ''}`)
                .join('')
            : ''}`;
    }
    /**
     * Returns the root element.
     *
     * @param scope Scope.
     * @returns Root element.
     */
    getRootElement(scope) {
        return (scope?.[PropertySymbol.ownerDocument]?.documentElement ||
            scope?.[PropertySymbol.window].document?.documentElement ||
            null);
    }
}
//# sourceMappingURL=SelectorItem.js.map