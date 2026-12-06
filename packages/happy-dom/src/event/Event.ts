import type IEventInit from './IEventInit.js';
import * as PropertySymbol from '../PropertySymbol.js';
import type Node from '../nodes/node/Node.js';
import type BrowserWindow from '../window/BrowserWindow.js';
import type ShadowRoot from '../nodes/shadow-root/ShadowRoot.js';
import type EventTarget from './EventTarget.js';
import NodeTypeEnum from '../nodes/node/NodeTypeEnum.js';
import EventPhaseEnum from './EventPhaseEnum.js';
import type Document from '../nodes/document/Document.js';

/**
 * Event.
 */
export default class Event {
	public static NONE = EventPhaseEnum.none;
	public static CAPTURING_PHASE = EventPhaseEnum.capturing;
	public static AT_TARGET = EventPhaseEnum.atTarget;
	public static BUBBLING_PHASE = EventPhaseEnum.bubbling;

	public declare NONE: EventPhaseEnum;
	public declare CAPTURING_PHASE: EventPhaseEnum;
	public declare AT_TARGET: EventPhaseEnum;
	public declare BUBBLING_PHASE: EventPhaseEnum;

	public declare [PropertySymbol.composed]: boolean;
	public declare [PropertySymbol.bubbles]: boolean;
	public declare [PropertySymbol.cancelable]: boolean;
	public declare [PropertySymbol.defaultPrevented]: boolean;
	public [PropertySymbol.eventPhase] = EventPhaseEnum.none;
	public [PropertySymbol.timeStamp] = performance.now();
	public [PropertySymbol.type]: string;

	public [PropertySymbol.dispatching] = false;
	public declare [PropertySymbol.immediatePropagationStopped]: boolean;
	public declare [PropertySymbol.propagationStopped]: boolean;
	public [PropertySymbol.target]: EventTarget | null = null;
	public [PropertySymbol.currentTarget]: EventTarget | null = null;
	public declare [PropertySymbol.isInPassiveEventListener]: boolean;

	// Snapshot of the propagation path, set by EventTarget while the event is dispatched, as the path must not change when listeners move nodes.
	public declare [PropertySymbol.composedPath]: EventTarget[] | null | undefined;

	/**
	 * Constructor.
	 *
	 * @param type Event type.
	 * @param [eventInit] Event init.
	 */
	constructor(type: string, eventInit: IEventInit | null = null) {
		this[PropertySymbol.type] = type;
		if (eventInit) {
			if (eventInit.bubbles) {
				this[PropertySymbol.bubbles] = true;
			}
			if (eventInit.cancelable) {
				this[PropertySymbol.cancelable] = true;
			}
			if (eventInit.composed) {
				this[PropertySymbol.composed] = true;
			}
		}
	}

	/**
	 * Returns composed.
	 *
	 * @returns Composed.
	 */
	public get composed(): boolean {
		return this[PropertySymbol.composed];
	}

	/**
	 * Returns bubbles.
	 *
	 * @returns Bubbles.
	 */
	public get bubbles(): boolean {
		return this[PropertySymbol.bubbles];
	}

	/**
	 * Returns cancelable.
	 *
	 * @returns Cancelable.
	 */
	public get cancelable(): boolean {
		return this[PropertySymbol.cancelable];
	}

	/**
	 * Returns defaultPrevented.
	 *
	 * @returns Default prevented.
	 */
	public get defaultPrevented(): boolean {
		return this[PropertySymbol.defaultPrevented];
	}

	/**
	 * Returns eventPhase.
	 *
	 * @returns Event phase.
	 */
	public get eventPhase(): EventPhaseEnum {
		return this[PropertySymbol.eventPhase];
	}

	/**
	 * Returns timeStamp.
	 *
	 * @returns Time stamp.
	 */
	public get timeStamp(): number {
		return this[PropertySymbol.timeStamp];
	}

	/**
	 * Returns type.
	 *
	 * @returns Type.
	 */
	public get type(): string {
		return this[PropertySymbol.type];
	}

	/**
	 * Returns target.
	 *
	 * @returns Target.
	 */
	public get target(): EventTarget {
		return this[PropertySymbol.target]!;
	}

	/**
	 * Returns target.
	 *
	 * @returns Target.
	 */
	public get currentTarget(): EventTarget {
		return this[PropertySymbol.currentTarget]!;
	}

	/**
	 * Returns "true" if propagation has been stopped.
	 *
	 * @returns "true" if propagation has been stopped.
	 */
	public get cancelBubble(): boolean {
		return this[PropertySymbol.propagationStopped];
	}

	/**
	 * Returns composed path.
	 *
	 * During dispatch, the path is the one from when the dispatch began, even if listeners move nodes.
	 *
	 * @see https://dom.spec.whatwg.org/#dom-event-composedpath
	 * @returns Composed path.
	 */
	public composedPath(): EventTarget[] {
		const dispatchPath = this[PropertySymbol.composedPath];
		if (dispatchPath) {
			// A copy, as the dispatch path array is reused by EventTarget.
			return dispatchPath.slice();
		}

		if (!this[PropertySymbol.target]) {
			return [];
		}

		const composedPath: EventTarget[] = [];
		let eventTarget: Node | ShadowRoot | BrowserWindow | null = <Node | ShadowRoot>(
			this[PropertySymbol.target]
		);

		while (eventTarget) {
			composedPath.push(eventTarget);

			const parent: Node | null = (<Node>(<unknown>eventTarget))[PropertySymbol.parentNode];
			if (parent) {
				eventTarget = parent;
			} else if (
				this[PropertySymbol.composed] &&
				(<Node>eventTarget)[PropertySymbol.nodeType] === NodeTypeEnum.documentFragmentNode &&
				(<ShadowRoot>eventTarget)[PropertySymbol.host]
			) {
				eventTarget = (<ShadowRoot>eventTarget)[PropertySymbol.host];
			} else if (
				(<Node>eventTarget)[PropertySymbol.nodeType] === NodeTypeEnum.documentNode &&
				// The "load" event is a special case. It should not bubble up to the window.
				this[PropertySymbol.type] !== 'load'
			) {
				eventTarget = (<Document>(<unknown>eventTarget))[PropertySymbol.window];
			} else {
				break;
			}
		}

		return composedPath;
	}

	/**
	 * Init event.
	 *
	 * @deprecated
	 * @param type Type.
	 * @param [bubbles=false] "true" if it bubbles.
	 * @param [cancelable=false] "true" if it cancelable.
	 */
	public initEvent(type: string, bubbles = false, cancelable = false): void {
		this[PropertySymbol.type] = type;
		this[PropertySymbol.bubbles] = bubbles;
		this[PropertySymbol.cancelable] = cancelable;
		this[PropertySymbol.propagationStopped] = false;
		this[PropertySymbol.immediatePropagationStopped] = false;
		this[PropertySymbol.defaultPrevented] = false;
	}

	/**
	 * Prevents default.
	 */
	public preventDefault(): void {
		if (!this[PropertySymbol.isInPassiveEventListener] && this.cancelable) {
			this[PropertySymbol.defaultPrevented] = true;
		}
	}

	/**
	 * Stops immediate propagation.
	 */
	public stopImmediatePropagation(): void {
		this[PropertySymbol.immediatePropagationStopped] = true;
	}

	/**
	 * Stops propagation.
	 */
	public stopPropagation(): void {
		this[PropertySymbol.propagationStopped] = true;
	}
}

Event.prototype.NONE = Event.NONE;
Event.prototype.CAPTURING_PHASE = Event.CAPTURING_PHASE;
Event.prototype.AT_TARGET = Event.AT_TARGET;
Event.prototype.BUBBLING_PHASE = Event.BUBBLING_PHASE;
Event.prototype[PropertySymbol.composed] = false;
Event.prototype[PropertySymbol.bubbles] = false;
Event.prototype[PropertySymbol.cancelable] = false;
Event.prototype[PropertySymbol.defaultPrevented] = false;
Event.prototype[PropertySymbol.immediatePropagationStopped] = false;
Event.prototype[PropertySymbol.propagationStopped] = false;
Event.prototype[PropertySymbol.isInPassiveEventListener] = false;
