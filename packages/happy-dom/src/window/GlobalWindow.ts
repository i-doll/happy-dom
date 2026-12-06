import * as PropertySymbol from '../PropertySymbol.js';
import Window from './Window.js';
import { Buffer } from 'buffer';

/**
 * Browser window.
 *
 * Reference:
 * https://developer.mozilla.org/en-US/docs/Web/API/Window.
 */
export default class GlobalWindow extends Window {
	// Node.js Globals (defined on GlobalWindow.prototype below to avoid per-instance writes)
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
		// Do nothing
	}
}

Object.defineProperties(GlobalWindow.prototype, {
	Array: { value: globalThis.Array, writable: true, enumerable: true, configurable: true },
	ArrayBuffer: {
		value: globalThis.ArrayBuffer,
		writable: true,
		enumerable: true,
		configurable: true
	},
	Boolean: { value: globalThis.Boolean, writable: true, enumerable: true, configurable: true },
	Buffer: { value: Buffer, writable: true, enumerable: true, configurable: true },
	DataView: { value: globalThis.DataView, writable: true, enumerable: true, configurable: true },
	Date: { value: globalThis.Date, writable: true, enumerable: true, configurable: true },
	Error: { value: globalThis.Error, writable: true, enumerable: true, configurable: true },
	EvalError: { value: globalThis.EvalError, writable: true, enumerable: true, configurable: true },
	Float32Array: {
		value: globalThis.Float32Array,
		writable: true,
		enumerable: true,
		configurable: true
	},
	Float64Array: {
		value: globalThis.Float64Array,
		writable: true,
		enumerable: true,
		configurable: true
	},
	Function: { value: globalThis.Function, writable: true, enumerable: true, configurable: true },
	Infinity: { value: globalThis.Infinity, writable: true, enumerable: true, configurable: true },
	Int16Array: {
		value: globalThis.Int16Array,
		writable: true,
		enumerable: true,
		configurable: true
	},
	Int32Array: {
		value: globalThis.Int32Array,
		writable: true,
		enumerable: true,
		configurable: true
	},
	Int8Array: { value: globalThis.Int8Array, writable: true, enumerable: true, configurable: true },
	Intl: { value: globalThis.Intl, writable: true, enumerable: true, configurable: true },
	JSON: { value: globalThis.JSON, writable: true, enumerable: true, configurable: true },
	Map: { value: globalThis.Map, writable: true, enumerable: true, configurable: true },
	Math: { value: globalThis.Math, writable: true, enumerable: true, configurable: true },
	NaN: { value: globalThis.NaN, writable: true, enumerable: true, configurable: true },
	Number: { value: globalThis.Number, writable: true, enumerable: true, configurable: true },
	Object: { value: globalThis.Object, writable: true, enumerable: true, configurable: true },
	Promise: { value: globalThis.Promise, writable: true, enumerable: true, configurable: true },
	RangeError: {
		value: globalThis.RangeError,
		writable: true,
		enumerable: true,
		configurable: true
	},
	ReferenceError: {
		value: globalThis.ReferenceError,
		writable: true,
		enumerable: true,
		configurable: true
	},
	RegExp: { value: globalThis.RegExp, writable: true, enumerable: true, configurable: true },
	Reflect: { value: globalThis.Reflect, writable: true, enumerable: true, configurable: true },
	Set: { value: globalThis.Set, writable: true, enumerable: true, configurable: true },
	String: { value: globalThis.String, writable: true, enumerable: true, configurable: true },
	Symbol: { value: globalThis.Symbol, writable: true, enumerable: true, configurable: true },
	SyntaxError: {
		value: globalThis.SyntaxError,
		writable: true,
		enumerable: true,
		configurable: true
	},
	TypeError: { value: globalThis.TypeError, writable: true, enumerable: true, configurable: true },
	URIError: { value: globalThis.URIError, writable: true, enumerable: true, configurable: true },
	Uint16Array: {
		value: globalThis.Uint16Array,
		writable: true,
		enumerable: true,
		configurable: true
	},
	Uint32Array: {
		value: globalThis.Uint32Array,
		writable: true,
		enumerable: true,
		configurable: true
	},
	Uint8Array: {
		value: globalThis.Uint8Array,
		writable: true,
		enumerable: true,
		configurable: true
	},
	Uint8ClampedArray: {
		value: globalThis.Uint8ClampedArray,
		writable: true,
		enumerable: true,
		configurable: true
	},
	WeakMap: { value: globalThis.WeakMap, writable: true, enumerable: true, configurable: true },
	WeakSet: { value: globalThis.WeakSet, writable: true, enumerable: true, configurable: true },
	decodeURI: { value: globalThis.decodeURI, writable: true, enumerable: true, configurable: true },
	decodeURIComponent: {
		value: globalThis.decodeURIComponent,
		writable: true,
		enumerable: true,
		configurable: true
	},
	encodeURI: { value: globalThis.encodeURI, writable: true, enumerable: true, configurable: true },
	encodeURIComponent: {
		value: globalThis.encodeURIComponent,
		writable: true,
		enumerable: true,
		configurable: true
	},
	eval: { value: globalThis.eval, writable: true, enumerable: true, configurable: true },
	escape: { value: globalThis.escape, writable: true, enumerable: true, configurable: true },
	global: { value: globalThis, writable: true, enumerable: true, configurable: true },
	GLOBAL: { value: globalThis, writable: true, enumerable: true, configurable: true },
	root: { value: globalThis, writable: true, enumerable: true, configurable: true },
	isFinite: { value: globalThis.isFinite, writable: true, enumerable: true, configurable: true },
	isNaN: { value: globalThis.isNaN, writable: true, enumerable: true, configurable: true },
	parseFloat: {
		value: globalThis.parseFloat,
		writable: true,
		enumerable: true,
		configurable: true
	},
	parseInt: { value: globalThis.parseInt, writable: true, enumerable: true, configurable: true },
	undefined: { value: globalThis.undefined, writable: true, enumerable: true, configurable: true },
	unescape: { value: globalThis.unescape, writable: true, enumerable: true, configurable: true }
});
