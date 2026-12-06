import { decodeHTML, decodeHTMLAttribute, decodeXML, escapeText } from 'entities';
/**
 * Pre-compiled RegExp patterns for encoding/decoding.
 * Using pre-compiled patterns avoids RegExp compilation on each call.
 */
// Encoding patterns
const ENCODE_XML_ATTR_REGEXP = /[&"<>\t\n\r]/g;
// Decoding patterns
const DECODE_TEXT_CONTENT_REGEXP = /&(?:nbsp|lt|gt|amp);/g;
// Encoding lookup tables
const ENCODE_XML_ATTR_MAP = {
    '&': '&amp;',
    '"': '&quot;',
    '<': '&lt;',
    '>': '&gt;',
    '\t': '&#x9;',
    '\n': '&#xA;',
    '\r': '&#xD;'
};
// Decoding lookup tables
const DECODE_TEXT_CONTENT_MAP = {
    '&nbsp;': String.fromCharCode(160),
    '&lt;': '<',
    '&gt;': '>',
    '&amp;': '&'
};
/**
 * Utility for encoding.
 */
export default class XMLEncodeUtility {
    /**
     * Encodes attribute value.
     *
     * @param value Value.
     * @returns Escaped value.
     */
    static encodeXMLAttributeValue(value) {
        if (value === null) {
            return '';
        }
        if (value.length === 0) {
            return value;
        }
        for (let i = 0, len = value.length; i < len; i++) {
            const c = value.charCodeAt(i);
            if (c === 38 || c === 34 || c === 60 || c === 62 || c === 9 || c === 10 || c === 13) {
                return value.replace(ENCODE_XML_ATTR_REGEXP, (char) => ENCODE_XML_ATTR_MAP[char]);
            }
        }
        return value;
    }
    /**
     * Decodes attribute value.
     *
     * Uses the 'entities' library for comprehensive XML character reference support.
     *
     * @param value Value.
     * @returns Decoded value.
     */
    static decodeXMLAttributeValue(value) {
        if (value === null) {
            return '';
        }
        if (value.indexOf('&') === -1) {
            return value;
        }
        return decodeXML(value);
    }
    /**
     * Encodes attribute value.
     *
     * @param value Value.
     * @returns Escaped value.
     */
    static encodeHTMLAttributeValue(value) {
        if (value === null) {
            return '';
        }
        const len = value.length;
        let i = 0;
        for (; i < len; i++) {
            const c = value.charCodeAt(i);
            if (c === 38 || c === 34) {
                break;
            }
        }
        if (i === len) {
            return value;
        }
        let out = value.slice(0, i);
        let last = i;
        for (; i < len; i++) {
            const c = value.charCodeAt(i);
            if (c === 38) {
                if (i > last) {
                    out += value.slice(last, i);
                }
                out += '&amp;';
                last = i + 1;
            }
            else if (c === 34) {
                if (i > last) {
                    out += value.slice(last, i);
                }
                out += '&quot;';
                last = i + 1;
            }
        }
        if (last < len) {
            out += value.slice(last);
        }
        return out;
    }
    /**
     * Decodes attribute value.
     *
     * Uses the 'entities' library for comprehensive HTML5 character reference support,
     * including named entities, decimal numeric references (&#34;), and
     * hexadecimal numeric references (&#x22;).
     *
     * @param value Value.
     * @returns Decoded value.
     */
    static decodeHTMLAttributeValue(value) {
        if (value === null) {
            return '';
        }
        if (value.indexOf('&') === -1) {
            return value;
        }
        return decodeHTMLAttribute(value);
    }
    /**
     * Encodes text content.
     *
     * Uses the 'entities' library which follows the WHATWG HTML serialization spec.
     * Encodes &, <, >, and non-breaking space.
     *
     * @param text Value.
     * @returns Escaped value.
     */
    static encodeTextContent(text) {
        if (text === null) {
            return '';
        }
        for (let i = 0, len = text.length; i < len; i++) {
            const c = text.charCodeAt(i);
            if (c === 38 || c === 60 || c === 62 || c === 160) {
                return escapeText(text);
            }
        }
        return text;
    }
    /**
     * Decodes text content.
     *
     * @param text Value.
     * @returns Decoded value.
     */
    static decodeTextContent(text) {
        if (text === null) {
            return '';
        }
        if (text.indexOf('&') === -1) {
            return text;
        }
        return text.replace(DECODE_TEXT_CONTENT_REGEXP, (entity) => DECODE_TEXT_CONTENT_MAP[entity]);
    }
    /**
     * Decodes HTML entities.
     *
     * Uses the 'entities' library for comprehensive HTML5 named character reference support.
     *
     * @param value Value.
     * @returns Decoded value.
     */
    static decodeHTMLEntities(value) {
        if (value === null) {
            return '';
        }
        if (value.indexOf('&') === -1) {
            return value;
        }
        return decodeHTML(value);
    }
    /**
     * Decodes XML entities.
     *
     * Uses the 'entities' library for comprehensive XML character reference support,
     * including named entities and numeric references.
     *
     * @param value Value.
     * @returns Decoded value.
     */
    static decodeXMLEntities(value) {
        if (value === null) {
            return '';
        }
        if (value.indexOf('&') === -1) {
            return value;
        }
        return decodeXML(value);
    }
}
//# sourceMappingURL=XMLEncodeUtility.js.map