import UIEvent from '../UIEvent.js';
import type EventTarget from '../EventTarget.js';
import type IMouseEventInit from './IMouseEventInit.js';

/**
 *
 */
export default class MouseEvent extends UIEvent {
	public declare readonly altKey: boolean;
	public declare readonly button: number;
	public declare readonly buttons: number;
	public declare readonly clientX: number;
	public declare readonly clientY: number;
	public declare readonly ctrlKey: boolean;
	public declare readonly metaKey: boolean;
	public declare readonly movementX: number;
	public declare readonly movementY: number;
	public declare readonly offsetX: number;
	public declare readonly offsetY: number;
	public declare readonly region: string;
	public declare readonly relatedTarget: EventTarget | null;
	public declare readonly screenX: number;
	public declare readonly screenY: number;
	public declare readonly shiftKey: boolean;

	/**
	 * Constructor.
	 *
	 * @param type Event type.
	 * @param [eventInit] Event init.
	 */
	constructor(type: string, eventInit: IMouseEventInit | null = null) {
		super(type, eventInit);

		if (eventInit) {
			if (eventInit.altKey) {
				(<boolean>this.altKey) = eventInit.altKey;
			}
			if (eventInit.button) {
				(<number>this.button) = eventInit.button;
			}
			if (eventInit.buttons) {
				(<number>this.buttons) = eventInit.buttons;
			}
			if (eventInit.clientX) {
				(<number>this.clientX) = eventInit.clientX;
			}
			if (eventInit.clientY) {
				(<number>this.clientY) = eventInit.clientY;
			}
			if (eventInit.ctrlKey) {
				(<boolean>this.ctrlKey) = eventInit.ctrlKey;
			}
			if (eventInit.metaKey) {
				(<boolean>this.metaKey) = eventInit.metaKey;
			}
			if (eventInit.movementX) {
				(<number>this.movementX) = eventInit.movementX;
			}
			if (eventInit.movementY) {
				(<number>this.movementY) = eventInit.movementY;
			}
			if (eventInit.offsetX) {
				(<number>this.offsetX) = eventInit.offsetX;
			}
			if (eventInit.offsetY) {
				(<number>this.offsetY) = eventInit.offsetY;
			}
			if (eventInit.region) {
				(<string>this.region) = eventInit.region;
			}
			if (eventInit.relatedTarget) {
				(<EventTarget | null>this.relatedTarget) = eventInit.relatedTarget;
			}
			if (eventInit.screenX) {
				(<number>this.screenX) = eventInit.screenX;
			}
			if (eventInit.screenY) {
				(<number>this.screenY) = eventInit.screenY;
			}
			if (eventInit.shiftKey) {
				(<boolean>this.shiftKey) = eventInit.shiftKey;
			}
		}
	}
}

(<boolean>MouseEvent.prototype.altKey) = false;
(<number>MouseEvent.prototype.button) = 0;
(<number>MouseEvent.prototype.buttons) = 0;
(<number>MouseEvent.prototype.clientX) = 0;
(<number>MouseEvent.prototype.clientY) = 0;
(<boolean>MouseEvent.prototype.ctrlKey) = false;
(<boolean>MouseEvent.prototype.metaKey) = false;
(<number>MouseEvent.prototype.movementX) = 0;
(<number>MouseEvent.prototype.movementY) = 0;
(<number>MouseEvent.prototype.offsetX) = 0;
(<number>MouseEvent.prototype.offsetY) = 0;
(<string>MouseEvent.prototype.region) = '';
(<EventTarget | null>MouseEvent.prototype.relatedTarget) = null;
(<number>MouseEvent.prototype.screenX) = 0;
(<number>MouseEvent.prototype.screenY) = 0;
(<boolean>MouseEvent.prototype.shiftKey) = false;
