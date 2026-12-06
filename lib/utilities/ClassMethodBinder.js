const CLASS_HAS_PROP_CACHE = new WeakMap();
function getClassDescriptor(_class, name) {
    let classMap = CLASS_HAS_PROP_CACHE.get(_class);
    if (!classMap) {
        classMap = new Map();
        CLASS_HAS_PROP_CACHE.set(_class, classMap);
    }
    const hasProp = classMap.get(name);
    if (hasProp === false) {
        return undefined;
    }
    const descriptor = Object.getOwnPropertyDescriptor(_class.prototype, name);
    if (!descriptor) {
        classMap.set(name, false);
        return undefined;
    }
    if (hasProp === undefined) {
        classMap.set(name, true);
    }
    return descriptor;
}
/**
 * Node utility.
 */
export default class ClassMethodBinder {
    target;
    classes;
    cache = null;
    /**
     * Constructor.
     *
     * @param target Target.
     * @param classes Classes.
     */
    constructor(target, classes) {
        this.target = target;
        this.classes = classes;
    }
    /**
     * Binds method, getters and setters to a target.
     *
     * @param name Method name.
     */
    bind(name) {
        // We should never bind the Symbol.iterator method as it can cause problems with Array.from()
        if (name === Symbol.iterator || name === 'constructor') {
            return;
        }
        if (this.cache === null) {
            this.cache = new Set();
        }
        else if (this.cache.has(name)) {
            return;
        }
        this.cache.add(name);
        const target = this.target;
        if (!(name in target)) {
            return;
        }
        const classes = this.classes;
        for (let i = 0, max = classes.length; i < max; i++) {
            const descriptor = getClassDescriptor(classes[i], name);
            if (descriptor) {
                if (typeof descriptor.value === 'function') {
                    if (!descriptor.value.toString().startsWith('class ')) {
                        Object.defineProperty(target, name, {
                            ...descriptor,
                            value: descriptor.value.bind(target)
                        });
                    }
                }
                else if (descriptor.get !== undefined) {
                    Object.defineProperty(target, name, {
                        ...descriptor,
                        get: descriptor.get?.bind(target),
                        set: descriptor.set?.bind(target)
                    });
                }
                return;
            }
        }
    }
    /**
     * Prevents a method, getter or setter from being bound.
     *
     * @param name Method name.
     */
    preventBinding(name) {
        (this.cache ??= new Set()).add(name);
    }
}
//# sourceMappingURL=ClassMethodBinder.js.map