import Node from '../nodes/node/Node.js';
import type ShadowRoot from '../nodes/shadow-root/ShadowRoot.js';
/**
 * Serializes a node into HTML.
 */
export default class HTMLSerializer {
    private options;
    private hasShadowOptions;
    /**
     * Constructor.
     *
     * @param [options] Options.
     * @param [options.serializableShadowRoots] If shadow roots should be serialized.
     * @param [options.shadowRoots] Shadow roots to serialize.
     * @param [options.allShadowRoots] If all shadow roots should be serialized.
     * @param [options.excludeShadowRootTags] Tags to exclude from serialization.
     */
    constructor(options?: {
        serializableShadowRoots?: boolean;
        shadowRoots?: ShadowRoot[] | null;
        allShadowRoots?: boolean;
        excludeShadowRootTags?: string[] | null;
    });
    /**
     * Renders an element as HTML.
     *
     * @param root Root element.
     * @returns Result.
     */
    serializeToString(root: Node): string;
    /**
     * Serializes a node into HTML knowing whether its parent has a rawText content model.
     *
     * @param root Root node.
     * @param parentIsRawText Whether parent element is a rawText element.
     * @returns Serialized HTML.
     */
    private serializeNode;
}
//# sourceMappingURL=HTMLSerializer.d.ts.map