import type BrowserWindow from '../window/BrowserWindow.js';
import Event from './Event.js';
import type IUIEventInit from './IUIEventInit.js';

/**
 *
 */
export default class UIEvent extends Event {
	public static NONE = 0;
	public static CAPTURING_PHASE = 1;
	public static AT_TARGET = 2;
	public static BUBBLING_PHASE = 3;
	public declare readonly detail: number;
	public declare readonly layerX: number;
	public declare readonly layerY: number;
	public declare readonly pageX: number;
	public declare readonly pageY: number;
	public declare readonly view: BrowserWindow | null;

	/**
	 * Constructor.
	 *
	 * @param type Event type.
	 * @param [eventInit] Event init.
	 */
	constructor(type: string, eventInit: IUIEventInit | null = null) {
		super(type, eventInit);

		if (eventInit) {
			if (eventInit.detail !== undefined && eventInit.detail !== 0) {
				(<number>this.detail) = eventInit.detail;
			}
			if (eventInit.view !== undefined && eventInit.view !== null) {
				(<BrowserWindow | null>this.view) = eventInit.view;
			}
		}
	}
}

(<number>UIEvent.prototype.detail) = 0;
(<number>UIEvent.prototype.layerX) = 0;
(<number>UIEvent.prototype.layerY) = 0;
(<number>UIEvent.prototype.pageX) = 0;
(<number>UIEvent.prototype.pageY) = 0;
(<BrowserWindow | null>UIEvent.prototype.view) = null;
