import * as PropertySymbol from '../PropertySymbol.js';
import Event from './Event.js';
import EventPhaseEnum from './EventPhaseEnum.js';
import WindowBrowserContext from '../window/WindowBrowserContext.js';
import BrowserErrorCaptureEnum from '../browser/enums/BrowserErrorCaptureEnum.js';
const DISPATCH_PATH_POOL = [];
let dispatchPathInUse = false;
/**
 * Fills targetPath with the composed propagation path of event without allocating an array when pooled.
 * @param event
 * @param out
 */
function fillComposedPath(event, out) {
    let current = event[PropertySymbol.target];
    const composed = event[PropertySymbol.composed];
    const eventType = event[PropertySymbol.type];
    while (current) {
        out.push(current);
        const parent = current[PropertySymbol.parentNode];
        if (parent) {
            current = parent;
        }
        else if (composed &&
            current[PropertySymbol.nodeType] === 11 &&
            current[PropertySymbol.host]) {
            current = current[PropertySymbol.host];
        }
        else if (current[PropertySymbol.nodeType] === 9 && eventType !== 'load') {
            current = current[PropertySymbol.window];
        }
        else {
            break;
        }
    }
}
/**
 * Calls dispatch event listeners on target (module-level to avoid V8 #private brand checks).
 * @param target
 * @param event
 */
function callDispatchEventListeners(target, event) {
    const isCapturing = event[PropertySymbol.eventPhase] === EventPhaseEnum.capturing;
    const eventType = event[PropertySymbol.type];
    const allListeners = target[PropertySymbol.listenersMap];
    const listenersMap = allListeners
        ? isCapturing
            ? allListeners.capturing
            : allListeners.bubbling
        : null;
    const rawListeners = listenersMap ? listenersMap.get(eventType) : undefined;
    const hasRawListeners = rawListeners !== undefined && rawListeners.length > 0;
    // Fast exit for capturing phase when there are no listeners
    if (isCapturing && !hasRawListeners) {
        return;
    }
    const window = target[PropertySymbol.window];
    let browserSettings = undefined;
    if (hasRawListeners) {
        browserSettings = window
            ? window[PropertySymbol.browserSettings] || new WindowBrowserContext(window).getSettings()
            : null;
        const rawOptions = (isCapturing
            ? target[PropertySymbol.listenerOptionsMap].capturing
            : target[PropertySymbol.listenerOptionsMap].bubbling).get(eventType);
        const useTryCatch = window &&
            (target !== window || eventType !== 'error') &&
            !browserSettings?.disableErrorCapturing &&
            browserSettings?.errorCapture === BrowserErrorCaptureEnum.tryAndCatch;
        if (rawListeners.length === 1) {
            const listener = rawListeners[0];
            const options = rawOptions[0];
            const isPassive = !!options?.passive;
            if (isPassive) {
                event[PropertySymbol.isInPassiveEventListener] = true;
            }
            if (useTryCatch) {
                if (listener.handleEvent) {
                    let result;
                    try {
                        result = listener.handleEvent.call(listener, event);
                    }
                    catch (error) {
                        window[PropertySymbol.dispatchError](error);
                    }
                    if (result && result instanceof Promise) {
                        result.catch((error) => window[PropertySymbol.dispatchError](error));
                    }
                }
                else {
                    let result;
                    try {
                        result = listener.call(target, event);
                    }
                    catch (error) {
                        window[PropertySymbol.dispatchError](error);
                    }
                    if (result && result instanceof Promise) {
                        result.catch((error) => window[PropertySymbol.dispatchError](error));
                    }
                }
            }
            else {
                if (listener.handleEvent) {
                    listener.handleEvent.call(listener, event);
                }
                else {
                    listener.call(target, event);
                }
            }
            if (isPassive) {
                event[PropertySymbol.isInPassiveEventListener] = false;
            }
            if (options?.once) {
                target.removeEventListener(eventType, listener);
            }
            if (event[PropertySymbol.immediatePropagationStopped]) {
                return;
            }
        }
        else {
            // We need to clone the arrays because the listeners may remove themselves while we are iterating.
            const listeners = rawListeners.slice();
            const listenerOptions = rawOptions.slice();
            for (let i = 0, max = listeners.length; i < max; i++) {
                const listener = listeners[i];
                const options = listenerOptions[i];
                const isPassive = !!options?.passive;
                if (isPassive) {
                    event[PropertySymbol.isInPassiveEventListener] = true;
                }
                // We can end up in a never ending loop if the listener for the error event on Window also throws an error.
                if (useTryCatch) {
                    if (listener.handleEvent) {
                        let result;
                        try {
                            result = listener.handleEvent.call(listener, event);
                        }
                        catch (error) {
                            window[PropertySymbol.dispatchError](error);
                        }
                        if (result && result instanceof Promise) {
                            result.catch((error) => window[PropertySymbol.dispatchError](error));
                        }
                    }
                    else {
                        let result;
                        try {
                            result = listener.call(target, event);
                        }
                        catch (error) {
                            window[PropertySymbol.dispatchError](error);
                        }
                        if (result && result instanceof Promise) {
                            result.catch((error) => window[PropertySymbol.dispatchError](error));
                        }
                    }
                }
                else {
                    if (listener.handleEvent) {
                        listener.handleEvent.call(listener, event);
                    }
                    else {
                        listener.call(target, event);
                    }
                }
                if (isPassive) {
                    event[PropertySymbol.isInPassiveEventListener] = false;
                }
                if (options?.once) {
                    listeners.splice(i, 1);
                    listenerOptions.splice(i, 1);
                    target.removeEventListener(eventType, listener);
                    i--;
                    max--;
                }
                if (event[PropertySymbol.immediatePropagationStopped]) {
                    return;
                }
            }
        }
    }
    if (!isCapturing) {
        // Fast path for Element instances with neither on* attributes nor propertyEventListeners set.
        if (target[PropertySymbol.hasEventAttributes] === false) {
            return;
        }
        const propertyEventListeners = target[PropertySymbol.propertyEventListeners];
        // Fast path for Document/Window/ShadowRoot/etc. with empty propertyEventListeners Map
        if (propertyEventListeners &&
            propertyEventListeners.size === 0 &&
            target[PropertySymbol.hasEventAttributes] === undefined) {
            return;
        }
        // Only call on* handlers if they are defined as part of the class interface (via
        // propertyEventListeners or as an own property on a non-EventTarget class), not arbitrary
        // properties assigned at runtime on plain EventTarget instances. (issue #1895)
        const onEventName = 'on' + eventType.toLowerCase();
        // Check if this on* handler is defined as part of the class interface:
        // 1. Via propertyEventListeners Map (used by Element, Document, etc.)
        //    For these classes, we always try to get the listener since the getter handles
        //    lazy evaluation of attribute-based event listeners.
        // 2. As an own property on a subclass of EventTarget that defines on* handlers
        //    (used by MediaQueryList, AbortSignal, etc.)
        //    Plain EventTarget instances should not have arbitrary on* properties called.
        const hasClassDefinedHandler = !propertyEventListeners &&
            Object.hasOwn(target, onEventName) &&
            target.constructor.name !== 'EventTarget';
        if (propertyEventListeners || hasClassDefinedHandler) {
            const eventListener = propertyEventListeners?.get(onEventName) ?? target[onEventName];
            if (typeof eventListener === 'function') {
                if (browserSettings === undefined) {
                    browserSettings = window
                        ? window[PropertySymbol.browserSettings] ||
                            new WindowBrowserContext(window).getSettings()
                        : null;
                }
                // We can end up in a never ending loop if the listener for the error event on Window also throws an error.
                if (window &&
                    (target !== window || eventType !== 'error') &&
                    !browserSettings?.disableErrorCapturing &&
                    browserSettings?.errorCapture === BrowserErrorCaptureEnum.tryAndCatch) {
                    let result;
                    try {
                        result = eventListener(event);
                    }
                    catch (error) {
                        window[PropertySymbol.dispatchError](error);
                    }
                    if (result && result instanceof Promise) {
                        result.catch((error) => window[PropertySymbol.dispatchError](error));
                    }
                }
                else {
                    eventListener(event);
                }
            }
        }
    }
}
/**
 * Goes through dispatch event phases (module-level to avoid V8 #private brand checks).
 * @param self
 * @param event
 */
function goThroughDispatchEventPhases(self, event) {
    const window = self[PropertySymbol.window];
    const captureStateWindow = window ? window[PropertySymbol.window] || window : null;
    const hasCapture = !captureStateWindow || captureStateWindow[PropertySymbol.hasCaptureListeners];
    const needsPath = hasCapture || event[PropertySymbol.bubbles];
    const defaultDispatchEvent = EventTarget.prototype.dispatchEvent;
    let composedPath = null;
    let usingPool = false;
    if (needsPath) {
        if (!dispatchPathInUse) {
            dispatchPathInUse = true;
            usingPool = true;
            composedPath = DISPATCH_PATH_POOL;
            composedPath.length = 0;
        }
        else {
            composedPath = [];
        }
        fillComposedPath(event, composedPath);
    }
    try {
        // Capturing phase
        if (hasCapture && composedPath) {
            event[PropertySymbol.eventPhase] = EventPhaseEnum.capturing;
            for (let i = composedPath.length - 1; i >= 0; i--) {
                const current = composedPath[i];
                event[PropertySymbol.currentTarget] = current;
                if (current.dispatchEvent === defaultDispatchEvent || current === window) {
                    if (current[PropertySymbol.listenersMap] !== null) {
                        callDispatchEventListeners(current, event);
                    }
                }
                else {
                    current.dispatchEvent(event);
                }
                if (event[PropertySymbol.propagationStopped] ||
                    event[PropertySymbol.immediatePropagationStopped]) {
                    event[PropertySymbol.eventPhase] = EventPhaseEnum.none;
                    event[PropertySymbol.currentTarget] = null;
                    return;
                }
            }
        }
        // At target phase
        const target = event[PropertySymbol.target];
        event[PropertySymbol.eventPhase] = EventPhaseEnum.atTarget;
        event[PropertySymbol.currentTarget] = self[PropertySymbol.proxy] || self;
        if (target.dispatchEvent === defaultDispatchEvent ||
            (window && target.dispatchEvent === window.HTMLButtonElement.prototype.dispatchEvent)) {
            if (target[PropertySymbol.listenersMap] !== null ||
                target[PropertySymbol.hasEventAttributes] !== false) {
                callDispatchEventListeners(target, event);
            }
        }
        else {
            target.dispatchEvent(event);
        }
        // Bubbling phase
        event[PropertySymbol.eventPhase] = EventPhaseEnum.bubbling;
        if (composedPath &&
            event[PropertySymbol.bubbles] &&
            !event[PropertySymbol.propagationStopped] &&
            !event[PropertySymbol.immediatePropagationStopped]) {
            for (let i = 1, max = composedPath.length; i < max; i++) {
                const current = composedPath[i];
                event[PropertySymbol.currentTarget] = current;
                if (current === window || current.dispatchEvent === defaultDispatchEvent) {
                    if (current[PropertySymbol.listenersMap] !== null) {
                        callDispatchEventListeners(current, event);
                    }
                    else if (current[PropertySymbol.hasEventAttributes] !== false) {
                        if (current[PropertySymbol.hasEventAttributes] === true) {
                            callDispatchEventListeners(current, event);
                        }
                        else {
                            const pel = current[PropertySymbol.propertyEventListeners];
                            if (!pel || pel.size !== 0) {
                                callDispatchEventListeners(current, event);
                            }
                        }
                    }
                }
                else {
                    current.dispatchEvent(event);
                }
                if (event[PropertySymbol.propagationStopped] ||
                    event[PropertySymbol.immediatePropagationStopped]) {
                    event[PropertySymbol.eventPhase] = EventPhaseEnum.none;
                    event[PropertySymbol.currentTarget] = null;
                    return;
                }
            }
        }
        // None phase (done)
        event[PropertySymbol.eventPhase] = EventPhaseEnum.none;
        event[PropertySymbol.currentTarget] = null;
    }
    finally {
        if (usingPool) {
            DISPATCH_PATH_POOL.length = 0;
            dispatchPathInUse = false;
        }
    }
}
/**
 * Handles events.
 */
export default class EventTarget {
    static isUpgrading = false;
    /**
     * Constructor.
     */
    constructor() {
        // When upgrading a custom element in-place, constructor() returns the existing
        // element. This propagates through the entire super() chain so the custom element's
        // constructor runs with `this` = the existing element (same mechanism real browsers use)
        //
        // It's also important to not initialize properties
        if (EventTarget.isUpgrading &&
            this.constructor[PropertySymbol.customElementUpgradeTarget]) {
            return (this.constructor[PropertySymbol.customElementUpgradeTarget]);
        }
    }
    /**
     * Returns listeners map (lazily initialized).
     */
    get [PropertySymbol.listeners]() {
        return (this[PropertySymbol.listenersMap] ??= {
            bubbling: new Map(),
            capturing: new Map()
        });
    }
    /**
     * Returns listener options map (lazily initialized).
     */
    get [PropertySymbol.listenerOptions]() {
        return (this[PropertySymbol.listenerOptionsMap] ??= {
            bubbling: new Map(),
            capturing: new Map()
        });
    }
    /**
     * Return a default description for the EventTarget class.
     */
    get [Symbol.toStringTag]() {
        return 'EventTarget';
    }
    /**
     * Adds an event listener.
     *
     * @param type Event type.
     * @param listener Listener.
     * @param options An object that specifies characteristics about the event listener.(currently only once)
     * @param options.once
     * @param options.signal An AbortSignal. The listener will be removed when the given AbortSignal object's abort() method is called.
     */
    addEventListener(type, listener, options) {
        options = typeof options === 'boolean' ? { capture: options } : options || {};
        const isCapturing = !!options.capture;
        const eventPhase = isCapturing ? 'capturing' : 'bubbling';
        if (isCapturing && this[PropertySymbol.window]) {
            const captureStateWindow = this[PropertySymbol.window][PropertySymbol.window] || this[PropertySymbol.window];
            captureStateWindow[PropertySymbol.hasCaptureListeners] = true;
        }
        const listenersObj = (this[PropertySymbol.listenersMap] ??= {
            bubbling: new Map(),
            capturing: new Map()
        });
        const listenerOptionsObj = (this[PropertySymbol.listenerOptionsMap] ??= {
            bubbling: new Map(),
            capturing: new Map()
        });
        let listeners = listenersObj[eventPhase].get(type);
        let listenerOptions;
        if (listeners) {
            listenerOptions = listenerOptionsObj[eventPhase].get(type);
        }
        else {
            listeners = [];
            listenerOptions = [];
            listenersObj[eventPhase].set(type, listeners);
            listenerOptionsObj[eventPhase].set(type, listenerOptions);
        }
        if (listeners.includes(listener)) {
            return;
        }
        listeners.push(listener);
        listenerOptions.push(options);
        if (options.signal && !options.signal.aborted) {
            options.signal.addEventListener('abort', () => {
                this.removeEventListener(type, listener);
            });
        }
    }
    /**
     * Adds an event listener.
     *
     * @param type Event type.
     * @param listener Listener.
     */
    removeEventListener(type, listener) {
        const listenersMap = this[PropertySymbol.listenersMap];
        if (!listenersMap) {
            return;
        }
        const bubblingListeners = listenersMap.bubbling.get(type);
        if (bubblingListeners) {
            const index = bubblingListeners.indexOf(listener);
            if (index !== -1) {
                bubblingListeners.splice(index, 1);
                this[PropertySymbol.listenerOptionsMap].bubbling.get(type).splice(index, 1);
                return;
            }
        }
        const capturingListeners = listenersMap.capturing.get(type);
        if (capturingListeners) {
            const index = capturingListeners.indexOf(listener);
            if (index !== -1) {
                capturingListeners.splice(index, 1);
                this[PropertySymbol.listenerOptionsMap].capturing.get(type).splice(index, 1);
            }
        }
    }
    /**
     * Dispatches an event.
     *
     * @see https://www.w3.org/TR/DOM-Level-3-Events/#event-flow
     * @see https://www.quirksmode.org/js/events_order.html#link4
     * @param event Event.
     * @returns The return value is false if event is cancelable and at least one of the event handlers which handled this event called Event.preventDefault().
     */
    dispatchEvent(event) {
        if (!event || event[PropertySymbol.eventPhase] === undefined) {
            if (!(event instanceof Event)) {
                throw new this[PropertySymbol.window].TypeError(`Failed to execute 'dispatchEvent' on 'EventTarget': parameter 1 is not of type 'Event'.`);
            }
        }
        // The "load" event is a special case. It should not bubble up to the window from the document.
        if (!event[PropertySymbol.dispatching] &&
            (event[PropertySymbol.type] !== 'load' || !event[PropertySymbol.target])) {
            event[PropertySymbol.dispatching] = true;
            event[PropertySymbol.target] = this[PropertySymbol.proxy] || this;
            goThroughDispatchEventPhases(this, event);
            event[PropertySymbol.dispatching] = false;
            return !(event[PropertySymbol.cancelable] && event[PropertySymbol.defaultPrevented]);
        }
        callDispatchEventListeners(this, event);
        return !(event[PropertySymbol.cancelable] && event[PropertySymbol.defaultPrevented]);
    }
    /**
     * Adds an event listener.
     *
     * TODO:
     * Was used by with IE8- and Opera. React believed Happy DOM was a legacy browser and used them, but that is no longer the case, so we should remove this method after that this is verified.
     *
     * @deprecated
     * @param type Event type.
     * @param listener Listener.
     */
    attachEvent(type, listener) {
        this.addEventListener(type.replace('on', ''), listener);
    }
    /**
     * Removes an event listener.
     *
     * TODO:
     * Was used by IE8- and Opera. React believed Happy DOM was a legacy browser and used them, but that is no longer the case, so we should remove this method after that this is verified.
     *
     * @deprecated
     * @param type Event type.
     * @param listener Listener.
     */
    detachEvent(type, listener) {
        this.removeEventListener(type.replace('on', ''), listener);
    }
    /**
     * Destroys the node.
     */
    [PropertySymbol.destroy]() {
        if (this[PropertySymbol.listenersMap]) {
            this[PropertySymbol.listenersMap].capturing.clear();
            this[PropertySymbol.listenersMap].bubbling.clear();
        }
        if (this[PropertySymbol.listenerOptionsMap]) {
            this[PropertySymbol.listenerOptionsMap].capturing.clear();
            this[PropertySymbol.listenerOptionsMap].bubbling.clear();
        }
    }
}
EventTarget.prototype[PropertySymbol.listenersMap] = null;
EventTarget.prototype[PropertySymbol.listenerOptionsMap] = null;
//# sourceMappingURL=EventTarget.js.map