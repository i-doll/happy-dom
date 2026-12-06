import Event from './Event.js';
/**
 *
 */
export default class UIEvent extends Event {
    static NONE = 0;
    static CAPTURING_PHASE = 1;
    static AT_TARGET = 2;
    static BUBBLING_PHASE = 3;
    /**
     * Constructor.
     *
     * @param type Event type.
     * @param [eventInit] Event init.
     */
    constructor(type, eventInit = null) {
        super(type, eventInit);
        if (eventInit) {
            if (eventInit.detail !== undefined && eventInit.detail !== 0) {
                this.detail = eventInit.detail;
            }
            if (eventInit.view !== undefined && eventInit.view !== null) {
                this.view = eventInit.view;
            }
        }
    }
}
UIEvent.prototype.detail = 0;
UIEvent.prototype.layerX = 0;
UIEvent.prototype.layerY = 0;
UIEvent.prototype.pageX = 0;
UIEvent.prototype.pageY = 0;
UIEvent.prototype.view = null;
//# sourceMappingURL=UIEvent.js.map