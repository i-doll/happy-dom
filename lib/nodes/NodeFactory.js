import * as PropertySymbol from '../PropertySymbol.js';
/**
 * Node factory used for setting the owner document to nodes.
 */
export default class NodeFactory {
    static ownerDocuments = [];
    static currentOwnerDocument = null;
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
    static createNode(ownerDocument, nodeClass, arg0, ...rest) {
        if (!nodeClass.prototype[PropertySymbol.window]) {
            if (this.currentOwnerDocument === null) {
                this.currentOwnerDocument = ownerDocument;
            }
            else {
                this.ownerDocuments.push(this.currentOwnerDocument);
                this.currentOwnerDocument = ownerDocument;
            }
        }
        if (arguments.length <= 2) {
            return new nodeClass();
        }
        if (arguments.length === 3) {
            return new nodeClass(arg0);
        }
        return new nodeClass(arg0, ...rest);
    }
    /**
     * Pulls an owner document from the queue.
     *
     * @returns Document.
     */
    static pullOwnerDocument() {
        const doc = this.currentOwnerDocument;
        if (doc !== null) {
            this.currentOwnerDocument =
                this.ownerDocuments.length > 0 ? this.ownerDocuments.pop() : null;
            return doc;
        }
        return this.ownerDocuments.pop() || null;
    }
}
//# sourceMappingURL=NodeFactory.js.map