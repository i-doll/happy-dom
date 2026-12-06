import UIEvent from '../UIEvent.js';
/**
 *
 */
export default class MouseEvent extends UIEvent {
    /**
     * Constructor.
     *
     * @param type Event type.
     * @param [eventInit] Event init.
     */
    constructor(type, eventInit = null) {
        super(type, eventInit);
        if (eventInit) {
            if (eventInit.altKey) {
                this.altKey = eventInit.altKey;
            }
            if (eventInit.button) {
                this.button = eventInit.button;
            }
            if (eventInit.buttons) {
                this.buttons = eventInit.buttons;
            }
            if (eventInit.clientX) {
                this.clientX = eventInit.clientX;
            }
            if (eventInit.clientY) {
                this.clientY = eventInit.clientY;
            }
            if (eventInit.ctrlKey) {
                this.ctrlKey = eventInit.ctrlKey;
            }
            if (eventInit.metaKey) {
                this.metaKey = eventInit.metaKey;
            }
            if (eventInit.movementX) {
                this.movementX = eventInit.movementX;
            }
            if (eventInit.movementY) {
                this.movementY = eventInit.movementY;
            }
            if (eventInit.offsetX) {
                this.offsetX = eventInit.offsetX;
            }
            if (eventInit.offsetY) {
                this.offsetY = eventInit.offsetY;
            }
            if (eventInit.region) {
                this.region = eventInit.region;
            }
            if (eventInit.relatedTarget) {
                this.relatedTarget = eventInit.relatedTarget;
            }
            if (eventInit.screenX) {
                this.screenX = eventInit.screenX;
            }
            if (eventInit.screenY) {
                this.screenY = eventInit.screenY;
            }
            if (eventInit.shiftKey) {
                this.shiftKey = eventInit.shiftKey;
            }
        }
    }
}
MouseEvent.prototype.altKey = false;
MouseEvent.prototype.button = 0;
MouseEvent.prototype.buttons = 0;
MouseEvent.prototype.clientX = 0;
MouseEvent.prototype.clientY = 0;
MouseEvent.prototype.ctrlKey = false;
MouseEvent.prototype.metaKey = false;
MouseEvent.prototype.movementX = 0;
MouseEvent.prototype.movementY = 0;
MouseEvent.prototype.offsetX = 0;
MouseEvent.prototype.offsetY = 0;
MouseEvent.prototype.region = '';
MouseEvent.prototype.relatedTarget = null;
MouseEvent.prototype.screenX = 0;
MouseEvent.prototype.screenY = 0;
MouseEvent.prototype.shiftKey = false;
//# sourceMappingURL=MouseEvent.js.map