import * as PropertySymbol from '../PropertySymbol.js';
import Window from './Window.js';
import { Buffer } from 'buffer';

const GLOBAL_WINDOW_GLOBALS: Record<string, unknown> = {
	Array: globalThis.Array,
	ArrayBuffer: globalThis.ArrayBuffer,
	Boolean: globalThis.Boolean,
	Buffer,
	DataView: globalThis.DataView,
	Date: globalThis.Date,
	Error: globalThis.Error,
	EvalError: globalThis.EvalError,
	Float32Array: globalThis.Float32Array,
	Float64Array: globalThis.Float64Array,
	Function: globalThis.Function,
	Infinity: globalThis.Infinity,
	Int16Array: globalThis.Int16Array,
	Int32Array: globalThis.Int32Array,
	Int8Array: globalThis.Int8Array,
	Intl: globalThis.Intl,
	JSON: globalThis.JSON,
	Map: globalThis.Map,
	Math: globalThis.Math,
	NaN: globalThis.NaN,
	Number: globalThis.Number,
	Object: globalThis.Object,
	Promise: globalThis.Promise,
	RangeError: globalThis.RangeError,
	ReferenceError: globalThis.ReferenceError,
	RegExp: globalThis.RegExp,
	Reflect: globalThis.Reflect,
	Set: globalThis.Set,
	String: globalThis.String,
	Symbol: globalThis.Symbol,
	SyntaxError: globalThis.SyntaxError,
	TypeError: globalThis.TypeError,
	URIError: globalThis.URIError,
	Uint16Array: globalThis.Uint16Array,
	Uint32Array: globalThis.Uint32Array,
	Uint8Array: globalThis.Uint8Array,
	Uint8ClampedArray: globalThis.Uint8ClampedArray,
	WeakMap: globalThis.WeakMap,
	WeakSet: globalThis.WeakSet,
	decodeURI: globalThis.decodeURI,
	decodeURIComponent: globalThis.decodeURIComponent,
	encodeURI: globalThis.encodeURI,
	encodeURIComponent: globalThis.encodeURIComponent,
	eval: globalThis.eval,
	escape: globalThis.escape,
	global: globalThis,
	GLOBAL: globalThis,
	root: globalThis,
	isFinite: globalThis.isFinite,
	isNaN: globalThis.isNaN,
	parseFloat: globalThis.parseFloat,
	parseInt: globalThis.parseInt,
	undefined: globalThis.undefined,
	unescape: globalThis.unescape
};

/**
 * Browser window.
 *
 * Reference:
 * https://developer.mozilla.org/en-US/docs/Web/API/Window.
 */
export default class GlobalWindow extends Window {
	// Node.js Globals
	public declare Array: typeof Array;
	public declare ArrayBuffer: typeof ArrayBuffer;
	public declare Boolean: typeof Boolean;
	public declare Buffer: typeof Buffer;
	public declare DataView: typeof DataView;
	public declare Date: typeof Date;
	public declare Error: typeof Error;
	public declare EvalError: typeof EvalError;
	public declare Float32Array: typeof Float32Array;
	public declare Float64Array: typeof Float64Array;
	public declare Function: typeof Function;
	public declare Infinity: typeof Infinity;
	public declare Int16Array: typeof Int16Array;
	public declare Int32Array: typeof Int32Array;
	public declare Int8Array: typeof Int8Array;
	public declare Intl: typeof Intl;
	public declare JSON: typeof JSON;
	public declare Map: MapConstructor;
	public declare Math: typeof Math;
	public declare NaN: typeof NaN;
	public declare Number: typeof Number;
	public declare Object: typeof Object;
	public declare Promise: typeof Promise;
	public declare RangeError: typeof RangeError;
	public declare ReferenceError: typeof ReferenceError;
	public declare RegExp: typeof RegExp;
	public declare Set: SetConstructor;
	public declare String: typeof String;
	public declare Symbol: Function;
	public declare SyntaxError: typeof SyntaxError;
	public declare TypeError: typeof TypeError;
	public declare URIError: typeof URIError;
	public declare Uint16Array: typeof Uint16Array;
	public declare Uint32Array: typeof Uint32Array;
	public declare Uint8Array: typeof Uint8Array;
	public declare Uint8ClampedArray: typeof Uint8ClampedArray;
	public declare WeakMap: WeakMapConstructor;
	public declare WeakSet: WeakSetConstructor;
	public declare decodeURI: typeof decodeURI;
	public declare decodeURIComponent: typeof decodeURIComponent;
	public declare encodeURI: typeof encodeURI;
	public declare encodeURIComponent: typeof encodeURIComponent;
	public declare eval: typeof eval;
	/**
	 * @deprecated
	 */
	public declare escape: (str: string) => string;
	public declare global: typeof globalThis;
	public declare isFinite: typeof isFinite;
	public declare isNaN: typeof isNaN;
	public declare parseFloat: typeof parseFloat;
	public declare parseInt: typeof parseInt;
	public declare undefined: typeof undefined;
	/**
	 * @deprecated
	 */
	public declare unescape: (str: string) => string;

	/**
	 * @override
	 */
	public override [PropertySymbol.evaluateScript](
		code: string,
		options?: { filename?: string }
	): any {
		if (options?.filename) {
			return this.eval(`${code}\n//# sourceURL=${options.filename}`);
		}
		return this.eval(code);
	}

	/**
	 * @override
	 */
	protected override [PropertySymbol.setupVMContext](): void {
		Object.assign(this, GLOBAL_WINDOW_GLOBALS);
	}
}
