import * as PropertySymbol from '../../../PropertySymbol.js';
import CSSPropertyManager from '../property-manager/CSSPropertyManager.js';
import NodeTypeEnum from '../../../nodes/node/NodeTypeEnum.js';
import CSSRuleTypeEnum from '../../CSSRuleTypeEnum.js';
import CSSComputedStyleElementDefault from './config/CSSComputedStyleElementDefault.js';
import CSSComputedStyleInheritedProperties from './config/CSSComputedStyleInheritedProperties.js';
import CSSComputedStyleMeasurementProperties from './config/CSSComputedStyleMeasurementProperties.js';
import CSSTextParser from '../utilities/CSSTextParser.js';
import QuerySelector from '../../../query-selector/QuerySelector.js';
import CSSMeasurementConverter from '../utilities/CSSMeasurementConverter.js';
import MediaQueryList from '../../../match-media/MediaQueryList.js';
import WindowBrowserContext from '../../../window/WindowBrowserContext.js';
import CSSScopeRule from '../../rules/CSSScopeRule.js';
import CSSVariableFormatter from '../property-manager/utilities/CSSVariableFormatter.js';
import NamespaceURI from '../../../config/NamespaceURI.js';
import StringUtility from '../../../utilities/StringUtility.js';
const CSS_MEASUREMENT_REGEXP = /[0-9.]+(px|rem|em|vw|vh|%|vmin|vmax|cm|mm|in|pt|pc|Q)/g;
const EMPTY_SHEETS = [];
const SINGLE_SHEET_HOLDER = [null];
const DEFAULT_CSS_PARSED_CACHE = new Map();
function buildParsedDeclarations(cssText) {
    const res = CSSTextParser.parse(cssText);
    const rules = res.rules;
    const variables = res.variables;
    let hasVariables = false;
    for (const _ in variables) {
        hasVariables = true;
        break;
    }
    // Pre-resolve static declarations when there are no CSS variables, no 'inherit',
    // no 'font-size', and no convertible measurement units.
    let canPreResolve = !hasVariables;
    if (canPreResolve) {
        for (let i = 0, max = rules.length; i < max; i++) {
            const r = rules[i];
            const val = r.value.trim();
            if (!val ||
                val === 'inherit' ||
                val.indexOf('var(') !== -1 ||
                r.name === 'font-size' ||
                r.name === 'font' ||
                (CSSComputedStyleMeasurementProperties[r.name] && mayNeedMeasurementConversion(val))) {
                canPreResolve = false;
                break;
            }
        }
    }
    let resolvedEntries = null;
    if (canPreResolve) {
        const pm = new CSSPropertyManager();
        const inheritedKeys = {};
        let anyNeedsMeasurement = false;
        for (let i = 0, max = rules.length; i < max; i++) {
            const r = rules[i];
            const val = r.value.trim();
            if (!pm.get(r.name)?.important || r.important) {
                const affected = pm.set(r.name, val, r.important);
                const isInh = !!CSSComputedStyleInheritedProperties[r.name];
                for (let k = 0, kMax = affected.length; k < kMax; k++) {
                    const key = affected[k];
                    const prop = pm.properties[key];
                    if (prop &&
                        (key === 'font-size' ||
                            (CSSComputedStyleMeasurementProperties[key] &&
                                mayNeedMeasurementConversion(prop.value)))) {
                        anyNeedsMeasurement = true;
                        break;
                    }
                    if (isInh) {
                        inheritedKeys[key] = true;
                    }
                }
                if (anyNeedsMeasurement) {
                    break;
                }
            }
        }
        if (!anyNeedsMeasurement) {
            const entries = [];
            const props = pm.properties;
            for (const key in props) {
                entries.push({
                    key,
                    prop: props[key],
                    inherited: !!inheritedKeys[key] || !!CSSComputedStyleInheritedProperties[key]
                });
            }
            resolvedEntries = entries;
        }
    }
    return { cssText, rules, variables, hasVariables, resolvedEntries };
}
/**
 * Gets or parses a static CSS text string from the default element CSS cache.
 *
 * @param cssText CSS text.
 * @returns Parsed declarations.
 */
function getParsedDefaultCSS(cssText) {
    let parsed = DEFAULT_CSS_PARSED_CACHE.get(cssText);
    if (!parsed) {
        parsed = buildParsedDeclarations(cssText);
        DEFAULT_CSS_PARSED_CACHE.set(cssText, parsed);
    }
    return parsed;
}
/**
 * Gets or parses declarations for a CSSStyleRule, caching by cssText identity.
 *
 * @param rule CSSStyleRule.
 * @returns Parsed declarations.
 */
function getParsedRuleDeclarations(rule) {
    const cssText = rule[PropertySymbol.cssText];
    const cached = rule[PropertySymbol.parsedDeclarations];
    if (cached && cached.cssText === cssText) {
        return cached;
    }
    const parsed = buildParsedDeclarations(cssText);
    rule[PropertySymbol.parsedDeclarations] = parsed;
    return parsed;
}
/**
 * Fast check for whether a CSS value might contain a non-px convertible measurement unit.
 *
 * @param value CSS property value.
 * @returns True if value may contain rem/em/vw/vh/%/cm/mm/in/pt/pc/Q/vmin/vmax.
 */
function mayNeedMeasurementConversion(value) {
    const len = value.length;
    let hasDigit = false;
    for (let i = 0; i < len; i++) {
        const c = value.charCodeAt(i);
        if (c >= 48 && c <= 57) {
            hasDigit = true;
        }
        else if (hasDigit) {
            // Check if followed by a non-px unit start: %, r(em), e(m), v(w/h/min/max), c(m), m(m), i(n), p(t/c), Q
            if (c === 37 ||
                c === 114 ||
                c === 101 ||
                c === 118 ||
                c === 99 ||
                c === 109 ||
                c === 105 ||
                c === 81) {
                return true;
            }
            if (c === 112 && i + 1 < len && value.charCodeAt(i + 1) !== 120) {
                // 'p' not followed by 'x' (e.g. pt, pc)
                return true;
            }
            if (c !== 46) {
                // Reset hasDigit after non-dot non-digit
                hasDigit = false;
            }
        }
    }
    return false;
}
/**
 * Checks if charCode is ASCII whitespace for class attribute tokenization.
 *
 * @param c Char code.
 * @returns True if whitespace.
 */
function isWhitespace(c) {
    return c === 32 || c === 9 || c === 10 || c === 13 || c === 12;
}
/**
 * CSS Style Declaration utility
 */
export default class CSSComputedStyle {
    static sharedInstance = new CSSComputedStyle(null);
    element;
    /**
     * Constructor.
     *
     * @param element Element.
     * @param [computed] Computed.
     */
    constructor(element) {
        this.element = element;
    }
    /**
     * Static fast path that avoids allocating a CSSComputedStyle instance per call.
     *
     * @param element Element.
     * @returns Property manager.
     */
    static getComputedStyle(element) {
        const inst = this.sharedInstance;
        const prevElement = inst.element;
        inst.element = element;
        try {
            return inst.getComputedStyle();
        }
        finally {
            inst.element = prevElement;
        }
    }
    /**
     * Returns style sheets.
     *
     * @returns Style sheets.
     */
    getComputedStyle() {
        if (!this.element[PropertySymbol.isConnected]) {
            return new CSSPropertyManager();
        }
        const cacheResult = this.getCachedPropertyManager(this.element);
        if (cacheResult) {
            return cacheResult;
        }
        const window = this.element[PropertySymbol.window];
        const settings = window[PropertySymbol.browserSettings] || new WindowBrowserContext(window).getSettings();
        const ownerDocument = this.element[PropertySymbol.ownerDocument];
        // Fast path for light-DOM elements with no ShadowRoot ancestors:
        // avoids allocating ShadowRoot arrays, avoids O(N^2) unshift(), and avoids wrapper objects for cached ancestors.
        if ((this.element[PropertySymbol.rootNode] || ownerDocument) === ownerDocument) {
            let hasShadowAncestor = false;
            const uncachedReversed = [];
            const cachedAncestors = [];
            let deepestCachedPm = null;
            let deepestCachedEntry = null;
            let deepestCachedEl = null;
            let htmlFontSize = 16;
            let cur = this.element;
            while (cur && cur !== ownerDocument) {
                if (cur[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
                    const curEl = cur;
                    if (curEl[PropertySymbol.shadowRoot]) {
                        hasShadowAncestor = true;
                        break;
                    }
                    const entry = curEl[PropertySymbol.computedStyleCache];
                    const pm = entry?.result || null;
                    if (pm !== null && deepestCachedPm === null) {
                        deepestCachedPm = pm;
                        deepestCachedEntry = entry;
                        deepestCachedEl = curEl;
                    }
                    if (deepestCachedPm !== null) {
                        cachedAncestors.push(curEl);
                        if (curEl[PropertySymbol.tagName] === 'HTML') {
                            const fs = pm?.properties['font-size'];
                            if (fs) {
                                htmlFontSize = fs.value;
                            }
                        }
                    }
                    else {
                        uncachedReversed.push({
                            element: curEl,
                            matchedRules: [],
                            propertyManager: null
                        });
                    }
                }
                cur = cur[PropertySymbol.parentNode];
            }
            if (!hasShadowAncestor && cur === ownerDocument) {
                const uncachedLen = uncachedReversed.length;
                // Reverse into top-down order
                const uncached = new Array(uncachedLen);
                for (let i = 0; i < uncachedLen; i++) {
                    uncached[i] = uncachedReversed[uncachedLen - 1 - i];
                }
                const styleSheets = this.getStyleSheets(ownerDocument);
                if (styleSheets.length > 0 && uncachedLen > 0) {
                    let orderOffset = 0;
                    let allDocElements = undefined;
                    for (let s = 0, sMax = styleSheets.length; s < sMax; s++) {
                        const sheet = styleSheets[s];
                        const idx = this.getOrBuildRuleIndex(sheet);
                        if (idx.conditionalRules.length > 0 && !allDocElements) {
                            allDocElements = [];
                            for (let a = cachedAncestors.length - 1; a >= 0; a--) {
                                allDocElements.push({
                                    element: cachedAncestors[a],
                                    matchedRules: [],
                                    propertyManager: null
                                });
                            }
                            for (let u = 0; u < uncachedLen; u++) {
                                allDocElements.push(uncached[u]);
                            }
                        }
                        orderOffset = this.matchStyleSheet(sheet, uncached, allDocElements, orderOffset);
                    }
                }
                let dstInherited = null;
                let inheritedShared = false;
                let cssVariables = null;
                let varsShared = false;
                let hasVariables = false;
                let rootFontSize = htmlFontSize;
                let parentFontSize = 16;
                const renderMeasurements = !settings?.disableComputedStyleRendering;
                let propertyManager;
                if (deepestCachedPm !== null) {
                    const srcProps = deepestCachedPm.properties;
                    const cachedVars = deepestCachedEntry.cssVariables;
                    const hasCachedVars = cachedVars !== undefined;
                    if (cachedVars) {
                        cssVariables = cachedVars;
                        varsShared = true;
                        hasVariables = true;
                    }
                    if (deepestCachedEntry.inherited !== undefined) {
                        dstInherited = deepestCachedEntry.inherited;
                        inheritedShared = true;
                    }
                    else {
                        for (const name in srcProps) {
                            const prop = srcProps[name];
                            if (!hasCachedVars && name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45) {
                                if (cssVariables === null) {
                                    cssVariables = {};
                                }
                                cssVariables[name] = prop.value;
                                hasVariables = true;
                            }
                            if (CSSComputedStyleInheritedProperties[name]) {
                                if (dstInherited === null) {
                                    dstInherited = {};
                                }
                                dstInherited[name] = prop;
                            }
                        }
                        deepestCachedEntry.inherited = dstInherited;
                        if (!hasCachedVars) {
                            deepestCachedEntry.cssVariables = cssVariables;
                        }
                        inheritedShared = true;
                        varsShared = true;
                    }
                    const fs = srcProps['font-size'];
                    if (fs) {
                        if (deepestCachedEl[PropertySymbol.tagName] === 'HTML') {
                            rootFontSize = fs.value;
                        }
                        else {
                            parentFontSize = fs.value;
                        }
                    }
                    propertyManager = new CSSPropertyManager();
                    if (dstInherited !== null) {
                        Object.assign(propertyManager.properties, dstInherited);
                    }
                }
                else {
                    propertyManager = new CSSPropertyManager();
                }
                const cachedAncLen = cachedAncestors.length;
                for (let i = 0; i < uncachedLen; i++) {
                    const item = uncached[i];
                    const el = item.element;
                    const isLast = i === uncachedLen - 1;
                    const matchedRules = item.matchedRules;
                    if (matchedRules.length > 1) {
                        matchedRules.sort((a, b) => a.priorityWeight - b.priorityWeight || a.order - b.order);
                    }
                    const parsedChunks = [];
                    const defaultCSS = CSSComputedStyleElementDefault[el[PropertySymbol.tagName]];
                    if (defaultCSS) {
                        if (typeof defaultCSS === 'string') {
                            parsedChunks.push(getParsedDefaultCSS(defaultCSS));
                        }
                        else {
                            let defaultText = '';
                            for (const key in defaultCSS) {
                                if (key === 'default' || !!el[key]) {
                                    defaultText += defaultCSS[key];
                                }
                            }
                            if (defaultText) {
                                parsedChunks.push(getParsedDefaultCSS(defaultText));
                            }
                        }
                    }
                    for (let r = 0, rMax = matchedRules.length; r < rMax; r++) {
                        const m = matchedRules[r];
                        if (m.rule) {
                            parsedChunks.push(getParsedRuleDeclarations(m.rule));
                        }
                        else if (m.cssText) {
                            parsedChunks.push(buildParsedDeclarations(m.cssText));
                        }
                    }
                    const attrs = el[PropertySymbol.attributesMap];
                    const styleEntry = attrs === null
                        ? null
                        : attrs[PropertySymbol.attrHasNamespaced]
                            ? attrs.getNamedItem('style')
                            : attrs[PropertySymbol.attrItems]?.get('style');
                    const elementStyleAttribute = typeof styleEntry === 'string'
                        ? styleEntry
                        : styleEntry
                            ? styleEntry[PropertySymbol.value]
                            : null;
                    if (elementStyleAttribute) {
                        parsedChunks.push(buildParsedDeclarations(elementStyleAttribute));
                    }
                    for (let c = 0, cMax = parsedChunks.length; c < cMax; c++) {
                        if (parsedChunks[c].hasVariables) {
                            if (cssVariables === null) {
                                cssVariables = {};
                                varsShared = false;
                            }
                            else if (varsShared) {
                                cssVariables = Object.assign({}, cssVariables);
                                varsShared = false;
                            }
                            const vars = parsedChunks[c].variables;
                            for (const varName in vars) {
                                cssVariables[varName] = vars[varName];
                                hasVariables = true;
                            }
                        }
                    }
                    const dstProps = propertyManager.properties;
                    for (let c = 0, cMax = parsedChunks.length; c < cMax; c++) {
                        const chunk = parsedChunks[c];
                        const resolved = chunk.resolvedEntries;
                        if (resolved !== null) {
                            for (let k = 0, kMax = resolved.length; k < kMax; k++) {
                                const entry = resolved[k];
                                const existing = dstProps[entry.key];
                                if (!existing || !existing.important || entry.prop.important) {
                                    dstProps[entry.key] = entry.prop;
                                    if (!isLast && entry.inherited) {
                                        if (dstInherited === null) {
                                            dstInherited = {};
                                            inheritedShared = false;
                                        }
                                        else if (inheritedShared) {
                                            dstInherited = Object.assign({}, dstInherited);
                                            inheritedShared = false;
                                        }
                                        dstInherited[entry.key] = entry.prop;
                                    }
                                }
                            }
                            continue;
                        }
                        const rules = chunk.rules;
                        for (let r = 0, rMax = rules.length; r < rMax; r++) {
                            const rule = rules[r];
                            const name = rule.name;
                            const rawVal = rule.value.trim();
                            const important = rule.important;
                            const parsedValue = hasVariables || rawVal.indexOf('var(') !== -1
                                ? rawVal.indexOf('var(') !== -1
                                    ? CSSVariableFormatter.resolveVariables(rawVal, cssVariables || {})
                                    : rawVal
                                : rawVal;
                            if (parsedValue &&
                                parsedValue !== 'inherit' &&
                                (!propertyManager.get(name)?.important || important)) {
                                const affectedKeys = propertyManager.set(name, parsedValue, important);
                                if (renderMeasurements && affectedKeys.length > 0) {
                                    for (let k = 0, kMax = affectedKeys.length; k < kMax; k++) {
                                        const key = affectedKeys[k];
                                        if (key === 'font-size') {
                                            const fontSize = dstProps['font-size'];
                                            if (fontSize) {
                                                let fsVal = fontSize.value;
                                                if (mayNeedMeasurementConversion(fsVal)) {
                                                    fsVal = this.parseMeasurementsInValue({
                                                        value: fsVal,
                                                        rootFontSize,
                                                        parentFontSize,
                                                        parentSize: parentFontSize
                                                    });
                                                    dstProps['font-size'] = { value: fsVal, important: fontSize.important };
                                                }
                                                if (el[PropertySymbol.tagName] === 'HTML') {
                                                    rootFontSize = fsVal;
                                                }
                                                else {
                                                    parentFontSize = fsVal;
                                                }
                                            }
                                        }
                                        else if (CSSComputedStyleMeasurementProperties[key]) {
                                            const property = dstProps[key];
                                            if (property && mayNeedMeasurementConversion(property.value)) {
                                                dstProps[key] = {
                                                    value: this.parseMeasurementsInValue({
                                                        value: property.value,
                                                        rootFontSize,
                                                        parentFontSize,
                                                        parentSize: null
                                                    }),
                                                    important: property.important
                                                };
                                            }
                                        }
                                    }
                                }
                                if (!isLast && CSSComputedStyleInheritedProperties[name]) {
                                    for (let k = 0, kMax = affectedKeys.length; k < kMax; k++) {
                                        const key = affectedKeys[k];
                                        const prop = dstProps[key];
                                        if (prop) {
                                            if (dstInherited === null) {
                                                dstInherited = {};
                                                inheritedShared = false;
                                            }
                                            else if (inheritedShared) {
                                                dstInherited = Object.assign({}, dstInherited);
                                                inheritedShared = false;
                                            }
                                            dstInherited[key] = prop;
                                        }
                                    }
                                }
                            }
                        }
                    }
                    const cachedResult = {
                        result: propertyManager,
                        inherited: isLast ? undefined : dstInherited,
                        cssVariables
                    };
                    inheritedShared = true;
                    varsShared = true;
                    el[PropertySymbol.computedStyleCache] = cachedResult;
                    ownerDocument[PropertySymbol.affectsComputedStyleCache].push(cachedResult);
                    for (let a = 0; a < cachedAncLen; a++) {
                        cachedAncestors[a][PropertySymbol.affectsCache].push(cachedResult);
                    }
                    for (let a = 0; a < i; a++) {
                        uncached[a].element[PropertySymbol.affectsCache].push(cachedResult);
                    }
                    if (isLast) {
                        return propertyManager;
                    }
                    propertyManager = new CSSPropertyManager();
                    if (dstInherited !== null) {
                        Object.assign(propertyManager.properties, dstInherited);
                    }
                }
                return propertyManager;
            }
        }
        const documentElements = [];
        const allDocumentElements = [];
        const parentElements = [];
        let styleAndElement = {
            element: this.element,
            matchedRules: [],
            propertyManager: null
        };
        const processedCustomElements = [];
        let shadowRootElements = [];
        let allShadowRootElements = [];
        // Walks through all parent elements and stores them in an array with element and matching rules.
        while (styleAndElement.element) {
            if (styleAndElement.element[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
                const rootNode = styleAndElement.element[PropertySymbol.rootNode] || ownerDocument;
                if (rootNode[PropertySymbol.nodeType] === NodeTypeEnum.documentNode) {
                    if (!styleAndElement.propertyManager) {
                        documentElements.unshift(styleAndElement);
                    }
                    allDocumentElements.unshift(styleAndElement);
                }
                else {
                    if (!styleAndElement.propertyManager) {
                        shadowRootElements.unshift(styleAndElement);
                    }
                    allShadowRootElements.unshift(styleAndElement);
                }
                parentElements.unshift(styleAndElement);
            }
            if (styleAndElement.element === ownerDocument) {
                if (documentElements.length > 0) {
                    const styleSheets = this.getStyleSheets(ownerDocument);
                    let orderOffset = 0;
                    for (let s = 0, sMax = styleSheets.length; s < sMax; s++) {
                        const styleSheet = styleSheets[s];
                        orderOffset = this.matchStyleSheet(styleSheet, documentElements, allDocumentElements, orderOffset);
                    }
                }
                styleAndElement = { element: null, matchedRules: [], propertyManager: null };
            }
            else if (styleAndElement.element[PropertySymbol.nodeType] === NodeTypeEnum.documentFragmentNode &&
                styleAndElement.element[PropertySymbol.host]) {
                const shadowRoot = styleAndElement.element;
                const host = shadowRoot[PropertySymbol.host];
                styleAndElement = {
                    element: host,
                    matchedRules: [],
                    propertyManager: this.getCachedPropertyManager(host)
                };
                processedCustomElements.push(styleAndElement);
                shadowRootElements.unshift(styleAndElement);
                allShadowRootElements.unshift(styleAndElement);
                const styleSheets = this.getStyleSheets(shadowRoot);
                let orderOffset = 0;
                for (let s = 0, sMax = styleSheets.length; s < sMax; s++) {
                    orderOffset = this.matchStyleSheet(styleSheets[s], shadowRootElements, allShadowRootElements, orderOffset);
                }
                shadowRootElements = [];
                allShadowRootElements = [];
            }
            else {
                // We need to process any ":host" or ":host-context" selectors within the shadow DOM.
                // We can skip this if the element has already been processed as a custom element before
                if (styleAndElement.element[PropertySymbol.nodeType] === NodeTypeEnum.elementNode &&
                    styleAndElement.element[PropertySymbol.shadowRoot] &&
                    !processedCustomElements.includes(styleAndElement)) {
                    const shadowRoot = styleAndElement.element[PropertySymbol.shadowRoot];
                    if (!styleAndElement.propertyManager) {
                        const styleSheets = this.getStyleSheets(shadowRoot);
                        let orderOffset = 0;
                        for (let s = 0, sMax = styleSheets.length; s < sMax; s++) {
                            orderOffset = this.matchStyleSheet(styleSheets[s], [styleAndElement], undefined, orderOffset);
                        }
                    }
                }
                const nextParent = styleAndElement.element[PropertySymbol.parentNode];
                styleAndElement = {
                    element: nextParent,
                    matchedRules: [],
                    propertyManager: this.getCachedPropertyManager(nextParent)
                };
            }
        }
        // Concatenates all parent element CSS.
        // Fast-forward past consecutive cached ancestors so we only copy once from the deepest cached ancestor!
        const dstInherited = {};
        const cssVariables = {};
        let hasVariables = false;
        let rootFontSize = 16;
        let parentFontSize = 16;
        const renderMeasurements = !settings?.disableComputedStyleRendering;
        let startIndex = 0;
        const totalParents = parentElements.length;
        while (startIndex < totalParents && parentElements[startIndex].propertyManager !== null) {
            const pe = parentElements[startIndex];
            if (pe.element[PropertySymbol.tagName] === 'HTML') {
                const fs = pe.propertyManager.properties['font-size'];
                if (fs) {
                    rootFontSize = fs.value;
                }
            }
            startIndex++;
        }
        let propertyManager;
        if (startIndex > 0) {
            const deepestCached = parentElements[startIndex - 1];
            if (deepestCached.element === this.element) {
                return deepestCached.propertyManager;
            }
            const cachedVars = deepestCached.element[PropertySymbol.computedStyleCache]
                ?.cssVariables;
            if (cachedVars) {
                Object.assign(cssVariables, cachedVars);
                hasVariables = true;
            }
            const srcProps = deepestCached.propertyManager.properties;
            for (const name in srcProps) {
                const prop = srcProps[name];
                if (cachedVars === undefined && name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45) {
                    cssVariables[name] = prop.value;
                    hasVariables = true;
                }
                if (CSSComputedStyleInheritedProperties[name]) {
                    dstInherited[name] = prop;
                }
            }
            const fs = srcProps['font-size'];
            if (fs) {
                if (deepestCached.element[PropertySymbol.tagName] === 'HTML') {
                    rootFontSize = fs.value;
                }
                else {
                    parentFontSize = fs.value;
                }
            }
            propertyManager = new CSSPropertyManager();
            propertyManager.properties = Object.assign({}, dstInherited);
        }
        else {
            propertyManager = new CSSPropertyManager();
        }
        for (let i = startIndex; i < totalParents; i++) {
            const parentElement = parentElements[i];
            if (parentElement.propertyManager) {
                if (parentElement.element === this.element) {
                    return parentElement.propertyManager;
                }
                const cachedVars = parentElement.element[PropertySymbol.computedStyleCache]
                    ?.cssVariables;
                if (cachedVars) {
                    Object.assign(cssVariables, cachedVars);
                    hasVariables = true;
                }
                const srcProps = parentElement.propertyManager.properties;
                for (const name in srcProps) {
                    const prop = srcProps[name];
                    if (cachedVars === undefined && name.charCodeAt(0) === 45 && name.charCodeAt(1) === 45) {
                        cssVariables[name] = prop.value;
                        hasVariables = true;
                    }
                    if (CSSComputedStyleInheritedProperties[name]) {
                        dstInherited[name] = prop;
                    }
                }
                if (srcProps['font-size']) {
                    if (parentElement.element[PropertySymbol.tagName] === 'HTML') {
                        rootFontSize = srcProps['font-size'].value;
                    }
                    else {
                        parentFontSize = srcProps['font-size'].value;
                    }
                }
                propertyManager = new CSSPropertyManager();
                propertyManager.properties = Object.assign({}, dstInherited);
            }
            else {
                const el = parentElement.element;
                const isLast = i === totalParents - 1;
                const matchedRules = parentElement.matchedRules;
                if (matchedRules.length > 1) {
                    matchedRules.sort((a, b) => a.priorityWeight - b.priorityWeight || a.order - b.order);
                }
                const parsedChunks = [];
                // 1. Default element CSS
                const defaultCSS = CSSComputedStyleElementDefault[el[PropertySymbol.tagName]];
                if (defaultCSS) {
                    if (typeof defaultCSS === 'string') {
                        parsedChunks.push(getParsedDefaultCSS(defaultCSS));
                    }
                    else {
                        let defaultText = '';
                        for (const key in defaultCSS) {
                            if (key === 'default' || !!el[key]) {
                                defaultText += defaultCSS[key];
                            }
                        }
                        if (defaultText) {
                            parsedChunks.push(getParsedDefaultCSS(defaultText));
                        }
                    }
                }
                // 2. Matched stylesheet rules (already pre-parsed & cached per CSSStyleRule)
                for (let r = 0, rMax = matchedRules.length; r < rMax; r++) {
                    const m = matchedRules[r];
                    if (m.rule) {
                        parsedChunks.push(getParsedRuleDeclarations(m.rule));
                    }
                    else if (m.cssText) {
                        parsedChunks.push(buildParsedDeclarations(m.cssText));
                    }
                }
                // 3. Inline style attribute
                const attrs = el[PropertySymbol.attributesMap];
                const styleEntry = attrs === null
                    ? null
                    : attrs[PropertySymbol.attrHasNamespaced]
                        ? attrs.getNamedItem('style')
                        : attrs[PropertySymbol.attrItems]?.get('style');
                const elementStyleAttribute = typeof styleEntry === 'string'
                    ? styleEntry
                    : styleEntry
                        ? styleEntry[PropertySymbol.value]
                        : null;
                if (elementStyleAttribute) {
                    parsedChunks.push(buildParsedDeclarations(elementStyleAttribute));
                }
                // Pass 1: Collect CSS variables across all chunks (matching original full-text variable scope)
                for (let c = 0, cMax = parsedChunks.length; c < cMax; c++) {
                    if (parsedChunks[c].hasVariables) {
                        const vars = parsedChunks[c].variables;
                        for (const varName in vars) {
                            cssVariables[varName] = vars[varName];
                            hasVariables = true;
                        }
                    }
                }
                // Pass 2: Apply CSS declarations
                const dstProps = propertyManager.properties;
                for (let c = 0, cMax = parsedChunks.length; c < cMax; c++) {
                    const chunk = parsedChunks[c];
                    const resolved = chunk.resolvedEntries;
                    if (resolved !== null) {
                        for (let k = 0, kMax = resolved.length; k < kMax; k++) {
                            const entry = resolved[k];
                            const existing = dstProps[entry.key];
                            if (!existing || !existing.important || entry.prop.important) {
                                dstProps[entry.key] = entry.prop;
                                if (!isLast && entry.inherited) {
                                    dstInherited[entry.key] = entry.prop;
                                }
                            }
                        }
                        continue;
                    }
                    const rules = chunk.rules;
                    for (let r = 0, rMax = rules.length; r < rMax; r++) {
                        const rule = rules[r];
                        const name = rule.name;
                        const rawVal = rule.value.trim();
                        const important = rule.important;
                        const parsedValue = hasVariables || rawVal.indexOf('var(') !== -1
                            ? rawVal.indexOf('var(') !== -1
                                ? CSSVariableFormatter.resolveVariables(rawVal, cssVariables)
                                : rawVal
                            : rawVal;
                        if (parsedValue &&
                            parsedValue !== 'inherit' &&
                            (!propertyManager.get(name)?.important || important)) {
                            const affectedKeys = propertyManager.set(name, parsedValue, important);
                            if (renderMeasurements && affectedKeys.length > 0) {
                                for (let k = 0, kMax = affectedKeys.length; k < kMax; k++) {
                                    const key = affectedKeys[k];
                                    if (key === 'font-size') {
                                        const fontSize = dstProps['font-size'];
                                        if (fontSize) {
                                            let fsVal = fontSize.value;
                                            if (mayNeedMeasurementConversion(fsVal)) {
                                                fsVal = this.parseMeasurementsInValue({
                                                    value: fsVal,
                                                    rootFontSize,
                                                    parentFontSize,
                                                    parentSize: parentFontSize
                                                });
                                                dstProps['font-size'] = { value: fsVal, important: fontSize.important };
                                            }
                                            if (el[PropertySymbol.tagName] === 'HTML') {
                                                rootFontSize = fsVal;
                                            }
                                            else {
                                                parentFontSize = fsVal;
                                            }
                                        }
                                    }
                                    else if (CSSComputedStyleMeasurementProperties[key]) {
                                        const property = dstProps[key];
                                        if (property && mayNeedMeasurementConversion(property.value)) {
                                            dstProps[key] = {
                                                value: this.parseMeasurementsInValue({
                                                    value: property.value,
                                                    rootFontSize,
                                                    parentFontSize,
                                                    // TODO: Only "font-size" is supported when using percentage values. Add support for other properties.
                                                    parentSize: null
                                                }),
                                                important: property.important
                                            };
                                        }
                                    }
                                }
                            }
                            if (!isLast && CSSComputedStyleInheritedProperties[name]) {
                                for (let k = 0, kMax = affectedKeys.length; k < kMax; k++) {
                                    const key = affectedKeys[k];
                                    const prop = dstProps[key];
                                    if (prop) {
                                        dstInherited[key] = prop;
                                    }
                                }
                            }
                        }
                    }
                }
                const cachedResult = {
                    result: propertyManager,
                    cssVariables: hasVariables ? Object.assign({}, cssVariables) : null
                };
                el[PropertySymbol.computedStyleCache] = cachedResult;
                ownerDocument[PropertySymbol.affectsComputedStyleCache].push(cachedResult);
                // All parents of current element affect cache
                for (let a = 0; a < i; a++) {
                    const previousParent = parentElements[a];
                    previousParent.element[PropertySymbol.affectsCache].push(cachedResult);
                    const prevShadowRoot = previousParent.element[PropertySymbol.shadowRoot];
                    if (prevShadowRoot) {
                        prevShadowRoot[PropertySymbol.affectsCache].push(cachedResult);
                    }
                }
                if (isLast) {
                    return propertyManager;
                }
                propertyManager = new CSSPropertyManager();
                propertyManager.properties = Object.assign({}, dstInherited);
            }
        }
        return propertyManager;
    }
    /**
     * Returns style sheets for a Document or ShadowRoot.
     *
     * @param root Root element.
     * @returns Style sheets.
     */
    getStyleSheets(root) {
        if (!root) {
            return EMPTY_SHEETS;
        }
        const tracked = root[PropertySymbol.styleElements];
        const adopted = root.adoptedStyleSheets;
        if (!tracked || tracked.size === 0) {
            return adopted && adopted.length > 0 ? adopted : EMPTY_SHEETS;
        }
        if (tracked.size === 1) {
            const onlyEl = tracked.values().next().value;
            if (onlyEl) {
                const tagName = onlyEl[PropertySymbol.tagName];
                const isValid = tagName === 'STYLE' ||
                    tagName === 'style' ||
                    (tagName === 'LINK' && onlyEl.getAttribute('rel') === 'stylesheet');
                const sheet = isValid ? onlyEl.sheet : null;
                if (sheet) {
                    if (adopted && adopted.length > 0) {
                        return [sheet, ...adopted];
                    }
                    SINGLE_SHEET_HOLDER[0] = sheet;
                    return SINGLE_SHEET_HOLDER;
                }
            }
            return adopted && adopted.length > 0 ? adopted : EMPTY_SHEETS;
        }
        const styleElements = (root.querySelectorAll('style,link[rel="stylesheet"]'));
        const styleSheets = [];
        for (let i = 0, max = styleElements.length; i < max; i++) {
            const sheet = styleElements[i].sheet;
            if (sheet) {
                styleSheets.push(sheet);
            }
        }
        if (adopted && adopted.length > 0) {
            for (let i = 0, max = adopted.length; i < max; i++) {
                styleSheets.push(adopted[i]);
            }
        }
        return styleSheets;
    }
    /**
     * Builds or retrieves a rule index for a CSSStyleSheet.
     *
     * @param styleSheet StyleSheet.
     * @returns Rule index.
     */
    getOrBuildRuleIndex(styleSheet) {
        const cssRules = styleSheet.cssRules;
        const cached = styleSheet[PropertySymbol.ruleIndex];
        if (cached && cached.ruleCount === cssRules.length) {
            return cached;
        }
        const byId = new Map();
        const byClass = new Map();
        const byTag = new Map();
        const universal = [];
        const conditionalRules = [];
        const window = this.element[PropertySymbol.window];
        const scope = this.element[PropertySymbol.ownerDocument].documentElement || this.element;
        for (let i = 0, max = cssRules.length; i < max; i++) {
            const rule = cssRules[i];
            if (rule.type === CSSRuleTypeEnum.styleRule) {
                const styleRule = rule;
                const selectorText = styleRule[PropertySymbol.selectorText];
                if (!selectorText) {
                    continue;
                }
                const groups = QuerySelector.getSelectorGroups({
                    window,
                    scope,
                    selector: selectorText,
                    ignoreErrors: true
                });
                for (let g = 0, gMax = groups.length; g < gMax; g++) {
                    const selectorItems = groups[g];
                    const len = selectorItems.length;
                    if (len === 0) {
                        continue;
                    }
                    const rightmost = selectorItems[len - 1];
                    if (rightmost.isPseudoElement) {
                        continue;
                    }
                    if (rightmost.id !== null) {
                        const isTrivial = len === 1 &&
                            rightmost.tagName === null &&
                            rightmost.classNames === null &&
                            rightmost.attributes === null &&
                            rightmost.pseudos === null;
                        const entry = {
                            rule: styleRule,
                            selectorItems,
                            order: i,
                            trivialWeight: isTrivial ? 100 : -1
                        };
                        let list = byId.get(rightmost.id);
                        if (!list) {
                            list = [];
                            byId.set(rightmost.id, list);
                        }
                        list.push(entry);
                    }
                    else if (rightmost.classNames !== null && rightmost.classNames.length > 0) {
                        const isTrivial = len === 1 &&
                            rightmost.tagName === null &&
                            rightmost.classNames.length === 1 &&
                            rightmost.attributes === null &&
                            rightmost.pseudos === null;
                        const entry = {
                            rule: styleRule,
                            selectorItems,
                            order: i,
                            trivialWeight: isTrivial ? 10 : -1
                        };
                        const keyClass = rightmost.classNames[0];
                        let list = byClass.get(keyClass);
                        if (!list) {
                            list = [];
                            byClass.set(keyClass, list);
                        }
                        list.push(entry);
                    }
                    else if (rightmost.tagName !== null && rightmost.tagName !== '*') {
                        const isTrivial = len === 1 && rightmost.attributes === null && rightmost.pseudos === null;
                        const entry = {
                            rule: styleRule,
                            selectorItems,
                            order: i,
                            trivialWeight: isTrivial ? 1 : -1
                        };
                        let list = byTag.get(rightmost.tagName);
                        if (!list) {
                            list = [];
                            byTag.set(rightmost.tagName, list);
                        }
                        list.push(entry);
                    }
                    else {
                        universal.push({
                            rule: styleRule,
                            selectorItems,
                            order: i,
                            trivialWeight: -1
                        });
                    }
                }
            }
            else {
                conditionalRules.push({ rule, order: i });
            }
        }
        const index = {
            ruleCount: cssRules.length,
            byId,
            byClass,
            byTag,
            universal,
            conditionalRules
        };
        styleSheet[PropertySymbol.ruleIndex] = index;
        return index;
    }
    /**
     * Matches all rules in a CSSStyleSheet against target elements using the rule index.
     *
     * @param styleSheet StyleSheet.
     * @param elements Target elements to compute styles for.
     * @param scopeElements All elements in scope (for @scope rules).
     * @param orderOffset Base rule order offset across stylesheets.
     * @returns Updated orderOffset.
     */
    matchStyleSheet(styleSheet, elements, scopeElements, orderOffset) {
        const index = this.getOrBuildRuleIndex(styleSheet);
        for (let e = 0, eMax = elements.length; e < eMax; e++) {
            const item = elements[e];
            const el = item.element;
            const matched = item.matchedRules;
            const attrs = el[PropertySymbol.attributesMap];
            const attrItems = attrs !== null ? attrs[PropertySymbol.attrItems] : null;
            const isNamespaced = attrs !== null ? attrs[PropertySymbol.attrHasNamespaced] : false;
            // 1. ID bucket
            if (index.byId.size > 0 && attrItems && attrItems.size > 0) {
                const idEntry = isNamespaced ? attrs.getNamedItem('id') : attrItems.get('id');
                const idVal = typeof idEntry === 'string' ? idEntry : idEntry ? idEntry[PropertySymbol.value] : null;
                if (idVal) {
                    const entries = index.byId.get(idVal);
                    if (entries) {
                        this.testBucket(el, entries, matched, orderOffset);
                    }
                }
            }
            // 2. Class buckets (zero-allocation tokenization of class attribute)
            if (index.byClass.size > 0 && attrItems && attrItems.size > 0) {
                const classEntry = isNamespaced ? attrs.getNamedItem('class') : attrItems.get('class');
                const classVal = typeof classEntry === 'string'
                    ? classEntry
                    : classEntry
                        ? classEntry[PropertySymbol.value]
                        : null;
                if (classVal) {
                    const cLen = classVal.length;
                    let pos = 0;
                    while (pos < cLen) {
                        while (pos < cLen && isWhitespace(classVal.charCodeAt(pos))) {
                            pos++;
                        }
                        if (pos >= cLen) {
                            break;
                        }
                        const start = pos;
                        while (pos < cLen && !isWhitespace(classVal.charCodeAt(pos))) {
                            pos++;
                        }
                        const token = start === 0 && pos === cLen ? classVal : classVal.slice(start, pos);
                        const entries = index.byClass.get(token);
                        if (entries) {
                            this.testBucket(el, entries, matched, orderOffset);
                        }
                    }
                }
            }
            // 3. Tag bucket
            if (index.byTag.size > 0) {
                const tagName = el[PropertySymbol.tagName];
                if (tagName) {
                    const lookupTag = el[PropertySymbol.namespaceURI] === NamespaceURI.html
                        ? tagName
                        : StringUtility.asciiUpperCase(tagName);
                    const entries = index.byTag.get(lookupTag);
                    if (entries) {
                        this.testBucket(el, entries, matched, orderOffset);
                    }
                }
            }
            // 4. Universal / attribute-only / pseudo-only bucket
            if (index.universal.length > 0) {
                this.testBucket(el, index.universal, matched, orderOffset);
            }
        }
        // 5. Conditional rules (@media, @supports, @scope)
        if (index.conditionalRules.length > 0) {
            for (let c = 0, cMax = index.conditionalRules.length; c < cMax; c++) {
                const cond = index.conditionalRules[c];
                this.parseCSSRules({
                    elements,
                    scopeElements,
                    cssRules: [cond.rule],
                    orderBase: orderOffset + cond.order,
                    orderCounter: { value: 0 }
                });
            }
        }
        return orderOffset + index.ruleCount + 1;
    }
    /**
     * Tests a bucket of indexed selector entries against an element.
     * @param el
     * @param entries
     * @param matched
     * @param orderOffset
     */
    testBucket(el, entries, matched, orderOffset) {
        for (let i = 0, max = entries.length; i < max; i++) {
            const entry = entries[i];
            const weight = entry.trivialWeight !== -1
                ? entry.trivialWeight
                : QuerySelector.matchSelectorItems(el, el, entry.selectorItems, true);
            if (weight !== -1) {
                matched.push({
                    rule: entry.rule,
                    cssText: null,
                    priorityWeight: weight,
                    order: orderOffset + entry.order
                });
            }
        }
    }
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
    parseCSSRules(options) {
        if (!options.hostElement && !options.elements.length) {
            return;
        }
        const window = this.element[PropertySymbol.window];
        const orderBase = options.orderBase ?? 0;
        const orderCounter = options.orderCounter ?? { value: 0 };
        for (let rIdx = 0, rMax = options.cssRules.length; rIdx < rMax; rIdx++) {
            const rule = options.cssRules[rIdx];
            if (rule.type === CSSRuleTypeEnum.styleRule) {
                const styleRule = rule;
                const selectorText = styleRule[PropertySymbol.selectorText];
                const ruleOrder = orderBase + ++orderCounter.value * 1e-6;
                if (selectorText) {
                    for (let e = 0, eMax = options.elements.length; e < eMax; e++) {
                        const element = options.elements[e];
                        const match = QuerySelector.matches(element.element, selectorText, {
                            ignoreErrors: true,
                            scope: options.scopeElement?.element
                        });
                        if (match) {
                            element.matchedRules.push({
                                rule: styleRule,
                                cssText: null,
                                priorityWeight: match.priorityWeight,
                                order: ruleOrder
                            });
                        }
                    }
                }
            }
            else if (rule.type === CSSRuleTypeEnum.mediaRule &&
                // TODO: We need to send in a predefined root font size as it will otherwise be calculated using Window.getComputedStyle(), which will cause a never ending loop. Is there another solution?
                new MediaQueryList({
                    window,
                    media: rule.conditionText,
                    rootFontSize: this.element[PropertySymbol.tagName] === 'HTML' ? 16 : null
                }).matches) {
                this.parseCSSRules({
                    elements: options.elements,
                    cssRules: rule.cssRules,
                    hostElement: options.hostElement,
                    scopeElement: options.scopeElement,
                    orderBase,
                    orderCounter
                });
            }
            else if (rule.type === CSSRuleTypeEnum.supportsRule) {
                if (window.CSS.supports(rule.conditionText)) {
                    this.parseCSSRules({
                        elements: options.elements,
                        cssRules: rule.cssRules,
                        hostElement: options.hostElement,
                        scopeElement: options.scopeElement,
                        orderBase,
                        orderCounter
                    });
                }
            }
            else if (rule.type === CSSRuleTypeEnum.containerRule) {
                if (rule instanceof CSSScopeRule) {
                    const scopedElements = [];
                    let scope = null;
                    for (const element of options.scopeElements || options.elements) {
                        if (scope) {
                            if (rule[PropertySymbol.end]) {
                                const match = QuerySelector.matches(element.element, rule[PropertySymbol.end], {
                                    ignoreErrors: true,
                                    scope: scope.element
                                });
                                if (match) {
                                    break;
                                }
                            }
                            scopedElements.push(element);
                        }
                        else {
                            const match = QuerySelector.matches(element.element, rule[PropertySymbol.start] || ':root', {
                                ignoreErrors: true
                            });
                            if (match) {
                                scope = element;
                                scopedElements.push(element);
                            }
                        }
                    }
                    if (scopedElements.length) {
                        this.parseCSSRules({
                            elements: scopedElements,
                            cssRules: rule.cssRules,
                            hostElement: options.hostElement,
                            scopeElement: scope,
                            orderBase,
                            orderCounter
                        });
                    }
                }
                // TODO: Add support for CSSContainerRule, which would require element sizes to be measured.
            }
        }
    }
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
    parseMeasurementsInValue(options) {
        const regexp = new RegExp(CSS_MEASUREMENT_REGEXP);
        let newValue = options.value;
        let match;
        while ((match = regexp.exec(options.value)) !== null) {
            if (match[1] !== 'px') {
                const valueInPixels = CSSMeasurementConverter.toPixels({
                    window: this.element[PropertySymbol.window],
                    value: match[0],
                    rootFontSize: options.rootFontSize,
                    parentFontSize: options.parentFontSize,
                    parentSize: options.parentSize
                });
                if (valueInPixels !== null) {
                    newValue = newValue.replace(match[0], valueInPixels + 'px');
                }
            }
        }
        return newValue;
    }
    /**
     * Gets the cached property manager for a node.
     *
     * @param node Node.
     * @returns CSS property manager or null if not available.
     */
    getCachedPropertyManager(node) {
        if (!node) {
            return null;
        }
        return node[PropertySymbol.computedStyleCache]?.result || null;
    }
}
//# sourceMappingURL=CSSComputedStyle.js.map