import type BrowserWindow from './BrowserWindow.js';
/**
 * Extends classes with a "window" property, so that they internally can access it's Window context.
 *
 * By using WindowBrowserContext, the classes can get access to their Browser context, for accessing settings or navigating the browser.
 */
export default class WindowContextClassExtender {
    /**
     * Returns the shared lazy class property descriptors to install on window instances.
     *
     * @returns Lazy class descriptors.
     */
    static getLazyClassDescriptors(): PropertyDescriptorMap;
    /**
     * Installs lazy class getters once on BrowserWindow.prototype.
     *
     * @param prototype BrowserWindow prototype.
     */
    static installLazyClassesOnPrototype(prototype: object): void;
    /**
     * Extends classes with a "window" property.
     *
     * @param window Window.
     */
    static extendClasses(window: BrowserWindow): void;
}
//# sourceMappingURL=WindowContextClassExtender.d.ts.map