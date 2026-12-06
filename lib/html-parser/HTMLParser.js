import * as PropertySymbol from '../PropertySymbol.js';
import NamespaceURI from '../config/NamespaceURI.js';
import HTMLElementConfig from '../config/HTMLElementConfig.js';
import HTMLElementConfigContentModelEnum from '../config/HTMLElementConfigContentModelEnum.js';
import SVGElementConfig from '../config/SVGElementConfig.js';
import StringUtility from '../utilities/StringUtility.js';
import XMLEncodeUtility from '../utilities/XMLEncodeUtility.js';
import NodeTypeEnum from '../nodes/node/NodeTypeEnum.js';
import NodeFactory from '../nodes/NodeFactory.js';
/**
 * Document type attribute RegExp.
 *
 * Group 1: Attribute value.
 */
const DOCUMENT_TYPE_ATTRIBUTE_REGEXP = /"([^"]+)"/gm;
/**
 * Space RegExp.
 */
const SPACE_REGEXP = /\s+/;
/**
 * Space in the beginning of string RegExp.
 */
const SPACE_IN_BEGINNING_REGEXP = /^\s+/;
/**
 * Lookup table for valid ASCII attribute name characters matching [a-zA-Z0-9-_:.$@?\\<\[\]].
 */
const ATTR_NAME_CHAR = new Uint8Array(128);
for (let c = 48; c <= 57; c++) {
    ATTR_NAME_CHAR[c] = 1;
} // 0-9
for (let c = 65; c <= 90; c++) {
    ATTR_NAME_CHAR[c] = 1;
} // A-Z
for (let c = 97; c <= 122; c++) {
    ATTR_NAME_CHAR[c] = 1;
} // a-z
ATTR_NAME_CHAR[45] = 1; // -
ATTR_NAME_CHAR[95] = 1; // _
ATTR_NAME_CHAR[58] = 1; // :
ATTR_NAME_CHAR[46] = 1; // .
ATTR_NAME_CHAR[36] = 1; // $
ATTR_NAME_CHAR[64] = 1; // @
ATTR_NAME_CHAR[63] = 1; // ?
ATTR_NAME_CHAR[92] = 1; // \
ATTR_NAME_CHAR[60] = 1; // <
ATTR_NAME_CHAR[91] = 1; // [
ATTR_NAME_CHAR[93] = 1; // ]
/**
 * Fast whitespace check (ASCII whitespace).
 *
 * @param c Char code.
 * @returns True if whitespace.
 */
function isWhitespace(c) {
    return c === 32 || c === 9 || c === 10 || c === 13 || c === 12 || c === 11;
}
/**
 * Fast tag name terminator check: whitespace, '/', '!', '>', '?'.
 *
 * @param c Char code.
 * @returns True if tag name terminator.
 */
function isTagNameEnd(c) {
    return (c === 32 ||
        c === 62 || // >
        c === 47 || // /
        c === 10 || // \n
        c === 9 || // \t
        c === 13 || // \r
        c === 33 || // !
        c === 63 || // ?
        c === 12 || // \f
        c === 11 // \v
    );
}
/**
 * Unquoted attribute value terminator check: whitespace, '"', "'", '=', '<', '>', '\\', '`'.
 *
 * @param c Char code.
 * @returns True if terminator.
 */
function isUnquotedValueEnd(c) {
    return (c === 32 ||
        c === 62 || // >
        c === 10 ||
        c === 9 ||
        c === 13 ||
        c === 34 || // "
        c === 39 || // '
        c === 61 || // =
        c === 60 || // <
        c === 92 || // \
        c === 96 || // `
        c === 12 ||
        c === 11);
}
/**
 * Markup read state (which state the parser is in).
 */
var MarkupReadStateEnum;
(function (MarkupReadStateEnum) {
    MarkupReadStateEnum[MarkupReadStateEnum["any"] = 0] = "any";
    MarkupReadStateEnum[MarkupReadStateEnum["rawTextElement"] = 1] = "rawTextElement";
})(MarkupReadStateEnum || (MarkupReadStateEnum = {}));
/**
 * How much of the HTML document that has been parsed (where the parser level is).
 */
var HTMLDocumentStructureLevelEnum;
(function (HTMLDocumentStructureLevelEnum) {
    HTMLDocumentStructureLevelEnum[HTMLDocumentStructureLevelEnum["root"] = 0] = "root";
    HTMLDocumentStructureLevelEnum[HTMLDocumentStructureLevelEnum["doctype"] = 1] = "doctype";
    HTMLDocumentStructureLevelEnum[HTMLDocumentStructureLevelEnum["documentElement"] = 2] = "documentElement";
    HTMLDocumentStructureLevelEnum[HTMLDocumentStructureLevelEnum["head"] = 3] = "head";
    HTMLDocumentStructureLevelEnum[HTMLDocumentStructureLevelEnum["additionalHeadWithoutBody"] = 4] = "additionalHeadWithoutBody";
    HTMLDocumentStructureLevelEnum[HTMLDocumentStructureLevelEnum["body"] = 5] = "body";
    HTMLDocumentStructureLevelEnum[HTMLDocumentStructureLevelEnum["afterBody"] = 6] = "afterBody";
})(HTMLDocumentStructureLevelEnum || (HTMLDocumentStructureLevelEnum = {}));
/**
 * HTML parser.
 */
export default class HTMLParser {
    window;
    evaluateScripts = false;
    isTemplateDocumentFragment = false;
    rootNode = null;
    rootDocument = null;
    nodeStack = [];
    tagNameStack = [];
    documentStructure = null;
    nextElement = null;
    currentNode = null;
    readState = MarkupReadStateEnum.any;
    defaultElOnSet;
    defaultHtmlOnSet;
    defaultElCtd;
    defaultHtmlCtd;
    defaultNodeCtn;
    defaultAppendChild;
    htmlElementCtor;
    emptyArray;
    /**
     * Constructor.
     *
     * @param window Window.
     * @param [options] Options.
     * @param [options.evaluateScripts] Set to "true" to enable script execution
     * @param [options.isTemplateDocumentFragment] Set to "true" if parsing a template content fragment.
     */
    constructor(window, options) {
        this.window = window;
        this.htmlElementCtor = window.HTMLElement;
        this.defaultElOnSet = window.Element.prototype[PropertySymbol.onSetAttribute];
        this.defaultHtmlOnSet = this.htmlElementCtor.prototype[PropertySymbol.onSetAttribute];
        this.defaultElCtd = window.Element.prototype[PropertySymbol.connectedToDocument];
        this.defaultHtmlCtd = this.htmlElementCtor.prototype[PropertySymbol.connectedToDocument];
        this.defaultNodeCtn = window.Node.prototype[PropertySymbol.connectedToNode];
        this.defaultAppendChild = window.Node.prototype[PropertySymbol.appendChild];
        this.emptyArray = window.Node.prototype[PropertySymbol.nodeArray];
        if (options?.evaluateScripts) {
            this.evaluateScripts = true;
        }
        if (options?.isTemplateDocumentFragment) {
            this.isTemplateDocumentFragment = true;
        }
    }
    /**
     * Parses HTML a root element containing nodes found.
     *
     * @param html HTML string.
     * @param [rootNode] Root node.
     * @returns Root node.
     */
    parse(html, rootNode) {
        this.rootNode = rootNode || this.window.document.createDocumentFragment();
        this.rootDocument =
            this.rootNode[PropertySymbol.nodeType] === NodeTypeEnum.documentNode
                ? this.rootNode
                : this.window.document;
        this.nodeStack = [this.rootNode];
        this.tagNameStack = [null];
        this.currentNode = this.rootNode;
        this.readState = MarkupReadStateEnum.any;
        this.documentStructure = null;
        if (this.rootNode[PropertySymbol.nodeType] === NodeTypeEnum.documentNode) {
            const { doctype, documentElement, head, body } = this.rootNode;
            if (!documentElement || !head || !body) {
                throw new Error('Failed to parse HTML: The root node must have "documentElement", "head" and "body".\n\nWe should not end up here and it is therefore a bug in Happy DOM. Please report this issue.');
            }
            this.documentStructure = {
                nodes: {
                    doctype: doctype || null,
                    documentElement,
                    head,
                    body
                },
                level: HTMLDocumentStructureLevelEnum.root
            };
        }
        if (this.rootNode instanceof this.window.HTMLHtmlElement) {
            const head = this.rootDocument.createElement('head');
            const body = this.rootDocument.createElement('body');
            while (this.rootNode[PropertySymbol.nodeArray].length > 0) {
                this.rootNode[PropertySymbol.removeChild](this.rootNode[PropertySymbol.nodeArray][this.rootNode[PropertySymbol.nodeArray].length - 1]);
            }
            this.rootNode[PropertySymbol.appendChild](head);
            this.rootNode[PropertySymbol.appendChild](body);
            this.documentStructure = {
                nodes: {
                    doctype: null,
                    documentElement: this.rootNode,
                    head,
                    body
                },
                level: HTMLDocumentStructureLevelEnum.documentElement
            };
        }
        if (typeof html !== 'string') {
            html = String(html);
        }
        const len = html.length;
        let pos = 0;
        let textStart = 0;
        while (pos < len) {
            if (this.readState === MarkupReadStateEnum.rawTextElement) {
                const rawStart = pos;
                const currentTagName = this.currentNode[PropertySymbol.tagName];
                let closed = false;
                while (pos < len) {
                    const closeIdx = html.indexOf('</', pos);
                    if (closeIdx === -1) {
                        pos = len;
                        break;
                    }
                    let tagEnd = closeIdx + 2;
                    while (tagEnd < len && !isTagNameEnd(html.charCodeAt(tagEnd))) {
                        tagEnd++;
                    }
                    if (tagEnd > closeIdx + 2) {
                        let afterTag = tagEnd;
                        while (afterTag < len && isWhitespace(html.charCodeAt(afterTag))) {
                            afterTag++;
                        }
                        if (afterTag < len && html.charCodeAt(afterTag) === 62) {
                            const endTagName = html.slice(closeIdx + 2, tagEnd);
                            if (StringUtility.asciiUpperCase(endTagName) === currentTagName) {
                                this.parseRawTextElementContent(endTagName, html.slice(rawStart, closeIdx));
                                pos = afterTag + 1;
                                textStart = pos;
                                closed = true;
                                break;
                            }
                        }
                    }
                    pos = closeIdx + 2;
                }
                if (!closed) {
                    if (rawStart < len && this.currentNode) {
                        this.currentNode[PropertySymbol.appendChild](this.rootDocument.createTextNode(html.slice(rawStart)), true);
                    }
                    textStart = len;
                }
                continue;
            }
            // MarkupReadStateEnum.any: jump directly to next '<' using V8 SIMD indexOf
            const lt = html.indexOf('<', pos);
            if (lt === -1) {
                break;
            }
            if (lt + 1 >= len) {
                pos = len;
                break;
            }
            const c1 = html.charCodeAt(lt + 1);
            if (c1 === 47) {
                // Potential end tag: </tagName\s*>
                let tagEnd = lt + 2;
                while (tagEnd < len && !isTagNameEnd(html.charCodeAt(tagEnd))) {
                    tagEnd++;
                }
                if (tagEnd > lt + 2) {
                    let afterTag = tagEnd;
                    while (afterTag < len && isWhitespace(html.charCodeAt(afterTag))) {
                        afterTag++;
                    }
                    if (afterTag < len && html.charCodeAt(afterTag) === 62) {
                        if (lt > textStart) {
                            this.parsePlainText(html.slice(textStart, lt));
                        }
                        const rawEndTag = html.slice(lt + 2, tagEnd);
                        const stackLen = this.tagNameStack.length;
                        if (stackLen > 1 &&
                            this.currentNode[PropertySymbol.namespaceURI] === NamespaceURI.html &&
                            this.currentNode[PropertySymbol.localName] === rawEndTag) {
                            this.nodeStack.pop();
                            this.tagNameStack.pop();
                            this.currentNode = this.nodeStack[stackLen - 2] || this.rootNode;
                        }
                        else {
                            this.parseEndTag(rawEndTag);
                        }
                        pos = afterTag + 1;
                        textStart = pos;
                        continue;
                    }
                }
                // Not a valid end tag; treat as plain text
                pos = lt + 1;
                continue;
            }
            if (c1 === 33) {
                // '<!' -> Comment or DocumentType
                if (lt > textStart) {
                    this.parsePlainText(html.slice(textStart, lt));
                }
                if (lt + 3 < len && html.charCodeAt(lt + 2) === 45 && html.charCodeAt(lt + 3) === 45) {
                    // Comment: '<!--' ... '-->' or '--!>'
                    const contentStart = lt + 4;
                    let searchPos = contentStart;
                    let foundEnd = false;
                    while (searchPos < len) {
                        const dd = html.indexOf('--', searchPos);
                        if (dd === -1) {
                            break;
                        }
                        if (dd + 2 < len && html.charCodeAt(dd + 2) === 62) {
                            this.parseComment(html.slice(contentStart, dd));
                            pos = dd + 3;
                            textStart = pos;
                            foundEnd = true;
                            break;
                        }
                        if (dd + 3 < len && html.charCodeAt(dd + 2) === 33 && html.charCodeAt(dd + 3) === 62) {
                            this.parseComment(html.slice(contentStart, dd));
                            pos = dd + 4;
                            textStart = pos;
                            foundEnd = true;
                            break;
                        }
                        searchPos = dd + 1;
                    }
                    if (!foundEnd) {
                        pos = len;
                        textStart = len;
                    }
                    continue;
                }
                // Document type: '<!' ... '>' or '/>'
                const contentStart = lt + 2;
                const gt = html.indexOf('>', contentStart);
                if (gt === -1) {
                    pos = len;
                    textStart = len;
                }
                else {
                    const endIdx = gt > contentStart && html.charCodeAt(gt - 1) === 47 ? gt - 1 : gt;
                    this.parseDocumentType(html.slice(contentStart, endIdx));
                    pos = gt + 1;
                    textStart = pos;
                }
                continue;
            }
            if (c1 === 63) {
                // Processing instruction: '<?' ... '>' or '/>'
                if (lt > textStart) {
                    this.parsePlainText(html.slice(textStart, lt));
                }
                const contentStart = lt + 2;
                const gt = html.indexOf('>', contentStart);
                if (gt === -1) {
                    pos = len;
                    textStart = len;
                }
                else {
                    const endIdx = gt > contentStart && html.charCodeAt(gt - 1) === 47 ? gt - 1 : gt;
                    this.parseComment('?' + html.slice(contentStart, endIdx));
                    pos = gt + 1;
                    textStart = pos;
                }
                continue;
            }
            if (!isTagNameEnd(c1)) {
                // Start tag: <tagName ...>
                if (lt > textStart) {
                    this.parsePlainText(html.slice(textStart, lt));
                }
                let tagEnd = lt + 2;
                let hasUpper = c1 >= 65 && c1 <= 90;
                while (tagEnd < len) {
                    const ch = html.charCodeAt(tagEnd);
                    if (isTagNameEnd(ch)) {
                        break;
                    }
                    if (ch >= 65 && ch <= 90) {
                        hasUpper = true;
                    }
                    tagEnd++;
                }
                const tagName = html.slice(lt + 1, tagEnd);
                this.nextElement = this.getStartTagElement(tagName, hasUpper);
                // Fast path: immediately closed tag like <div>, <tr>, <td>, <span>, <br/>
                if (tagEnd < len) {
                    const nextCh = html.charCodeAt(tagEnd);
                    if (nextCh === 62) {
                        // '>'
                        if (this.nextElement) {
                            this.finishStartTag(false);
                        }
                        pos = tagEnd + 1;
                        textStart = pos;
                        continue;
                    }
                    if (nextCh === 47 && tagEnd + 1 < len && html.charCodeAt(tagEnd + 1) === 62) {
                        // '/>'
                        if (this.nextElement) {
                            this.finishStartTag(true);
                        }
                        pos = tagEnd + 2;
                        textStart = pos;
                        continue;
                    }
                }
                // Scan attributes and closing '>' / '/>'
                const afterStartTag = this.scanStartTagAttributes(html, tagEnd, len);
                if (afterStartTag === -1) {
                    // Unclosed start tag at EOF
                    pos = len;
                    textStart = len;
                }
                else {
                    pos = afterStartTag;
                    textStart = pos;
                }
                continue;
            }
            // '<' followed by whitespace / '>' / etc.: plain text
            pos = lt + 1;
        }
        // Plain text after tags.
        if (textStart < len && this.currentNode) {
            this.parsePlainText(html.slice(textStart));
        }
        this.rootNode[PropertySymbol.clearCache]();
        return this.rootNode;
    }
    /**
     * Scans attributes inside a start tag and finalizes the start tag.
     *
     * @param html HTML string.
     * @param start Index immediately after tag name.
     * @param len Length of html.
     * @returns Next index after '>' or '/>', or -1 if unclosed at EOF.
     */
    scanStartTagAttributes(html, start, len) {
        const element = this.nextElement;
        const allowAttributes = element !== null &&
            (!this.documentStructure ||
                element !== this.documentStructure.nodes.head ||
                this.documentStructure.level < HTMLDocumentStructureLevelEnum.body);
        const isSVG = allowAttributes && element[PropertySymbol.namespaceURI] === NamespaceURI.svg;
        const attributes = allowAttributes ? element[PropertySymbol.attributes] : null;
        const rootDocument = this.rootDocument;
        const AttrClass = this.window.Attr;
        let canFastSetAttr = allowAttributes &&
            !isSVG &&
            !element[PropertySymbol.isConnected] &&
            !element.attributeChangedCallback &&
            !attributes[PropertySymbol.attrHasNamespaced] &&
            (element[PropertySymbol.onSetAttribute] === this.defaultHtmlOnSet ||
                element[PropertySymbol.onSetAttribute] === this.defaultElOnSet);
        let p = start;
        let cachedAttrItems = canFastSetAttr ? attributes[PropertySymbol.attrItems] : null;
        while (p < len) {
            // Skip whitespace
            while (p < len && isWhitespace(html.charCodeAt(p))) {
                p++;
            }
            if (p >= len) {
                return -1;
            }
            const c = html.charCodeAt(p);
            if (c === 62) {
                // '>'
                if (element) {
                    this.finishStartTag(false);
                }
                return p + 1;
            }
            if (c === 47) {
                if (p + 1 < len && html.charCodeAt(p + 1) === 62) {
                    // '/>'
                    if (element) {
                        this.finishStartTag(true);
                    }
                    return p + 2;
                }
                p++;
                continue;
            }
            // Scan attribute name (tracking uppercase & colon inline)
            const nameStart = p;
            let hasUpper = false;
            let hasColon = false;
            while (p < len) {
                const ch = html.charCodeAt(p);
                if (ch < 128 && ATTR_NAME_CHAR[ch]) {
                    if (ch >= 65 && ch <= 90) {
                        hasUpper = true;
                    }
                    else if (ch === 58) {
                        hasColon = true;
                    }
                    p++;
                }
                else {
                    break;
                }
            }
            if (p === nameStart) {
                // Unexpected character inside start tag; skip it
                p++;
                continue;
            }
            const nameEnd = p;
            let rawValue = '';
            let nextCode = p < len ? html.charCodeAt(p) : -1;
            if (nextCode !== 61 && nextCode !== -1 && isWhitespace(nextCode)) {
                p++;
                while (p < len && isWhitespace(html.charCodeAt(p))) {
                    p++;
                }
                nextCode = p < len ? html.charCodeAt(p) : -1;
            }
            if (nextCode === 61) {
                // '='
                p++;
                if (p >= len) {
                    return -1;
                }
                let quote = html.charCodeAt(p);
                if (quote !== 34 && quote !== 39 && isWhitespace(quote)) {
                    p++;
                    while (p < len && isWhitespace(html.charCodeAt(p))) {
                        p++;
                    }
                    if (p >= len) {
                        return -1;
                    }
                    quote = html.charCodeAt(p);
                }
                if (quote === 34 || quote === 39) {
                    // Double or single quoted value
                    const valStart = p + 1;
                    const closeQuote = html.indexOf(quote === 34 ? '"' : "'", valStart);
                    if (closeQuote === -1) {
                        // Unclosed quote before EOF
                        return -1;
                    }
                    rawValue = html.slice(valStart, closeQuote);
                    p = closeQuote + 1;
                }
                else {
                    // Unquoted value
                    const valStart = p;
                    while (p < len) {
                        const vc = html.charCodeAt(p);
                        if (isUnquotedValueEnd(vc)) {
                            break;
                        }
                        if (vc === 47 && p + 1 < len && html.charCodeAt(p + 1) === 62) {
                            break;
                        }
                        p++;
                    }
                    rawValue = html.slice(valStart, p);
                }
            }
            if (allowAttributes) {
                const name = html.slice(nameStart, nameEnd);
                const value = rawValue
                    ? rawValue.indexOf('&') !== -1
                        ? XMLEncodeUtility.decodeHTMLAttributeValue(rawValue)
                        : rawValue
                    : '';
                if (canFastSetAttr && !hasColon) {
                    const lowerName = hasUpper ? StringUtility.asciiLowerCase(name) : name;
                    if (cachedAttrItems === null) {
                        cachedAttrItems = new Map();
                        attributes[PropertySymbol.attrItems] = cachedAttrItems;
                        cachedAttrItems.set(lowerName, value);
                        if (lowerName.charCodeAt(0) === 111 && lowerName.charCodeAt(1) === 110) {
                            element[PropertySymbol.hasEventAttributes] = true;
                        }
                    }
                    else if (!cachedAttrItems.has(lowerName)) {
                        cachedAttrItems.set(lowerName, value);
                        if (lowerName.charCodeAt(0) === 111 && lowerName.charCodeAt(1) === 110) {
                            element[PropertySymbol.hasEventAttributes] = true;
                        }
                    }
                }
                else if (isSVG) {
                    const colonIdx = name.indexOf(':');
                    const part0 = colonIdx !== -1 ? name.slice(0, colonIdx) : name;
                    const part1 = colonIdx !== -1 ? name.slice(colonIdx + 1) : undefined;
                    let namespaceURI = null;
                    switch (part0) {
                        case 'xmlns':
                            namespaceURI = !part1 || part1 === 'xlink' ? NamespaceURI.xmlns : null;
                            break;
                        case 'xlink':
                            namespaceURI = NamespaceURI.xlink;
                            break;
                    }
                    if (!attributes.getNamedItemNS(namespaceURI, part1 ?? name)) {
                        const attribute = NodeFactory.createNode(rootDocument, AttrClass);
                        attribute[PropertySymbol.namespaceURI] = namespaceURI;
                        attribute[PropertySymbol.name] = name;
                        attribute[PropertySymbol.localName] = namespaceURI && part1 ? part1 : name;
                        if (namespaceURI && part1) {
                            attribute[PropertySymbol.prefix] = part0;
                        }
                        attribute[PropertySymbol.value] = value;
                        attributes[PropertySymbol.setNamedItem](attribute);
                    }
                }
                else {
                    const lowerName = hasUpper ? StringUtility.asciiLowerCase(name) : name;
                    if (!attributes.getNamedItem(lowerName)) {
                        const attribute = NodeFactory.createNode(rootDocument, AttrClass);
                        attribute[PropertySymbol.name] = lowerName;
                        if (hasColon) {
                            const colonIdx = lowerName.indexOf(':');
                            attribute[PropertySymbol.localName] = lowerName.slice(colonIdx + 1);
                            attribute[PropertySymbol.prefix] = lowerName.slice(0, colonIdx);
                        }
                        else {
                            attribute[PropertySymbol.localName] = lowerName;
                        }
                        attribute[PropertySymbol.value] = value;
                        attributes[PropertySymbol.setNamedItem](attribute);
                        cachedAttrItems = attributes[PropertySymbol.attrItems];
                        if (attributes[PropertySymbol.attrHasNamespaced]) {
                            canFastSetAttr = false;
                        }
                    }
                }
            }
        }
        return -1;
    }
    /**
     * Parses plain text.
     *
     * @param text Text.
     */
    parsePlainText(text) {
        if (this.documentStructure) {
            const level = this.documentStructure.level;
            const { documentElement, head, body } = this.documentStructure.nodes;
            // We should remove space in beginning inside the document and the <html> tag.
            const htmlText = (this.currentNode === this.rootNode || this.currentNode === documentElement) &&
                level < HTMLDocumentStructureLevelEnum.head &&
                body[PropertySymbol.elementArray].length === 0
                ? text.replace(SPACE_IN_BEGINNING_REGEXP, '')
                : text;
            if (htmlText) {
                const decoded = htmlText.indexOf('&') !== -1 ? XMLEncodeUtility.decodeHTMLEntities(htmlText) : htmlText;
                const textNode = this.rootDocument.createTextNode(decoded);
                if (this.currentNode === head &&
                    level === HTMLDocumentStructureLevelEnum.additionalHeadWithoutBody) {
                    documentElement[PropertySymbol.insertBefore](textNode, body, true);
                }
                else if (this.currentNode === this.rootNode ||
                    this.currentNode === documentElement ||
                    (this.currentNode === head && level >= HTMLDocumentStructureLevelEnum.body)) {
                    if (level === HTMLDocumentStructureLevelEnum.head) {
                        // Space between <head> and <body> is allowed
                        documentElement[PropertySymbol.insertBefore](textNode, body, true);
                    }
                    else if (body.lastChild?.[PropertySymbol.nodeType] === NodeTypeEnum.textNode) {
                        // If the last child of the body is a text node, we should append the text to it.
                        body.lastChild[PropertySymbol.data] += text;
                    }
                    else {
                        // Nodes outside <html>, <head> and <body> should be appended to the body
                        body[PropertySymbol.appendChild](textNode, true);
                    }
                }
                else {
                    this.currentNode[PropertySymbol.appendChild](textNode, true);
                }
            }
        }
        else {
            const decoded = text.indexOf('&') !== -1 ? XMLEncodeUtility.decodeHTMLEntities(text) : text;
            const textNode = this.rootDocument.createTextNode(decoded);
            this.fastAppendText(this.currentNode, textNode);
        }
    }
    /**
     * Fast-path append for a newly created Text node during HTML parsing.
     * @param parent
     * @param textNode
     */
    fastAppendText(parent, textNode) {
        if (parent[PropertySymbol.appendChild] === this.defaultAppendChild &&
            parent[PropertySymbol.mutationListeners].length === 0 &&
            !parent[PropertySymbol.shadowRoot] &&
            !parent[PropertySymbol.proxy] &&
            !parent[PropertySymbol.styleNode] &&
            !parent[PropertySymbol.textAreaNode] &&
            !parent[PropertySymbol.formNode] &&
            !parent[PropertySymbol.selectNode] &&
            textNode[PropertySymbol.ownerDocument] ===
                (parent[PropertySymbol.ownerDocument] || parent)) {
            textNode[PropertySymbol.parentNode] = parent;
            if (parent[PropertySymbol.nodeArray] === this.emptyArray) {
                parent[PropertySymbol.nodeArray] = [textNode];
            }
            else {
                parent[PropertySymbol.nodeArray].push(textNode);
            }
            if (parent[PropertySymbol.isConnected]) {
                textNode[PropertySymbol.isConnected] = true;
            }
            const parentRoot = parent[PropertySymbol.rootNode];
            if (parentRoot !== null) {
                textNode[PropertySymbol.rootNode] = parentRoot;
            }
            return;
        }
        parent[PropertySymbol.appendChild](textNode, true);
    }
    /**
     * Fast-path append for a newly created Element node during HTML parsing.
     * @param parent
     * @param element
     */
    fastAppendElement(parent, element) {
        const ctd = element[PropertySymbol.connectedToDocument];
        if (parent[PropertySymbol.appendChild] === this.defaultAppendChild &&
            parent[PropertySymbol.mutationListeners].length === 0 &&
            !parent[PropertySymbol.shadowRoot] &&
            !parent[PropertySymbol.proxy] &&
            !element[PropertySymbol.proxy] &&
            !parent[PropertySymbol.styleNode] &&
            !parent[PropertySymbol.textAreaNode] &&
            !parent[PropertySymbol.formNode] &&
            !parent[PropertySymbol.selectNode] &&
            !element.connectedCallback &&
            element[PropertySymbol.connectedToNode] === this.defaultNodeCtn &&
            (ctd === this.defaultHtmlCtd || ctd === this.defaultElCtd) &&
            !(element.constructor === this.htmlElementCtor &&
                element[PropertySymbol.localName].indexOf('-') !== -1) &&
            element[PropertySymbol.ownerDocument] ===
                (parent[PropertySymbol.ownerDocument] || parent)) {
            element[PropertySymbol.parentNode] = parent;
            if (parent[PropertySymbol.nodeArray] === this.emptyArray) {
                parent[PropertySymbol.nodeArray] = [element];
            }
            else {
                parent[PropertySymbol.nodeArray].push(element);
            }
            if (parent[PropertySymbol.elementArray] === this.emptyArray) {
                parent[PropertySymbol.elementArray] = [element];
            }
            else {
                parent[PropertySymbol.elementArray].push(element);
            }
            if (parent[PropertySymbol.isConnected]) {
                element[PropertySymbol.isConnected] = true;
                const parentRoot = parent[PropertySymbol.rootNode];
                if (parentRoot !== null) {
                    element[PropertySymbol.rootNode] = parentRoot;
                }
                const attrs = element[PropertySymbol.attributesMap];
                if (attrs !== null && attrs[PropertySymbol.attrItems] !== null) {
                    const id = attrs[PropertySymbol.getAttributeValue]('id');
                    if (id) {
                        element[PropertySymbol.addIdentifierToWindow](id);
                    }
                }
            }
            else {
                const parentRoot = parent[PropertySymbol.rootNode];
                if (parentRoot !== null) {
                    element[PropertySymbol.rootNode] = parentRoot;
                }
            }
            return;
        }
        parent[PropertySymbol.appendChild](element, true);
    }
    /**
     * Finalizes a start tag after attributes have been parsed.
     *
     * @param isSelfClosed Is self closed.
     */
    finishStartTag(isSelfClosed) {
        const nextElement = this.nextElement;
        const tagName = nextElement[PropertySymbol.tagName];
        const lowerTagName = nextElement[PropertySymbol.localName];
        const config = HTMLElementConfig[lowerTagName];
        const initialParentLower = this.currentNode[PropertySymbol.localName];
        const initialParentConfig = initialParentLower ? HTMLElementConfig[initialParentLower] : null;
        if (config?.contentModel !== undefined ||
            initialParentConfig?.contentModel !== undefined ||
            config?.permittedParents !== undefined) {
            let previousCurrentNode = null;
            while (previousCurrentNode !== this.rootNode) {
                const parentLowerTagName = this.currentNode[PropertySymbol.localName];
                const parentConfig = parentLowerTagName ? HTMLElementConfig[parentLowerTagName] : null;
                if (previousCurrentNode === this.currentNode) {
                    throw new Error('Failed to parse HTML: The parser is stuck in an infinite loop. Please report this issue.');
                }
                previousCurrentNode = this.currentNode;
                // Some elements are not allowed to be nested (e.g. "<a><a></a></a>" is not allowed.).
                // Therefore we need to auto-close tags with the same name matching the config, so that it become valid (e.g. "<a></a><a></a>").
                if ((config?.contentModel === HTMLElementConfigContentModelEnum.noFirstLevelSelfDescendants &&
                    this.tagNameStack[this.tagNameStack.length - 1] === tagName) ||
                    parentConfig?.contentModel === HTMLElementConfigContentModelEnum.textOrComments ||
                    (parentConfig?.contentModel ===
                        HTMLElementConfigContentModelEnum.noForbiddenFirstLevelDescendants &&
                        parentConfig?.forbiddenDescendants?.includes(lowerTagName)) ||
                    (parentConfig?.contentModel === HTMLElementConfigContentModelEnum.permittedDescendants &&
                        !parentConfig?.permittedDescendants?.includes(lowerTagName) &&
                        (!config ||
                            !config.addPermittedParent ||
                            (HTMLElementConfig[config.addPermittedParent].permittedParents &&
                                !HTMLElementConfig[config.addPermittedParent].permittedParents.includes(parentLowerTagName)) ||
                            (HTMLElementConfig[config.addPermittedParent].permittedDescendants &&
                                !HTMLElementConfig[config.addPermittedParent].permittedDescendants.includes(lowerTagName))))) {
                    // We need to move forbidden elements inside <table> outside of the table if possible.
                    // E.g. "<table><div><tr><td></td></tr></div></table>"" should become "<div></div><table><tbody><tr><td></td></tr></tbody></table>" (<tbody> is added as <tr> has addPermittedParent as config).
                    if (parentConfig?.contentModel === HTMLElementConfigContentModelEnum.permittedDescendants &&
                        parentConfig.moveForbiddenDescendant &&
                        !parentConfig.moveForbiddenDescendant.exclude.includes(lowerTagName)) {
                        // We add the element before the first element that is not forbidden.
                        let before = this.currentNode;
                        while (before) {
                            if (!before[PropertySymbol.parentNode] ||
                                !HTMLElementConfig[before[PropertySymbol.parentNode][PropertySymbol.localName]]?.permittedDescendants ||
                                HTMLElementConfig[before[PropertySymbol.parentNode][PropertySymbol.localName]]?.permittedDescendants?.includes(lowerTagName)) {
                                break;
                            }
                            else {
                                before = before[PropertySymbol.parentNode];
                            }
                        }
                        if (before && before[PropertySymbol.parentNode]) {
                            before[PropertySymbol.parentNode].insertBefore(nextElement, before);
                        }
                        else {
                            // If there is no element that is not forbidden, we append the element
                            before.appendChild(nextElement);
                        }
                        this.readState = MarkupReadStateEnum.any;
                        return;
                    }
                    // This will close the current node
                    // E.g. "<a><a></a></a>" will become "<a></a><a></a>"
                    this.nodeStack.pop();
                    this.tagNameStack.pop();
                    this.currentNode = this.nodeStack[this.nodeStack.length - 1] || this.rootNode;
                }
                else if (config?.contentModel === HTMLElementConfigContentModelEnum.noSelfDescendants &&
                    this.tagNameStack.includes(tagName)) {
                    while (this.currentNode !== this.rootNode) {
                        if (this.currentNode[PropertySymbol.tagName] === tagName) {
                            this.nodeStack.pop();
                            this.tagNameStack.pop();
                            this.currentNode = this.nodeStack[this.nodeStack.length - 1] || this.rootNode;
                            break;
                        }
                        this.nodeStack.pop();
                        this.tagNameStack.pop();
                        this.currentNode = this.nodeStack[this.nodeStack.length - 1] || this.rootNode;
                    }
                }
                else if (!this.isTemplateDocumentFragment &&
                    config?.permittedParents &&
                    !config.permittedParents.includes(parentLowerTagName)) {
                    // <thead>, <tbody> and <tfoot> are only allowed as children of <table>.
                    // <tr> is only allowed as a child of <table>, <thead>, <tbody> and <tfoot>.
                    // <tbody> should be added automatically when <tr> is added directly to the table.
                    if (!config.addPermittedParent ||
                        (HTMLElementConfig[config.addPermittedParent].permittedParents &&
                            !HTMLElementConfig[config.addPermittedParent].permittedParents.includes(parentLowerTagName)) ||
                        (HTMLElementConfig[config.addPermittedParent].permittedDescendants &&
                            !HTMLElementConfig[config.addPermittedParent].permittedDescendants.includes(lowerTagName))) {
                        this.readState = MarkupReadStateEnum.any;
                        return;
                    }
                    const permittedParent = this.rootDocument.createElement(config.addPermittedParent);
                    this.fastAppendElement(this.currentNode, permittedParent);
                    this.nodeStack.push(permittedParent);
                    this.tagNameStack.push(permittedParent[PropertySymbol.tagName]);
                    this.currentNode = permittedParent;
                }
                else {
                    break;
                }
            }
        }
        // Appends the new element to its parent
        if (this.documentStructure) {
            const { documentElement, head, body } = this.documentStructure.nodes;
            const level = this.documentStructure.level;
            // Raw text elements (e.g. <script>) should be appended after the raw text has been added as content to the element.
            // <html>, <head> and <body> are special elements with context constraints. They are already available in the document.
            if ((!config || config.contentModel !== HTMLElementConfigContentModelEnum.rawText) &&
                nextElement !== documentElement &&
                nextElement !== head &&
                nextElement !== body) {
                // When parser mode is "htmlDocument", any element added directly to the document or document element should be added to the body.
                if (documentElement &&
                    (this.currentNode === this.rootNode ||
                        this.currentNode === documentElement ||
                        (this.currentNode === head && level >= HTMLDocumentStructureLevelEnum.body))) {
                    if (level < HTMLDocumentStructureLevelEnum.body) {
                        this.documentStructure.level = HTMLDocumentStructureLevelEnum.afterBody;
                    }
                    this.fastAppendElement(body, nextElement);
                }
                else {
                    this.fastAppendElement(this.currentNode, nextElement);
                }
            }
        }
        else {
            this.fastAppendElement(this.currentNode, nextElement);
        }
        // Sets the new element as the current node.
        if (!this.documentStructure ||
            nextElement !== this.documentStructure.nodes.body ||
            this.documentStructure.level <= HTMLDocumentStructureLevelEnum.body) {
            this.currentNode = nextElement;
            this.nodeStack.push(nextElement);
            this.tagNameStack.push(tagName);
            if (this.documentStructure && nextElement === this.documentStructure.nodes.body) {
                this.documentStructure.level = HTMLDocumentStructureLevelEnum.afterBody;
            }
            // Check if the tag is a void element and should be closed immediately.
            // Elements in the SVG namespace can be self-closed (e.g. "/>").
            // "/>" will be ignored in the HTML namespace.
            if (config?.contentModel === HTMLElementConfigContentModelEnum.noDescendants ||
                (isSelfClosed && nextElement[PropertySymbol.namespaceURI] === NamespaceURI.svg)) {
                this.nodeStack.pop();
                this.tagNameStack.pop();
                this.currentNode = this.nodeStack[this.nodeStack.length - 1] || this.rootNode;
                this.readState = MarkupReadStateEnum.any;
            }
            else {
                // We will set the read state to "rawText" for raw text elements such as <script> and <style> elements.
                this.readState =
                    config?.contentModel === HTMLElementConfigContentModelEnum.rawText
                        ? MarkupReadStateEnum.rawTextElement
                        : MarkupReadStateEnum.any;
            }
        }
        else {
            this.readState = MarkupReadStateEnum.any;
        }
    }
    /**
     * Parses end tag.
     *
     * @param tagName Tag name.
     */
    parseEndTag(tagName) {
        // SVG elements are case-sensitive.
        const name = this.currentNode[PropertySymbol.namespaceURI] === NamespaceURI.html
            ? StringUtility.asciiUpperCase(tagName)
            : SVGElementConfig[StringUtility.asciiLowerCase(tagName)]?.localName || tagName;
        const stackLen = this.tagNameStack.length;
        if (stackLen > 0 && this.tagNameStack[stackLen - 1] === name) {
            this.nodeStack.pop();
            this.tagNameStack.pop();
            this.currentNode = this.nodeStack[stackLen - 2] || this.rootNode;
            return;
        }
        const index = this.tagNameStack.lastIndexOf(name);
        // We close all tags up until the first tag that matches the end tag.
        if (index !== -1) {
            this.nodeStack.length = index;
            this.tagNameStack.length = index;
            this.currentNode = this.nodeStack[index - 1] || this.rootNode;
        }
    }
    /**
     * Parses comment.
     *
     * @param comment Comment.
     */
    parseComment(comment) {
        const commentNode = this.rootDocument.createComment(comment);
        if (this.documentStructure) {
            const level = this.documentStructure.level;
            const { documentElement, head, body } = this.documentStructure.nodes;
            // We need to add the comment node to the correct position in the document.
            let beforeNode = null;
            if (this.currentNode === this.rootNode && level === HTMLDocumentStructureLevelEnum.root) {
                beforeNode = documentElement;
            }
            else if (this.currentNode === documentElement &&
                level === HTMLDocumentStructureLevelEnum.documentElement) {
                beforeNode = head;
            }
            else if (this.currentNode === documentElement &&
                level === HTMLDocumentStructureLevelEnum.head) {
                beforeNode = body;
            }
            this.currentNode[PropertySymbol.insertBefore](commentNode, beforeNode, true);
        }
        else {
            this.currentNode[PropertySymbol.appendChild](commentNode, true);
        }
        this.readState = MarkupReadStateEnum.any;
    }
    /**
     * Parses document type.
     *
     * @param text Text.
     */
    parseDocumentType(text) {
        const decodedText = XMLEncodeUtility.decodeHTMLEntities(text);
        if (this.documentStructure) {
            let { doctype } = this.documentStructure.nodes;
            const documentType = this.getDocumentType(decodedText);
            // Document type nodes are only allowed at the beginning of the document.
            if (documentType) {
                if (this.currentNode === this.rootNode &&
                    this.documentStructure.level === HTMLDocumentStructureLevelEnum.root) {
                    if (doctype) {
                        doctype[PropertySymbol.name] = documentType.name;
                        doctype[PropertySymbol.publicId] = documentType.publicId;
                        doctype[PropertySymbol.systemId] = documentType.systemId;
                    }
                    else {
                        doctype = this.rootNode.implementation.createDocumentType(documentType.name, documentType.publicId, documentType.systemId);
                        this.rootNode.insertBefore(doctype, this.rootNode.documentElement);
                    }
                    this.documentStructure.level = HTMLDocumentStructureLevelEnum.doctype;
                }
            }
            else {
                this.parseComment(decodedText);
            }
        }
        else {
            // Document type nodes are only allowed at the beginning of the document.
            if (!this.getDocumentType(decodedText)) {
                this.parseComment(decodedText);
            }
        }
        this.readState = MarkupReadStateEnum.any;
    }
    /**
     * Parses raw text content for elements such as <script> and <style>.
     *
     * @param tagName End tag name.
     * @param text Text.
     */
    parseRawTextElementContent(tagName, text) {
        const upperTagName = StringUtility.asciiUpperCase(tagName);
        if (upperTagName !== this.currentNode[PropertySymbol.tagName]) {
            return;
        }
        // Scripts are not allowed to be executed when they are parsed using innerHTML, outerHTML, replaceWith() etc.
        // However, they are allowed to be executed when document.write() is used.
        // See: https://developer.mozilla.org/en-US/docs/Web/API/HTMLScriptElement
        if (upperTagName === 'SCRIPT') {
            this.currentNode[PropertySymbol.disableEvaluation] =
                !this.evaluateScripts;
        }
        else if (upperTagName === 'LINK') {
            // An assumption that the same rule should be applied for the HTMLLinkElement is made here.
            this.currentNode[PropertySymbol.disableEvaluation] = !this.evaluateScripts;
        }
        // Plain text elements such as <script> and <style> should only contain text.
        // Plain text elements should not decode entities. See #1564.
        this.currentNode[PropertySymbol.appendChild](this.rootDocument.createTextNode(text), true);
        const rawTextElement = this.currentNode;
        this.nodeStack.pop();
        this.tagNameStack.pop();
        this.currentNode = this.nodeStack[this.nodeStack.length - 1] || this.rootNode;
        this.readState = MarkupReadStateEnum.any;
        // Appends the raw text element to its parent.
        if (this.documentStructure) {
            const { documentElement, body } = this.documentStructure.nodes;
            // When parser mode is "htmlDocument", any element added directly to the document or document element should be added to the body.
            if (documentElement &&
                (this.currentNode === this.rootNode || this.currentNode === documentElement)) {
                body[PropertySymbol.appendChild](rawTextElement, true);
            }
            else {
                this.currentNode[PropertySymbol.appendChild](rawTextElement, true);
            }
        }
        else {
            this.currentNode[PropertySymbol.appendChild](rawTextElement, true);
        }
    }
    /**
     * Creates an element or returns a reference to it.
     *
     * @param tagName Tag name.
     * @param hasUpper
     */
    getStartTagElement(tagName, hasUpper = true) {
        const lowerTagName = hasUpper ? StringUtility.asciiLowerCase(tagName) : tagName;
        // NamespaceURI is inherited from the parent element.
        const namespaceURI = this.currentNode[PropertySymbol.namespaceURI];
        // NamespaceURI should be SVG when the tag name is "svg" (even in XML mode).
        if (lowerTagName === 'svg') {
            return this.rootDocument.createElementNS(NamespaceURI.svg, 'svg');
        }
        if (namespaceURI === NamespaceURI.svg) {
            return this.rootDocument.createElementNS(NamespaceURI.svg, SVGElementConfig[lowerTagName]?.localName || tagName);
        }
        if (this.documentStructure) {
            switch (lowerTagName) {
                case 'html':
                    if (this.documentStructure.level < HTMLDocumentStructureLevelEnum.documentElement) {
                        this.documentStructure.level = HTMLDocumentStructureLevelEnum.documentElement;
                    }
                    return this.documentStructure.nodes.documentElement ?? null;
                case 'head':
                    if (this.documentStructure.level < HTMLDocumentStructureLevelEnum.head) {
                        this.documentStructure.level = HTMLDocumentStructureLevelEnum.head;
                    }
                    else if (this.documentStructure.level === HTMLDocumentStructureLevelEnum.head) {
                        this.documentStructure.level = HTMLDocumentStructureLevelEnum.additionalHeadWithoutBody;
                    }
                    return this.documentStructure.nodes.head ?? null;
                case 'body':
                    if (this.documentStructure.level < HTMLDocumentStructureLevelEnum.body) {
                        this.documentStructure.level = HTMLDocumentStructureLevelEnum.body;
                    }
                    return this.documentStructure.nodes.body ?? null;
            }
        }
        else if (lowerTagName === 'html' || lowerTagName === 'head' || lowerTagName === 'body') {
            return null;
        }
        return this.rootDocument.createElement(lowerTagName);
    }
    /**
     * Returns document type.
     *
     * @param value Value.
     * @returns Document type.
     */
    getDocumentType(value) {
        if (!value.toUpperCase().startsWith('DOCTYPE')) {
            return null;
        }
        const docTypeSplit = value.split(SPACE_REGEXP);
        if (docTypeSplit.length <= 1) {
            return null;
        }
        const docTypeString = docTypeSplit.slice(1).join(' ');
        const attributes = [];
        const attributeRegExp = new RegExp(DOCUMENT_TYPE_ATTRIBUTE_REGEXP, 'gm');
        const isPublic = docTypeString.toUpperCase().includes('PUBLIC');
        let attributeMatch;
        while ((attributeMatch = attributeRegExp.exec(docTypeString))) {
            attributes.push(attributeMatch[1]);
        }
        const publicId = isPublic ? attributes[0] || '' : '';
        const systemId = isPublic ? attributes[1] || '' : attributes[0] || '';
        return {
            name: docTypeSplit[1].toLowerCase(),
            publicId,
            systemId
        };
    }
}
//# sourceMappingURL=HTMLParser.js.map