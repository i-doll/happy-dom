import type CSSPropertyManager from '../../css/declaration/property-manager/CSSPropertyManager.js';
import type ICachedResult from './ICachedResult.js';
export default interface ICachedComputedStyleResult extends ICachedResult {
    result: CSSPropertyManager | null;
    inherited?: {
        [k: string]: {
            value: string;
            important: boolean;
        };
    } | null;
    cssVariables?: {
        [k: string]: string;
    } | null;
}
//# sourceMappingURL=ICachedComputedStyleResult.d.ts.map