const ASCII_LOWER_CASE_CACHE = new Map();
const ASCII_UPPER_CASE_CACHE = new Map();
const MAX_CACHE_SIZE = 4096;
/**
 * String utility.
 */
export default class StringUtility {
    /**
     * ASCII lowercase.
     *
     * @see https://infra.spec.whatwg.org/#ascii-lowercase
     * @param text Text.
     * @returns Lowercase text.
     */
    static asciiLowerCase(text) {
        const cached = ASCII_LOWER_CASE_CACHE.get(text);
        if (cached !== undefined) {
            return cached;
        }
        let hasUpper = false;
        const len = text.length;
        for (let i = 0; i < len; i++) {
            const c = text.charCodeAt(i);
            if (c >= 65 && c <= 90) {
                hasUpper = true;
                break;
            }
        }
        let newText = text;
        if (hasUpper) {
            let out = '';
            let last = 0;
            for (let i = 0; i < len; i++) {
                const c = text.charCodeAt(i);
                if (c >= 65 && c <= 90) {
                    if (i > last) {
                        out += text.slice(last, i);
                    }
                    out += String.fromCharCode(c + 32);
                    last = i + 1;
                }
            }
            newText = last < len ? out + text.slice(last) : out;
        }
        if (ASCII_LOWER_CASE_CACHE.size < MAX_CACHE_SIZE) {
            ASCII_LOWER_CASE_CACHE.set(text, newText);
        }
        return newText;
    }
    /**
     * ASCII uppercase.
     *
     * @see https://infra.spec.whatwg.org/#ascii-uppercase
     * @param text Text.
     * @returns Uppercase text.
     */
    static asciiUpperCase(text) {
        const cached = ASCII_UPPER_CASE_CACHE.get(text);
        if (cached !== undefined) {
            return cached;
        }
        let hasLower = false;
        const len = text.length;
        for (let i = 0; i < len; i++) {
            const c = text.charCodeAt(i);
            if (c >= 97 && c <= 122) {
                hasLower = true;
                break;
            }
        }
        let newText = text;
        if (hasLower) {
            let out = '';
            let last = 0;
            for (let i = 0; i < len; i++) {
                const c = text.charCodeAt(i);
                if (c >= 97 && c <= 122) {
                    if (i > last) {
                        out += text.slice(last, i);
                    }
                    out += String.fromCharCode(c - 32);
                    last = i + 1;
                }
            }
            newText = last < len ? out + text.slice(last) : out;
        }
        if (ASCII_UPPER_CASE_CACHE.size < MAX_CACHE_SIZE) {
            ASCII_UPPER_CASE_CACHE.set(text, newText);
        }
        return newText;
    }
}
//# sourceMappingURL=StringUtility.js.map