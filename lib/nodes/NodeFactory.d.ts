import type Document from '../nodes/document/Document.js';
import type Node from './node/Node.js';
/**
 * Node factory used for setting the owner document to nodes.
 */
export default class NodeFactory {
    static ownerDocuments: Document[];
    static currentOwnerDocument: Document | null;
    /**
     * Creates a node instance with the given owner document.
     *
     * @param ownerDocument Owner document.
     * @param nodeClass Node class.
     * @param [args] Node arguments.
     * @param arg0
     * @param rest
     * @returns Node instance.
     */
    static createNode<T extends Node>(ownerDocument: Document, nodeClass: new (...args: any[]) => T, arg0?: any, ...rest: any[]): T;
    /**
     * Pulls an owner document from the queue.
     *
     * @returns Document.
     */
    static pullOwnerDocument(): Document | null;
}
//# sourceMappingURL=NodeFactory.d.ts.map