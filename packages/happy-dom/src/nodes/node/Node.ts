import EventTarget from '../../event/EventTarget.js';
import * as PropertySymbol from '../../PropertySymbol.js';
import type Document from '../document/Document.js';
import type DocumentType from '../document-type/DocumentType.js';
import type ProcessingInstruction from '../processing-instruction/ProcessingInstruction.js';
import type Element from '../element/Element.js';
import type HTMLElement from '../html-element/HTMLElement.js';
import NodeTypeEnum from './NodeTypeEnum.js';
import NodeDocumentPositionEnum from './NodeDocumentPositionEnum.js';
import NodeUtility from './NodeUtility.js';
import type Attr from '../attr/Attr.js';
import NodeList from './NodeList.js';
import MutationRecord from '../../mutation-observer/MutationRecord.js';
import MutationTypeEnum from '../../mutation-observer/MutationTypeEnum.js';
import DOMExceptionNameEnum from '../../exception/DOMExceptionNameEnum.js';
import type IMutationListener from '../../mutation-observer/IMutationListener.js';
import type ICachedQuerySelectorAllResult from './ICachedQuerySelectorAllResult.js';
import type ICachedQuerySelectorResult from './ICachedQuerySelectorResult.js';
import type ICachedMatchesResult from './ICachedMatchesResult.js';
import type ICachedElementsByTagNameResult from './ICachedElementsByTagNameResult.js';
import type ICachedElementByTagNameResult from './ICachedElementByTagNameResult.js';
import type ICachedComputedStyleResult from './ICachedComputedStyleResult.js';
import type ICachedResult from './ICachedResult.js';
import type ICachedElementByIdResult from './ICachedElementByIdResult.js';
import type HTMLStyleElement from '../html-style-element/HTMLStyleElement.js';
import type HTMLFormElement from '../html-form-element/HTMLFormElement.js';
import type HTMLSelectElement from '../html-select-element/HTMLSelectElement.js';
import type HTMLTextAreaElement from '../html-text-area-element/HTMLTextAreaElement.js';
import type HTMLSlotElement from '../html-slot-element/HTMLSlotElement.js';
import NodeFactory from '../NodeFactory.js';
import type SVGStyleElement from '../svg-style-element/SVGStyleElement.js';

const EMPTY_ARRAY: any[] = <any[]>(<unknown>Object.freeze([]));
let nextSubtreeVersion = 1;

/**
 * Fast recursive subtree connection for standard disconnected-to-connected transitions
 * when there are no special ancestor nodes (style/textarea/form/select).
 * @param node
 * @param ownerDoc
 * @param win
 * @param rootNode
 * @param defaultHtmlCtd
 * @param defaultElCtd
 * @param htmlElementCtor
 */
function fastConnectSubtree(
	node: Node,
	ownerDoc: Document,
	win: any,
	rootNode: Node | null,
	defaultHtmlCtd: any,
	defaultElCtd: any,
	htmlElementCtor: any
): void {
	const nodeType = node[PropertySymbol.nodeType];
	if (nodeType === NodeTypeEnum.textNode) {
		if (node[PropertySymbol.ownerDocument] === ownerDoc) {
			node[PropertySymbol.isConnected] = true;
			if (node[PropertySymbol.rootNode] !== rootNode) {
				node[PropertySymbol.rootNode] = rootNode;
			}
			return;
		}
		node[PropertySymbol.connectedToNode]();
		return;
	}

	if (
		nodeType === NodeTypeEnum.elementNode &&
		!node[PropertySymbol.isConnected] &&
		node[PropertySymbol.ownerDocument] === ownerDoc &&
		!(<any>node)[PropertySymbol.shadowRoot] &&
		node[PropertySymbol.styleNode] === null &&
		node[PropertySymbol.textAreaNode] === null &&
		node[PropertySymbol.formNode] === null &&
		node[PropertySymbol.selectNode] === null &&
		node[PropertySymbol.connectedToNode] === Node.prototype[PropertySymbol.connectedToNode] &&
		(node[PropertySymbol.connectedToDocument] === defaultHtmlCtd ||
			node[PropertySymbol.connectedToDocument] === defaultElCtd) &&
		!(
			node.constructor === htmlElementCtor &&
			(<Element>node)[PropertySymbol.localName]!.indexOf('-') !== -1
		)
	) {
		node[PropertySymbol.isConnected] = true;
		if (node[PropertySymbol.rootNode] !== rootNode) {
			node[PropertySymbol.rootNode] = rootNode;
		}
		const children = node[PropertySymbol.nodeArray];
		const len = children.length;
		if (len > 0) {
			const self = node[PropertySymbol.proxy] || node;
			for (let i = 0; i < len; i++) {
				const child = children[i];
				if (child[PropertySymbol.parentNode] !== self) {
					child[PropertySymbol.parentNode] = self;
				}
				fastConnectSubtree(
					child,
					ownerDoc,
					win,
					rootNode,
					defaultHtmlCtd,
					defaultElCtd,
					htmlElementCtor
				);
			}
		}
		const attrs = (<Element>node)[PropertySymbol.attributesMap];
		if (attrs !== null && attrs[PropertySymbol.attrItems] !== null) {
			const id = attrs[PropertySymbol.getAttributeValue]('id');
			if (id) {
				(<Element>node)[PropertySymbol.addIdentifierToWindow](id);
			}
		}
		if ((<Element>node).connectedCallback) {
			win[PropertySymbol.customElementReactionStack].enqueueReaction(
				<Element>node,
				'connectedCallback'
			);
		}
		return;
	}

	node[PropertySymbol.connectedToNode]();
}

/**
 * Fast recursive subtree disconnection for standard connected-to-disconnected transitions.
 * @param node
 * @param ownerDoc
 * @param win
 * @param activeElement
 * @param defaultHtmlDfd
 * @param defaultElDfd
 */
function fastDisconnectSubtree(
	node: Node,
	ownerDoc: Document,
	win: any,
	activeElement: any,
	defaultHtmlDfd: any,
	defaultElDfd: any
): void {
	const nodeType = node[PropertySymbol.nodeType];
	if (nodeType === NodeTypeEnum.textNode) {
		node[PropertySymbol.isConnected] = false;
		if (node[PropertySymbol.rootNode] !== null) {
			node[PropertySymbol.rootNode] = null;
		}
		return;
	}

	if (
		nodeType === NodeTypeEnum.elementNode &&
		node[PropertySymbol.isConnected] &&
		node[PropertySymbol.ownerDocument] === ownerDoc &&
		!(<any>node)[PropertySymbol.shadowRoot] &&
		!(<any>node)[PropertySymbol.customElementDefineCallback] &&
		node[PropertySymbol.styleNode] === null &&
		node[PropertySymbol.textAreaNode] === null &&
		node[PropertySymbol.formNode] === null &&
		node[PropertySymbol.selectNode] === null &&
		(node[PropertySymbol.disconnectedFromDocument] === defaultHtmlDfd ||
			node[PropertySymbol.disconnectedFromDocument] === defaultElDfd)
	) {
		node[PropertySymbol.isConnected] = false;
		if (node[PropertySymbol.rootNode] !== null) {
			node[PropertySymbol.rootNode] = null;
		}
		if (activeElement === node) {
			ownerDoc[PropertySymbol.clearCache]();
			ownerDoc[PropertySymbol.activeElement] = null;
		}
		const attrs = (<Element>node)[PropertySymbol.attributesMap];
		if (attrs !== null && attrs[PropertySymbol.attrItems] !== null) {
			const id = attrs[PropertySymbol.getAttributeValue]('id');
			if (id) {
				(<Element>node)[PropertySymbol.removeIdentifierFromWindow](id);
			}
		}
		if ((<Element>node).disconnectedCallback) {
			win[PropertySymbol.customElementReactionStack].enqueueReaction(
				<Element>node,
				'disconnectedCallback'
			);
		}
		const children = node[PropertySymbol.nodeArray];
		const len = children.length;
		for (let i = 0; i < len; i++) {
			fastDisconnectSubtree(
				children[i],
				ownerDoc,
				win,
				activeElement,
				defaultHtmlDfd,
				defaultElDfd
			);
		}
		return;
	}

	node[PropertySymbol.connectedToNode]();
}

/**
 * Clears the computed style cache of the following element siblings and their descendants.
 *
 * @param element Element.
 */
function clearComputedStyleCacheOfFollowingSiblings(element: Element): void {
	const siblings = element[PropertySymbol.parentNode]![PropertySymbol.elementArray];
	const index = siblings.indexOf(element);

	if (index === -1) {
		return;
	}

	for (let i = index + 1, max = siblings.length; i < max; i++) {
		const sibling = siblings[i];
		const csCache = sibling[PropertySymbol.computedStyleCache];
		if (csCache !== null) {
			csCache.result = null;
			sibling[PropertySymbol.computedStyleCache] = null;
		}
		const affectsCache = sibling[PropertySymbol.affectsCacheList];
		if (affectsCache !== null && affectsCache.length) {
			for (let j = 0, jMax = affectsCache.length; j < jMax; j++) {
				affectsCache[j].result = null;
			}
			affectsCache.length = 0;
		}
	}
}

/**
 * Node.
 */
export default class Node extends EventTarget {
	// Can be injected by CustomElementRegistry or a sub-class
	public declare [PropertySymbol.ownerDocument]: Document;

	// Public properties
	public static readonly ELEMENT_NODE = NodeTypeEnum.elementNode;
	public static readonly ATTRIBUTE_NODE = NodeTypeEnum.attributeNode;
	public static readonly TEXT_NODE = NodeTypeEnum.textNode;
	public static readonly CDATA_SECTION_NODE = NodeTypeEnum.cdataSectionNode;
	public static readonly COMMENT_NODE = NodeTypeEnum.commentNode;
	public static readonly DOCUMENT_NODE = NodeTypeEnum.documentNode;
	public static readonly DOCUMENT_TYPE_NODE = NodeTypeEnum.documentTypeNode;
	public static readonly DOCUMENT_FRAGMENT_NODE = NodeTypeEnum.documentFragmentNode;
	public static readonly PROCESSING_INSTRUCTION_NODE = NodeTypeEnum.processingInstructionNode;
	public static readonly DOCUMENT_POSITION_CONTAINED_BY = NodeDocumentPositionEnum.containedBy;
	public static readonly DOCUMENT_POSITION_CONTAINS = NodeDocumentPositionEnum.contains;
	public static readonly DOCUMENT_POSITION_DISCONNECTED = NodeDocumentPositionEnum.disconnect;
	public static readonly DOCUMENT_POSITION_FOLLOWING = NodeDocumentPositionEnum.following;
	public static readonly DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC =
		NodeDocumentPositionEnum.implementationSpecific;
	public static readonly DOCUMENT_POSITION_PRECEDING = NodeDocumentPositionEnum.preceding;

	// Defined on the prototype
	public declare readonly ELEMENT_NODE: NodeTypeEnum;
	public declare readonly ATTRIBUTE_NODE: NodeTypeEnum;
	public declare readonly TEXT_NODE: NodeTypeEnum;
	public declare readonly CDATA_SECTION_NODE: NodeTypeEnum;
	public declare readonly COMMENT_NODE: NodeTypeEnum;
	public declare readonly DOCUMENT_NODE: NodeTypeEnum;
	public declare readonly DOCUMENT_TYPE_NODE: NodeTypeEnum;
	public declare readonly DOCUMENT_FRAGMENT_NODE: NodeTypeEnum;
	public declare readonly PROCESSING_INSTRUCTION_NODE: NodeTypeEnum;
	public declare readonly DOCUMENT_POSITION_CONTAINED_BY: NodeDocumentPositionEnum;
	public declare readonly DOCUMENT_POSITION_CONTAINS: NodeDocumentPositionEnum;
	public declare readonly DOCUMENT_POSITION_DISCONNECTED: NodeDocumentPositionEnum;
	public declare readonly DOCUMENT_POSITION_FOLLOWING: NodeDocumentPositionEnum;
	public declare readonly DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC: NodeDocumentPositionEnum;
	public declare readonly DOCUMENT_POSITION_PRECEDING: NodeDocumentPositionEnum;

	// Internal properties
	public declare [PropertySymbol.isConnected]: boolean;
	public declare [PropertySymbol.parentNode]: Node | null;
	public declare [PropertySymbol.rootNode]: Node | null;
	public declare [PropertySymbol.styleNode]: HTMLStyleElement | SVGStyleElement | null;
	public declare [PropertySymbol.textAreaNode]: HTMLTextAreaElement | null;
	// Nearest ancestor <form> only, not the form owner. A "form" attribute is resolved
	// separately by HTMLFormControlElementUtility.getFormOwner(); an attribute-resolved owner
	// must never be stored here, or it would propagate to descendants that have no "form" attribute.
	public declare [PropertySymbol.formNode]: HTMLFormElement | null;
	public declare [PropertySymbol.selectNode]: HTMLSelectElement | null;
	public declare [PropertySymbol.mutationListeners]: IMutationListener[];
	public declare [PropertySymbol.nodeArray]: Node[];
	public declare [PropertySymbol.elementArray]: Element[];
	public declare [PropertySymbol.childNodes]: NodeList<Node> | null;
	public declare [PropertySymbol.assignedToSlot]: HTMLSlotElement | null;
	public declare [PropertySymbol.cacheData]: {
		querySelector: Map<string, ICachedQuerySelectorResult>;
		querySelectorAll: Map<string, ICachedQuerySelectorAllResult>;
		matches: Map<string, ICachedMatchesResult>;
		elementsByTagName: Map<string, ICachedElementsByTagNameResult>;
		elementsByTagNameNS: Map<string, ICachedElementsByTagNameResult>;
		elementByTagName: Map<string, ICachedElementByTagNameResult>;
		elementById: Map<string, ICachedElementByIdResult>;
		computedStyle: ICachedComputedStyleResult | null;
	} | null;
	public declare [PropertySymbol.affectsCacheList]: ICachedResult[] | null;
	public declare [PropertySymbol.computedStyleCache]: ICachedComputedStyleResult | null;
	public declare [PropertySymbol.subtreeVersion]: number;
	public declare [PropertySymbol.styleElements]: Set<Element> | null;

	// Needs to be implemented by the sub-class
	public declare [PropertySymbol.proxy]: Element | null;
	public declare [PropertySymbol.nodeType]: NodeTypeEnum;

	/**
	 * Constructor.
	 */
	constructor() {
		super();

		// When upgrading a custom element in-place, constructor() returns the existing
		// element. This propagates through the entire super() chain so the custom element's
		// constructor runs with `this` = the existing element (same mechanism real browsers use)
		//
		// It's also important to not initialize properties
		if (
			EventTarget.isUpgrading &&
			(<typeof Node>this.constructor)[PropertySymbol.customElementUpgradeTarget]
		) {
			return <Node>(<typeof Node>this.constructor)[PropertySymbol.customElementUpgradeTarget];
		}

		// We only want to initialize properties when not upgrading a custom element
		// Default null/false/EMPTY_ARRAY values live on Node.prototype to keep instances compact in V8.

		// Window injected by WindowContextClassExtender (used when the Node can be created using "new" keyword)
		if (this[PropertySymbol.window]) {
			this[PropertySymbol.ownerDocument] = this[PropertySymbol.window].document;
		} else {
			const ownerDocument = NodeFactory.pullOwnerDocument();

			if (!ownerDocument) {
				throw new TypeError('Illegal constructor');
			}

			this[PropertySymbol.ownerDocument] = ownerDocument;
			this[PropertySymbol.window] = ownerDocument[PropertySymbol.window];
		}
	}

	/**
	 * Returns node cache (lazily initialized).
	 */
	public get [PropertySymbol.cache](): {
		querySelector: Map<string, ICachedQuerySelectorResult>;
		querySelectorAll: Map<string, ICachedQuerySelectorAllResult>;
		matches: Map<string, ICachedMatchesResult>;
		elementsByTagName: Map<string, ICachedElementsByTagNameResult>;
		elementsByTagNameNS: Map<string, ICachedElementsByTagNameResult>;
		elementByTagName: Map<string, ICachedElementByTagNameResult>;
		elementById: Map<string, ICachedElementByIdResult>;
		computedStyle: ICachedComputedStyleResult | null;
	} {
		let cache = this[PropertySymbol.cacheData];
		if (cache === null) {
			cache = {
				querySelector: new Map(),
				querySelectorAll: new Map(),
				matches: new Map(),
				elementsByTagName: new Map(),
				elementsByTagNameNS: new Map(),
				elementByTagName: new Map(),
				elementById: new Map(),
				computedStyle: null
			};
			this[PropertySymbol.cacheData] = cache;
			if (this[PropertySymbol.subtreeVersion] === 0) {
				this[PropertySymbol.subtreeVersion] = ++nextSubtreeVersion;
			}
		}
		return cache;
	}

	/**
	 * Returns affectsCache array (lazily initialized).
	 */
	public get [PropertySymbol.affectsCache](): ICachedResult[] {
		return (this[PropertySymbol.affectsCacheList] ??= []);
	}

	/**
	 * Sets affectsCache array.
	 */
	public set [PropertySymbol.affectsCache](value: ICachedResult[]) {
		this[PropertySymbol.affectsCacheList] = value;
	}

	/**
	 * Returns `Symbol.toStringTag`.
	 *
	 * @returns `Symbol.toStringTag`.
	 */
	public get [Symbol.toStringTag](): string {
		return this.constructor.name;
	}

	/**
	 * Returns connected state.
	 *
	 * @returns Connected state.
	 */
	public get isConnected(): boolean {
		return this[PropertySymbol.isConnected];
	}

	/**
	 * Returns owner document.
	 *
	 * @returns Owner document.
	 */
	public get ownerDocument(): Document {
		return this[PropertySymbol.ownerDocument];
	}

	/**
	 * Returns parent node.
	 *
	 * @returns Parent node.
	 */
	public get parentNode(): Node | null {
		return this[PropertySymbol.parentNode];
	}

	/**
	 * Returns node type.
	 *
	 * @returns Node type.
	 */
	public get nodeType(): number {
		return this[PropertySymbol.nodeType];
	}

	/**
	 * Get child nodes.
	 *
	 * @returns Child nodes list.
	 */
	public get childNodes(): NodeList<Node> {
		if (!this[PropertySymbol.childNodes]) {
			if (this[PropertySymbol.nodeArray] === EMPTY_ARRAY) {
				this[PropertySymbol.nodeArray] = [];
			}
			this[PropertySymbol.childNodes] = new NodeList<Node>(
				PropertySymbol.illegalConstructor,
				this[PropertySymbol.nodeArray]
			);
		}
		return this[PropertySymbol.childNodes];
	}

	/**
	 * Get text value of children.
	 *
	 * @returns Text content.
	 */
	public get textContent(): string {
		// Sub-classes should implement this method.
		return '';
	}

	/**
	 * Sets text content.
	 *
	 * @param _textContent Text content.
	 */
	public set textContent(_textContent) {
		// Do nothing.
		// Sub-classes should implement this method.
	}

	/**
	 * Node value.
	 *
	 * @returns Node value.
	 */
	public get nodeValue(): string | null {
		return null;
	}

	/**
	 * Sets node value.
	 */
	public set nodeValue(_nodeValue: string) {
		// Do nothing
	}

	/**
	 * Node name.
	 *
	 * Returns the name of the node based on its type, so that this getter also works when
	 * invoked directly on a subclass instance (e.g. via
	 * `Object.getOwnPropertyDescriptor(Node.prototype, 'nodeName').get.call(element)`), as
	 * security libraries such as DOMPurify do to avoid clobbered properties.
	 *
	 * @returns Node name.
	 */
	public get nodeName(): string {
		switch (this[PropertySymbol.nodeType]) {
			case NodeTypeEnum.elementNode:
				return (<Element>(<unknown>this))[PropertySymbol.tagName]!;
			case NodeTypeEnum.attributeNode:
				return (<Attr>(<unknown>this)).name;
			case NodeTypeEnum.textNode:
				return '#text';
			case NodeTypeEnum.cdataSectionNode:
				return '#cdata-section';
			case NodeTypeEnum.processingInstructionNode:
				return (<ProcessingInstruction>(<unknown>this)).target;
			case NodeTypeEnum.commentNode:
				return '#comment';
			case NodeTypeEnum.documentNode:
				return '#document';
			case NodeTypeEnum.documentTypeNode:
				return (<DocumentType>(<unknown>this)).name;
			case NodeTypeEnum.documentFragmentNode:
				return '#document-fragment';
			default:
				return '';
		}
	}

	/**
	 * Previous sibling.
	 *
	 * @returns Node.
	 */
	public get previousSibling(): Node | null {
		if (this[PropertySymbol.parentNode]) {
			const nodeArray = this[PropertySymbol.parentNode][PropertySymbol.nodeArray];
			const index = nodeArray.indexOf(this[PropertySymbol.proxy] || this);
			if (index > 0) {
				return nodeArray[index - 1];
			}
		}
		return null;
	}

	/**
	 * Next sibling.
	 *
	 * @returns Node.
	 */
	public get nextSibling(): Node | null {
		if (this[PropertySymbol.parentNode]) {
			const nodeArray = this[PropertySymbol.parentNode][PropertySymbol.nodeArray];
			const index = nodeArray.indexOf(this[PropertySymbol.proxy] || this);
			if (index > -1 && index + 1 < nodeArray.length) {
				return nodeArray[index + 1];
			}
		}
		return null;
	}

	/**
	 * First child.
	 *
	 * @returns Node.
	 */
	public get firstChild(): Node | null {
		const nodeArray = this[PropertySymbol.nodeArray];
		if (nodeArray.length > 0) {
			return nodeArray[0];
		}
		return null;
	}

	/**
	 * Last child.
	 *
	 * @returns Node.
	 */
	public get lastChild(): Node | null {
		const nodeArray = this[PropertySymbol.nodeArray];
		if (nodeArray.length > 0) {
			return nodeArray[nodeArray.length - 1];
		}
		return null;
	}

	/**
	 * Returns parent HTMLElement.
	 *
	 * @returns HTMLElement.
	 */
	public get parentElement(): HTMLElement | null {
		let parent = this[PropertySymbol.parentNode];
		while (parent && parent[PropertySymbol.nodeType] !== NodeTypeEnum.elementNode) {
			parent = parent[PropertySymbol.parentNode];
		}
		return <HTMLElement>parent;
	}

	/**
	 * Returns base URI.
	 *
	 * @returns Base URI.
	 */
	public get baseURI(): string {
		const base = this[PropertySymbol.ownerDocument].querySelector('base');
		if (base) {
			return base.href;
		}
		return this[PropertySymbol.window].location.href;
	}

	/**
	 * Returns "true" if the node has child nodes.
	 *
	 * @returns "true" if the node has child nodes.
	 */
	public hasChildNodes(): boolean {
		return this[PropertySymbol.nodeArray].length > 0;
	}

	/**
	 * Returns "true" if this node contains the other node.
	 *
	 * @param otherNode Node to test with.
	 * @returns "true" if this node contains the other node.
	 */
	public contains(otherNode: Node): boolean {
		if (otherNode === undefined) {
			return false;
		}
		// HTMLFormElement and HTMLSelectElement return a Proxy from their constructor.
		// We need to use the proxy for comparison to ensure correct behavior.
		const self = this[PropertySymbol.proxy] || this;
		return NodeUtility.isInclusiveAncestor(self, otherNode);
	}

	/**
	 * Returns closest root node (Document or ShadowRoot).
	 *
	 * @param options Options.
	 * @param options.composed A Boolean that indicates whether the shadow root should be returned (false, the default), or a root node beyond shadow root (true).
	 * @returns Node.
	 */
	public getRootNode(options?: { composed: boolean }): Node {
		if (this[PropertySymbol.isConnected]) {
			if (this[PropertySymbol.rootNode] && !options?.composed) {
				return this[PropertySymbol.rootNode];
			}
			return this[PropertySymbol.ownerDocument];
		}

		// For detached nodes, traverse up the parent chain to find the root
		// eslint-disable-next-line @typescript-eslint/no-this-alias
		let root: Node = this;
		while (root[PropertySymbol.parentNode]) {
			root = root[PropertySymbol.parentNode];
		}
		return root;
	}

	/**
	 * Clones a node.
	 *
	 * @param [deep=false] "true" to clone deep.
	 * @returns Cloned node.
	 */
	public cloneNode(deep = false): Node {
		return this[PropertySymbol.cloneNode](deep);
	}

	/**
	 * Append a child node to childNodes.
	 *
	 * @param  node Node to append.
	 * @returns Appended node.
	 */
	public appendChild(node: Node): Node {
		if (arguments.length < 1) {
			throw new this[PropertySymbol.window].TypeError(
				`Failed to execute 'appendChild' on 'Node': 1 argument required, but only 0 present`
			);
		}
		// Ultra-fast inline path for appending a detached Element or Text to a detached standard Node
		// (avoids virtual [PropertySymbol.appendChild] dispatch + 15 checks during DOM tree construction).
		if (
			this[PropertySymbol.appendChild] === Node.prototype[PropertySymbol.appendChild] &&
			!this[PropertySymbol.isConnected] &&
			node &&
			!node[PropertySymbol.isConnected] &&
			node[PropertySymbol.parentNode] === null &&
			node !== this &&
			!this[PropertySymbol.proxy] &&
			!node[PropertySymbol.proxy] &&
			!this[PropertySymbol.styleNode] &&
			!this[PropertySymbol.textAreaNode] &&
			!this[PropertySymbol.formNode] &&
			!this[PropertySymbol.selectNode] &&
			this[PropertySymbol.rootNode] === node[PropertySymbol.rootNode] &&
			this[PropertySymbol.mutationListeners].length === 0 &&
			!(<any>this)[PropertySymbol.shadowRoot] &&
			node[PropertySymbol.ownerDocument] ===
				(this[PropertySymbol.ownerDocument] || <Document>(<unknown>this)) &&
			(node[PropertySymbol.nodeArray].length === 0 ||
				(this[PropertySymbol.parentNode] === null && node !== this)) &&
			node[PropertySymbol.cacheData] === null &&
			node[PropertySymbol.affectsCacheList] === null &&
			node[PropertySymbol.computedStyleCache] === null
		) {
			const nt = node[PropertySymbol.nodeType];
			if (
				nt === NodeTypeEnum.elementNode &&
				node[PropertySymbol.connectedToNode] === Node.prototype[PropertySymbol.connectedToNode]
			) {
				node[PropertySymbol.parentNode] = this;
				if (this[PropertySymbol.nodeArray] === EMPTY_ARRAY) {
					this[PropertySymbol.nodeArray] = [node];
				} else {
					this[PropertySymbol.nodeArray].push(node);
				}
				if (this[PropertySymbol.elementArray] === EMPTY_ARRAY) {
					this[PropertySymbol.elementArray] = [<Element>node];
				} else {
					this[PropertySymbol.elementArray].push(<Element>node);
				}
				if (
					this[PropertySymbol.parentNode] !== null ||
					this[PropertySymbol.cacheData] !== null ||
					this[PropertySymbol.affectsCacheList] !== null ||
					this[PropertySymbol.computedStyleCache] !== null
				) {
					this[PropertySymbol.clearCache]();
				}
				return node;
			}
			if (nt === NodeTypeEnum.textNode) {
				node[PropertySymbol.parentNode] = this;
				if (this[PropertySymbol.nodeArray] === EMPTY_ARRAY) {
					this[PropertySymbol.nodeArray] = [node];
				} else {
					this[PropertySymbol.nodeArray].push(node);
				}
				if (
					this[PropertySymbol.parentNode] !== null ||
					this[PropertySymbol.cacheData] !== null ||
					this[PropertySymbol.affectsCacheList] !== null ||
					this[PropertySymbol.computedStyleCache] !== null
				) {
					this[PropertySymbol.clearCache]();
				}
				return node;
			}
		}
		return this[PropertySymbol.appendChild](node);
	}

	/**
	 * Remove Child element from childNodes array.
	 *
	 * @param node Node to remove.
	 * @returns Removed node.
	 */
	public removeChild(node: Node): Node {
		if (arguments.length < 1) {
			throw new this[PropertySymbol.window].TypeError(
				`Failed to execute 'removeChild' on 'Node': 1 argument required, but only 0 present`
			);
		}
		return this[PropertySymbol.removeChild](node);
	}

	/**
	 * Inserts a node before another.
	 *
	 * @param newNode Node to insert.
	 * @param referenceNode Node to insert before.
	 * @returns Inserted node.
	 */
	public insertBefore(newNode: Node, referenceNode: Node | null): Node {
		if (arguments.length < 2) {
			throw new this[PropertySymbol.window].TypeError(
				`Failed to execute 'insertBefore' on 'Node': 2 arguments required, but only ${arguments.length} present.`
			);
		}
		return this[PropertySymbol.insertBefore](newNode, referenceNode);
	}

	/**
	 * Replaces a node with another.
	 *
	 * @param newChild New child.
	 * @param oldChild Old child.
	 * @returns Replaced node.
	 */
	public replaceChild(newChild: Node, oldChild: Node): Node {
		if (arguments.length < 2) {
			throw new this[PropertySymbol.window].TypeError(
				`Failed to execute 'replaceChild' on 'Node': 2 arguments required, but only ${arguments.length} present.`
			);
		}
		return this[PropertySymbol.replaceChild](newChild, oldChild);
	}

	/**
	 * Clones a node.
	 *
	 * @param [deep=false] "true" to clone deep.
	 * @returns Cloned node.
	 */
	public [PropertySymbol.cloneNode](deep = false): Node {
		const clone = NodeFactory.createNode(
			this[PropertySymbol.ownerDocument],
			<typeof Node>this.constructor
		);

		// Document has childNodes directly when it is created
		// We need to remove them
		if (clone[PropertySymbol.nodeArray].length) {
			const childNodes = clone[PropertySymbol.nodeArray];
			while (childNodes.length) {
				clone.removeChild(childNodes[0]);
			}
		}

		if (deep) {
			const children = this[PropertySymbol.nodeArray];
			if (children.length) {
				if (clone[PropertySymbol.nodeArray] === EMPTY_ARRAY) {
					clone[PropertySymbol.nodeArray] = [];
				}
				const cloneNodes = clone[PropertySymbol.nodeArray];
				for (let i = 0, max = children.length; i < max; i++) {
					const childClone = children[i].cloneNode(true);
					childClone[PropertySymbol.parentNode] = clone;
					cloneNodes.push(childClone);

					if (childClone[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
						if (clone[PropertySymbol.elementArray] === EMPTY_ARRAY) {
							clone[PropertySymbol.elementArray] = [];
						}
						clone[PropertySymbol.elementArray].push(<Element>childClone);
					}
				}
			}
		}

		return clone;
	}

	/**
	 * Append a child node to childNodes.
	 *
	 * @param  node Node to append.
	 * @param [disableValidations=false] "true" to disable validations.
	 * @returns Appended node.
	 */
	public [PropertySymbol.appendChild](node: Node, disableValidations = false): Node {
		if (node[PropertySymbol.proxy]) {
			node = node[PropertySymbol.proxy];
		}

		const self = this[PropertySymbol.proxy] || this;

		if (!disableValidations) {
			if (node === self) {
				throw new this[PropertySymbol.window].DOMException(
					"Failed to execute 'appendChild' on 'Node': Not possible to append a node as a child of itself.",
					DOMExceptionNameEnum.hierarchyRequestError
				);
			}

			if (
				node[PropertySymbol.nodeArray].length > 0 &&
				NodeUtility.isInclusiveAncestor(node, self, true)
			) {
				throw new this[PropertySymbol.window].DOMException(
					"Failed to execute 'appendChild' on 'Node': The new node is a parent of the node to insert to.",
					DOMExceptionNameEnum.hierarchyRequestError
				);
			}
		}

		const nodeType = node[PropertySymbol.nodeType];

		// If the type is DocumentFragment, then the child nodes of if it should be moved instead of the actual node.
		// See: https://developer.mozilla.org/en-US/docs/Web/API/DocumentFragment
		if (nodeType === NodeTypeEnum.documentFragmentNode) {
			const childNodes = node[PropertySymbol.nodeArray];
			while (childNodes.length) {
				this.appendChild(childNodes[0]);
			}
			return node;
		}

		// Remove the node from its previous parent if it has any.
		const previousParent = node[PropertySymbol.parentNode];
		if (previousParent) {
			previousParent[PropertySymbol.removeChild](node);
		}

		node[PropertySymbol.parentNode] = self;

		if (
			node[PropertySymbol.cacheData] !== null ||
			node[PropertySymbol.affectsCacheList] !== null ||
			node[PropertySymbol.computedStyleCache] !== null
		) {
			node[PropertySymbol.clearCache]();
		}

		if (this[PropertySymbol.nodeArray] === EMPTY_ARRAY) {
			this[PropertySymbol.nodeArray] = [node];
		} else {
			this[PropertySymbol.nodeArray].push(node);
		}

		if (nodeType === NodeTypeEnum.elementNode) {
			if (this[PropertySymbol.elementArray] === EMPTY_ARRAY) {
				this[PropertySymbol.elementArray] = [<Element>node];
			} else {
				this[PropertySymbol.elementArray].push(<Element>node);
			}
			this[PropertySymbol.clearCache]();
			const parentConnected = this[PropertySymbol.isConnected];
			const parentOwnerDoc = this[PropertySymbol.ownerDocument] || <Document>(<unknown>this);
			if (
				!this[PropertySymbol.styleNode] &&
				!this[PropertySymbol.textAreaNode] &&
				!this[PropertySymbol.formNode] &&
				!this[PropertySymbol.selectNode] &&
				node[PropertySymbol.ownerDocument] === parentOwnerDoc
			) {
				if (
					!parentConnected &&
					!node[PropertySymbol.isConnected] &&
					this[PropertySymbol.rootNode] === node[PropertySymbol.rootNode] &&
					node[PropertySymbol.connectedToNode] === Node.prototype[PropertySymbol.connectedToNode]
				) {
					// Detached-to-detached with identical ownerDocument, rootNode, and no special ancestors:
					// nothing changes on node or any of its descendants!
				} else if (
					parentConnected &&
					!node[PropertySymbol.isConnected] &&
					!(<any>node)[PropertySymbol.shadowRoot] &&
					this[PropertySymbol.window].customElements?.[PropertySymbol.registry]?.size === 0
				) {
					const win = this[PropertySymbol.window];
					const htmlElementCtor = win.HTMLElement;
					const defaultHtmlCtd = htmlElementCtor.prototype[PropertySymbol.connectedToDocument];
					const defaultElCtd = win.Element.prototype[PropertySymbol.connectedToDocument];
					fastConnectSubtree(
						node,
						parentOwnerDoc,
						win,
						this[PropertySymbol.rootNode],
						defaultHtmlCtd,
						defaultElCtd,
						htmlElementCtor
					);
				} else {
					node[PropertySymbol.connectedToNode]();
				}
			} else {
				node[PropertySymbol.connectedToNode]();
			}
		} else {
			this[PropertySymbol.clearCache]();
			if (
				nodeType === NodeTypeEnum.textNode &&
				!this[PropertySymbol.styleNode] &&
				!this[PropertySymbol.textAreaNode] &&
				!this[PropertySymbol.formNode] &&
				!this[PropertySymbol.selectNode] &&
				node[PropertySymbol.ownerDocument] ===
					(this[PropertySymbol.ownerDocument] || <Document>(<unknown>this))
			) {
				// Fast path for attaching a Text node under a standard element (no style/textarea/form/select ancestors)
				const parentConnected = this[PropertySymbol.isConnected];
				if (node[PropertySymbol.isConnected] !== parentConnected) {
					node[PropertySymbol.isConnected] = parentConnected;
				}
				if (this[PropertySymbol.rootNode] !== node[PropertySymbol.rootNode]) {
					node[PropertySymbol.rootNode] = this[PropertySymbol.rootNode];
				}
			} else {
				node[PropertySymbol.connectedToNode]();
			}
		}

		const mutationListeners = this[PropertySymbol.mutationListeners];
		if (mutationListeners.length) {
			for (let i = 0, max = mutationListeners.length; i < max; i++) {
				const mutationListener = mutationListeners[i];
				if (mutationListener.options?.subtree && mutationListener.callback.deref()) {
					(<Node>node)[PropertySymbol.observeMutations](mutationListener);
				}
			}

			this[PropertySymbol.reportMutation](
				new MutationRecord({
					target: self,
					type: MutationTypeEnum.childList,
					addedNodes: [node]
				})
			);
		}

		if ((<any>this)[PropertySymbol.shadowRoot]) {
			(<any>this)[PropertySymbol.onSlotChange](node);
		}

		return node;
	}

	/**
	 * Remove Child element from childNodes array.
	 *
	 * @param node Node to remove.
	 * @returns Removed node.
	 */
	public [PropertySymbol.removeChild](node: Node): Node {
		if (node[PropertySymbol.proxy]) {
			node = node[PropertySymbol.proxy];
		}

		const index = this[PropertySymbol.nodeArray].indexOf(node);

		if (index === -1) {
			throw new this[PropertySymbol.window].DOMException(
				`Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.`,
				DOMExceptionNameEnum.notFoundError
			);
		}

		const nodeIterators = (node[PropertySymbol.ownerDocument] || <Document>node)[
			PropertySymbol.nodeIterators
		];

		if (nodeIterators !== null && nodeIterators.size) {
			for (const nodeIteratorRef of nodeIterators) {
				const nodeIterator = nodeIteratorRef.deref();
				if (nodeIterator) {
					nodeIterator[PropertySymbol.preRemovingSteps](node);
				} else {
					nodeIterators.delete(nodeIteratorRef);
				}
			}
		}

		const mutationListeners = this[PropertySymbol.mutationListeners];
		const hasMutationListeners = mutationListeners.length > 0;
		const previousSibling = hasMutationListeners ? node.previousSibling : null;
		const nextSibling = hasMutationListeners ? node.nextSibling : null;

		node[PropertySymbol.parentNode] = null;

		node[PropertySymbol.clearCache]();

		this[PropertySymbol.nodeArray].splice(index, 1);

		if (node[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
			const elemIndex = this[PropertySymbol.elementArray].indexOf(<Element>node);
			if (elemIndex !== -1) {
				this[PropertySymbol.elementArray].splice(elemIndex, 1);
			}
		}

		if (node[PropertySymbol.assignedToSlot]) {
			const slotIndex =
				node[PropertySymbol.assignedToSlot][PropertySymbol.assignedNodes].indexOf(node);
			if (slotIndex !== -1) {
				node[PropertySymbol.assignedToSlot][PropertySymbol.assignedNodes].splice(slotIndex, 1);
			}
			node[PropertySymbol.assignedToSlot] = null;
		}

		this[PropertySymbol.clearCache]();

		node[PropertySymbol.disconnectedFromNode]();

		if (hasMutationListeners) {
			// Mutation listeners
			for (let i = 0, max = mutationListeners.length; i < max; i++) {
				const mutationListener = mutationListeners[i];
				if (mutationListener.options?.subtree && mutationListener.callback.deref()) {
					(<Node>node)[PropertySymbol.unobserveMutations](mutationListener);
				}
			}

			this[PropertySymbol.reportMutation](
				new MutationRecord({
					target: this[PropertySymbol.proxy] || this,
					type: MutationTypeEnum.childList,
					removedNodes: [node],
					previousSibling,
					nextSibling
				})
			);
		}

		if ((<any>this)[PropertySymbol.shadowRoot]) {
			(<any>this)[PropertySymbol.onSlotChange](node);
		}

		return node;
	}

	/**
	 * Inserts a node before another.
	 *
	 * @param newNode Node to insert.
	 * @param referenceNode Node to insert before.
	 * @param [disableValidations=false] "true" to disable validations.
	 * @returns Inserted node.
	 */
	public [PropertySymbol.insertBefore](
		newNode: Node,
		referenceNode: Node | null,
		disableValidations = false
	): Node {
		if (newNode[PropertySymbol.proxy]) {
			newNode = newNode[PropertySymbol.proxy];
		}

		if (referenceNode && referenceNode[PropertySymbol.proxy]) {
			referenceNode = referenceNode[PropertySymbol.proxy];
		}

		if (newNode === referenceNode) {
			return newNode;
		}

		const self = this[PropertySymbol.proxy] || this;

		if (!disableValidations) {
			if (newNode === self) {
				throw new this[PropertySymbol.window].DOMException(
					"Failed to execute 'insertBefore' on 'Node': Not possible to insert a node as a child of itself.",
					DOMExceptionNameEnum.hierarchyRequestError
				);
			}

			if (NodeUtility.isInclusiveAncestor(newNode, self, true)) {
				throw new this[PropertySymbol.window].DOMException(
					"Failed to execute 'insertBefore' on 'Node': The new node is a parent of the node to insert to.",
					DOMExceptionNameEnum.hierarchyRequestError
				);
			}
		}

		// If the type is DocumentFragment, then the child nodes of if it should be moved instead of the actual node.
		// See: https://developer.mozilla.org/en-US/docs/Web/API/DocumentFragment
		if (newNode[PropertySymbol.nodeType] === NodeTypeEnum.documentFragmentNode) {
			const childNodes = (<Node>newNode)[PropertySymbol.nodeArray];
			while (childNodes.length > 0) {
				this[PropertySymbol.insertBefore](childNodes[0], referenceNode, true);
			}
			return newNode;
		}

		// If the referenceNode is null or undefined, then the newNode should be appended to the ancestorNode.
		// According to spec only null is valid, but browsers support undefined as well.
		if (!referenceNode) {
			this[PropertySymbol.appendChild](newNode, true);
			return newNode;
		}

		const nodeArray = this[PropertySymbol.nodeArray];

		// We need to check if the referenceNode is a child of this node before removing it from its parent, as the parent may be the same node and the index would be wrong.
		if (!nodeArray.includes(referenceNode)) {
			throw new this[PropertySymbol.window].DOMException(
				"Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node.",
				DOMExceptionNameEnum.notFoundError
			);
		}

		if (newNode[PropertySymbol.parentNode]) {
			newNode[PropertySymbol.parentNode][PropertySymbol.removeChild](newNode);
		}

		newNode[PropertySymbol.parentNode] = self;

		newNode[PropertySymbol.clearCache]();

		const index = nodeArray.indexOf(referenceNode);

		if (newNode[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
			if (this[PropertySymbol.elementArray] === EMPTY_ARRAY) {
				this[PropertySymbol.elementArray] = [];
			}
			const elementArray = this[PropertySymbol.elementArray];
			if (referenceNode[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
				elementArray.splice(elementArray.indexOf(<Element>referenceNode), 0, <Element>newNode);
			} else {
				let isInserted = false;
				for (let i = index, max = nodeArray.length; i < max; i++) {
					if (nodeArray[i][PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
						elementArray.splice(elementArray.indexOf(<Element>nodeArray[i]), 0, <Element>newNode);
						isInserted = true;
						break;
					}
				}
				if (!isInserted) {
					elementArray.push(<Element>newNode);
				}
			}
		}

		nodeArray.splice(index, 0, newNode);

		this[PropertySymbol.clearCache]();

		newNode[PropertySymbol.connectedToNode]();

		const mutationListeners = this[PropertySymbol.mutationListeners];
		if (mutationListeners.length) {
			// Mutation listeners
			for (let i = 0, max = mutationListeners.length; i < max; i++) {
				const mutationListener = mutationListeners[i];
				if (mutationListener.options?.subtree && mutationListener.callback.deref()) {
					newNode[PropertySymbol.observeMutations](mutationListener);
				}
			}

			this[PropertySymbol.reportMutation](
				new MutationRecord({
					target: self,
					type: MutationTypeEnum.childList,
					addedNodes: [newNode]
				})
			);
		}

		if ((<any>this)[PropertySymbol.shadowRoot]) {
			(<any>this)[PropertySymbol.onSlotChange](newNode);
		}

		return newNode;
	}

	/**
	 * Replaces a node with another.
	 *
	 * @param newChild New child.
	 * @param oldChild Old child.
	 * @returns Replaced node.
	 */
	public [PropertySymbol.replaceChild](newChild: Node, oldChild: Node): Node {
		if (newChild[PropertySymbol.proxy]) {
			newChild = newChild[PropertySymbol.proxy];
		}

		if (oldChild[PropertySymbol.proxy]) {
			oldChild = oldChild[PropertySymbol.proxy];
		}

		const self = this[PropertySymbol.proxy] || this;

		// Everything that can fail is checked before the tree changes, as in "ensure pre-replace
		// validity", so that a failed replace leaves the old child where it was.
		if (NodeUtility.isInclusiveAncestor(newChild, self, true)) {
			throw new this[PropertySymbol.window].DOMException(
				"Failed to execute 'replaceChild' on 'Node': The new child element contains the parent.",
				DOMExceptionNameEnum.hierarchyRequestError
			);
		}

		if (oldChild[PropertySymbol.parentNode] !== self) {
			throw new this[PropertySymbol.window].DOMException(
				"Failed to execute 'replaceChild' on 'Node': The node to be replaced is not a child of this node.",
				DOMExceptionNameEnum.notFoundError
			);
		}

		// The old child is removed before the new one is inserted, as "replace a child with node
		// within parent" does. Inserting first makes the tree hold both at once, which fails the
		// checks that only allow a single element on a document.
		let referenceChild = oldChild.nextSibling;

		if (referenceChild === newChild) {
			referenceChild = newChild.nextSibling;
		}

		this[PropertySymbol.removeChild](oldChild);
		this[PropertySymbol.insertBefore](newChild, referenceChild, true);

		return oldChild;
	}

	/**
	 * Compares two nodes.
	 * Two nodes are equal if they have the same type, defining the same attributes, and so on.
	 *
	 * @param node  Node to compare.
	 * @returns boolean - `true` if two nodes are equal.
	 */
	public isEqualNode(node: Node): boolean {
		return NodeUtility.isEqualNode(this, node);
	}

	/**
	 * Converts the node to a string.
	 *
	 * @param listener Listener.
	 */
	public toString(): string {
		return `[object ${this.constructor.name}]`;
	}

	/**
	 * Observeres mutations on the node.
	 *
	 * Used by MutationObserver and internal logic.
	 *
	 * @param listener Listener.
	 */
	public [PropertySymbol.observeMutations](listener: IMutationListener): void {
		if (this[PropertySymbol.mutationListeners] === EMPTY_ARRAY) {
			this[PropertySymbol.mutationListeners] = [listener];
		} else {
			this[PropertySymbol.mutationListeners].push(listener);
		}
		if (listener.options.subtree) {
			const nodes = this[PropertySymbol.nodeArray];
			for (let i = 0, max = nodes.length; i < max; i++) {
				nodes[i][PropertySymbol.observeMutations](listener);
			}
		}
	}

	/**
	 * Stops observing mutations on the node.
	 *
	 * Used by MutationObserver and internal logic.
	 *
	 * @param listener Listener.
	 */
	public [PropertySymbol.unobserveMutations](listener: IMutationListener): void {
		const listeners = this[PropertySymbol.mutationListeners];
		if (listeners.length) {
			const index = listeners.indexOf(listener);
			if (index !== -1) {
				listeners.splice(index, 1);
			}
		}
		if (listener.options.subtree) {
			const nodes = this[PropertySymbol.nodeArray];
			for (let i = 0, max = nodes.length; i < max; i++) {
				nodes[i][PropertySymbol.unobserveMutations](listener);
			}
		}
	}

	/**
	 * Reports a mutation on the node.
	 *
	 * Used by MutationObserver and internal logic.
	 *
	 * @param record Mutation record.
	 */
	public [PropertySymbol.reportMutation](record: MutationRecord): void {
		this[PropertySymbol.clearCache]();

		const mutationListeners = this[PropertySymbol.mutationListeners];

		if (!mutationListeners.length) {
			return;
		}

		for (let i = 0, max = mutationListeners.length; i < max; i++) {
			const mutationListener = mutationListeners[i];
			const callback = mutationListener.callback.deref();
			if (callback) {
				switch (record.type) {
					case MutationTypeEnum.childList:
						if (mutationListener.options.childList) {
							callback(record);
						}
						break;
					case MutationTypeEnum.attributes:
						if (
							mutationListener.options.attributes &&
							(!mutationListener.options.attributeFilter ||
								mutationListener.options.attributeFilter.includes(record.attributeName!))
						) {
							callback(record);
						}
						break;
					case MutationTypeEnum.characterData:
						if (mutationListener.options?.characterData) {
							callback(record);
						}
						break;
				}
			} else {
				mutationListeners.splice(i, 1);
				i--;
				max--;
			}
		}
	}

	/**
	 * Clears query selector cache.
	 */
	public [PropertySymbol.clearCache](): void {
		const isConnected = this[PropertySymbol.isConnected];
		const cache = this[PropertySymbol.cacheData];
		const affectsCache = this[PropertySymbol.affectsCacheList];

		// Increment subtreeVersion using a monotonic counter so versions never collide across different roots.
		// For connected nodes, bumping ownerDocument is O(1) and invalidates all connected caches.
		// For detached nodes, bump nodes that hold a cache.
		if (isConnected) {
			if (cache !== null) {
				this[PropertySymbol.subtreeVersion] = ++nextSubtreeVersion;
			}
			const ownerDoc = this[PropertySymbol.ownerDocument];
			if (ownerDoc && ownerDoc !== <unknown>this) {
				ownerDoc[PropertySymbol.subtreeVersion] = ++nextSubtreeVersion;
			} else if (cache === null) {
				this[PropertySymbol.subtreeVersion] = ++nextSubtreeVersion;
			}
		} else {
			if (cache !== null) {
				this[PropertySymbol.subtreeVersion] = ++nextSubtreeVersion;
			}
			let current: Node | null =
				this[PropertySymbol.parentNode] || (<any>this)[PropertySymbol.host] || null;
			while (current) {
				if (current[PropertySymbol.cacheData] !== null) {
					current[PropertySymbol.subtreeVersion] = ++nextSubtreeVersion;
				}
				current = current[PropertySymbol.parentNode] || (<any>current)[PropertySymbol.host] || null;
			}
		}

		if (cache !== null) {
			if (cache.querySelector.size) {
				for (const item of cache.querySelector.values()) {
					if (item.result) {
						item.result = null;
					}
				}
				cache.querySelector.clear();
			}

			if (cache.querySelectorAll.size) {
				for (const item of cache.querySelectorAll.values()) {
					if (item.result) {
						item.result = null;
					}
				}
				cache.querySelectorAll.clear();
			}

			if (cache.matches.size) {
				for (const item of cache.matches.values()) {
					if (item.result) {
						item.result = null;
					}
				}
				cache.matches.clear();
			}

			if (cache.elementsByTagName.size) {
				for (const item of cache.elementsByTagName.values()) {
					if (item.result) {
						item.result = null;
					}
				}
				cache.elementsByTagName.clear();
			}

			if (cache.elementsByTagNameNS.size) {
				for (const item of cache.elementsByTagNameNS.values()) {
					if (item.result) {
						item.result = null;
					}
				}
				cache.elementsByTagNameNS.clear();
			}

			if (cache.elementByTagName.size) {
				for (const item of cache.elementByTagName.values()) {
					if (item.result) {
						item.result = null;
					}
				}
				cache.elementByTagName.clear();
			}

			if (cache.elementById.size) {
				for (const item of cache.elementById.values()) {
					if (item.result) {
						item.result = null;
					}
				}
				cache.elementById.clear();
			}

			if (cache.computedStyle?.result) {
				cache.computedStyle.result = null;
			}
		}

		const csCache = this[PropertySymbol.computedStyleCache];
		if (csCache !== null) {
			csCache.result = null;
			this[PropertySymbol.computedStyleCache] = null;
		}

		if (affectsCache !== null && affectsCache.length) {
			for (let i = 0, max = affectsCache.length; i < max; i++) {
				affectsCache[i].result = null;
			}
			affectsCache.length = 0;
		}

		// Selectors with a sibling combinator ("+" or "~") make the computed style of an element depend on its previous siblings.
		if (
			isConnected &&
			this[PropertySymbol.nodeType] === NodeTypeEnum.elementNode &&
			this[PropertySymbol.parentNode] !== null &&
			this[PropertySymbol.ownerDocument][PropertySymbol.computedStyleDependsOnSiblings]
		) {
			clearComputedStyleCacheOfFollowingSiblings(
				<Element>(<unknown>(this[PropertySymbol.proxy] || this))
			);
		}
	}

	/**
	 * Called when connected to a node.
	 */
	public [PropertySymbol.connectedToNode](): void {
		const parentNode = this[PropertySymbol.parentNode];
		const parent = parentNode || (<any>this)[PropertySymbol.host];
		const parentConnected = parent[PropertySymbol.isConnected];
		const wasConnected = this[PropertySymbol.isConnected];
		let isConnected = false;
		let isDisconnected = false;

		if (!wasConnected && parentConnected) {
			this[PropertySymbol.isConnected] = true;
			isConnected = true;
		} else if (wasConnected && !parentConnected) {
			this[PropertySymbol.isConnected] = false;
			isDisconnected = true;
		}

		const parentOwnerDocument = parent[PropertySymbol.ownerDocument] || <Document>parent;
		let ownerDocChanged = false;
		if (this[PropertySymbol.ownerDocument] !== parentOwnerDocument) {
			const previousOwnerDocument = this[PropertySymbol.ownerDocument];
			const nodeIterators = previousOwnerDocument
				? previousOwnerDocument[PropertySymbol.nodeIterators]
				: null;

			// Node iterators are registered with the document of their root, so they have to follow the root when it is moved to another document.
			if (nodeIterators !== null && nodeIterators.size) {
				for (const nodeIteratorRef of nodeIterators) {
					const nodeIterator = nodeIteratorRef.deref();
					if (!nodeIterator) {
						nodeIterators.delete(nodeIteratorRef);
					} else if (nodeIterator.root === (this[PropertySymbol.proxy] || this)) {
						nodeIterators.delete(nodeIteratorRef);
						(parentOwnerDocument[PropertySymbol.nodeIterators] ??= new Set()).add(
							nodeIteratorRef
						);
					}
				}
			}

			const newWindow = parent[PropertySymbol.window] || parent[PropertySymbol.defaultView];
			this[PropertySymbol.ownerDocument] = parentOwnerDocument;
			if (this[PropertySymbol.window] !== newWindow) {
				this[PropertySymbol.window] = newWindow;
				if (
					newWindow &&
					this[PropertySymbol.listenersMap] !== null &&
					this[PropertySymbol.listenersMap].capturing.size > 0
				) {
					const captureStateWindow = newWindow[PropertySymbol.window] || newWindow;
					captureStateWindow[PropertySymbol.hasCaptureListeners] = true;
				}
			}
			ownerDocChanged = true;
		}

		let rootNodeChanged = false;
		let parentHasSpecial = false;
		if (parentNode) {
			if (
				parentNode[PropertySymbol.rootNode] !== this[PropertySymbol.rootNode] &&
				this[PropertySymbol.nodeType] !== NodeTypeEnum.documentFragmentNode
			) {
				this[PropertySymbol.rootNode] = parentNode[PropertySymbol.rootNode];
				rootNodeChanged = true;
			}

			if (
				parentNode[PropertySymbol.styleNode] ||
				parentNode[PropertySymbol.textAreaNode] ||
				parentNode[PropertySymbol.formNode] ||
				parentNode[PropertySymbol.selectNode]
			) {
				parentHasSpecial = true;
				const tagName = (<any>this)[PropertySymbol.tagName];

				if (parentNode[PropertySymbol.styleNode] && tagName !== 'STYLE') {
					this[PropertySymbol.styleNode] = parentNode[PropertySymbol.styleNode];
				}

				if (parentNode[PropertySymbol.textAreaNode] && tagName !== 'TEXTAREA') {
					this[PropertySymbol.textAreaNode] = parentNode[PropertySymbol.textAreaNode];
				}

				if (parentNode[PropertySymbol.formNode] && tagName !== 'FORM') {
					this[PropertySymbol.formNode] = parentNode[PropertySymbol.formNode];
				}

				if (parentNode[PropertySymbol.selectNode] && tagName !== 'SELECT') {
					this[PropertySymbol.selectNode] = parentNode[PropertySymbol.selectNode];
				}

				if (this[PropertySymbol.nodeType] === NodeTypeEnum.textNode) {
					if (this[PropertySymbol.textAreaNode]) {
						this[PropertySymbol.textAreaNode][PropertySymbol.resetSelection]();
					}
					if (this[PropertySymbol.styleNode] && (<any>this)[PropertySymbol.data]) {
						this[PropertySymbol.styleNode][PropertySymbol.updateSheet]();
					}
				}
			}
		}

		if (
			!isConnected &&
			!isDisconnected &&
			!ownerDocChanged &&
			!rootNodeChanged &&
			!parentHasSpecial
		) {
			return;
		}

		const nodeArray = this[PropertySymbol.nodeArray];
		const childLen = nodeArray.length;
		if (childLen > 0) {
			// HTMLFormElement and HTMLSelectElement return a Proxy from their constructor.
			// The proxy is the identity handed out by the public API, so it has to be stored
			// as the parent of the child nodes, the same way as in appendChild() and insertBefore().
			const self = this[PropertySymbol.proxy] || this;
			const hasSpecial =
				this[PropertySymbol.styleNode] !== null ||
				this[PropertySymbol.textAreaNode] !== null ||
				this[PropertySymbol.formNode] !== null ||
				this[PropertySymbol.selectNode] !== null;
			const myRootNode = this[PropertySymbol.rootNode];

			if (childLen === 1) {
				const child = nodeArray[0];
				if (child[PropertySymbol.parentNode] !== self) {
					child[PropertySymbol.parentNode] = self;
				}
				if (
					child[PropertySymbol.nodeType] === NodeTypeEnum.textNode &&
					!hasSpecial &&
					child[PropertySymbol.ownerDocument] === parentOwnerDocument
				) {
					child[PropertySymbol.isConnected] = parentConnected;
					if (child[PropertySymbol.rootNode] !== myRootNode) {
						child[PropertySymbol.rootNode] = myRootNode;
					}
				} else {
					child[PropertySymbol.connectedToNode]();
				}
			} else {
				const childNodes = isConnected || isDisconnected ? nodeArray.slice() : nodeArray;
				for (let i = 0; i < childLen; i++) {
					const child = childNodes[i];
					if (child[PropertySymbol.parentNode] !== self) {
						child[PropertySymbol.parentNode] = self;
					}
					if (
						child[PropertySymbol.nodeType] === NodeTypeEnum.textNode &&
						!hasSpecial &&
						child[PropertySymbol.ownerDocument] === parentOwnerDocument
					) {
						child[PropertySymbol.isConnected] = parentConnected;
						if (child[PropertySymbol.rootNode] !== myRootNode) {
							child[PropertySymbol.rootNode] = myRootNode;
						}
					} else {
						child[PropertySymbol.connectedToNode]();
					}
				}
			}
		}

		// eslint-disable-next-line
		if ((<any>this)[PropertySymbol.shadowRoot]) {
			// eslint-disable-next-line
			(<any>this)[PropertySymbol.shadowRoot][PropertySymbol.connectedToNode]();
		}

		if (isConnected) {
			this[PropertySymbol.connectedToDocument]();
		} else if (isDisconnected) {
			this[PropertySymbol.disconnectedFromDocument]();
		}
	}

	/**
	 * Called when disconnected from a node.
	 */
	public [PropertySymbol.disconnectedFromNode](): void {
		const hadRootNode = this[PropertySymbol.rootNode] !== null;
		if (hadRootNode && this[PropertySymbol.nodeType] !== NodeTypeEnum.documentFragmentNode) {
			this[PropertySymbol.rootNode] = null;
		}

		const tagName = (<any>this)[PropertySymbol.tagName];
		let hadSpecial = false;

		if (this[PropertySymbol.styleNode] !== null && tagName !== 'STYLE') {
			this[PropertySymbol.styleNode] = null;
			hadSpecial = true;
		}

		if (this[PropertySymbol.textAreaNode] !== null && tagName !== 'TEXTAREA') {
			this[PropertySymbol.textAreaNode] = null;
			hadSpecial = true;
		}

		if (this[PropertySymbol.formNode] !== null && tagName !== 'FORM') {
			this[PropertySymbol.formNode] = null;
			hadSpecial = true;
		}

		if (this[PropertySymbol.selectNode] !== null && tagName !== 'SELECT') {
			this[PropertySymbol.selectNode] = null;
			hadSpecial = true;
		}

		const wasConnected = this[PropertySymbol.isConnected];
		if (wasConnected) {
			this[PropertySymbol.isConnected] = false;
			this[PropertySymbol.disconnectedFromDocument]();
		}

		if (wasConnected || hadRootNode || hadSpecial) {
			const nodeArray = this[PropertySymbol.nodeArray];
			const childLen = nodeArray.length;
			if (childLen > 0) {
				const self = this[PropertySymbol.proxy] || this;
				const hasSelfSpecial =
					this[PropertySymbol.styleNode] !== null ||
					this[PropertySymbol.textAreaNode] !== null ||
					this[PropertySymbol.formNode] !== null ||
					this[PropertySymbol.selectNode] !== null;
				if (
					wasConnected &&
					!hasSelfSpecial &&
					this[PropertySymbol.window].customElements?.[PropertySymbol.registry]?.size === 0
				) {
					const ownerDoc = this[PropertySymbol.ownerDocument];
					const win = this[PropertySymbol.window];
					const activeElement = ownerDoc ? ownerDoc[PropertySymbol.activeElement] : null;
					const defaultHtmlDfd = win.HTMLElement.prototype[PropertySymbol.disconnectedFromDocument];
					const defaultElDfd = win.Element.prototype[PropertySymbol.disconnectedFromDocument];
					if (childLen === 1) {
						const child = nodeArray[0];
						if (child[PropertySymbol.parentNode] === self) {
							fastDisconnectSubtree(
								child,
								ownerDoc,
								win,
								activeElement,
								defaultHtmlDfd,
								defaultElDfd
							);
						}
					} else {
						for (let i = 0; i < childLen; i++) {
							const child = nodeArray[i];
							if (child && child[PropertySymbol.parentNode] === self) {
								fastDisconnectSubtree(
									child,
									ownerDoc,
									win,
									activeElement,
									defaultHtmlDfd,
									defaultElDfd
								);
							}
						}
					}
				} else if (childLen === 1) {
					const child = nodeArray[0];
					if (child[PropertySymbol.parentNode] === self) {
						if (child[PropertySymbol.nodeType] === NodeTypeEnum.textNode && !hasSelfSpecial) {
							child[PropertySymbol.isConnected] = false;
							if (child[PropertySymbol.rootNode] !== null) {
								child[PropertySymbol.rootNode] = null;
							}
						} else {
							child[PropertySymbol.connectedToNode]();
						}
					}
				} else {
					const childNodes = wasConnected ? nodeArray.slice() : nodeArray;
					for (let i = 0; i < childLen; i++) {
						const child = childNodes[i];
						// Additional check to ensure that the child is still connected to this node before calling connectedToNode
						if (child[PropertySymbol.parentNode] === self) {
							if (child[PropertySymbol.nodeType] === NodeTypeEnum.textNode && !hasSelfSpecial) {
								child[PropertySymbol.isConnected] = false;
								if (child[PropertySymbol.rootNode] !== null) {
									child[PropertySymbol.rootNode] = null;
								}
							} else {
								// We call connectedToNode() to update the child's connection state and trigger any necessary callbacks
								child[PropertySymbol.connectedToNode]();
							}
						}
					}
				}
			}
		}

		// eslint-disable-next-line
		if ((<any>this)[PropertySymbol.shadowRoot]) {
			// eslint-disable-next-line
			(<any>this)[PropertySymbol.shadowRoot][PropertySymbol.disconnectedFromNode]();
		}
	}

	/**
	 * Called when connected to document.
	 */
	public [PropertySymbol.connectedToDocument](): void {
		// eslint-disable-next-line
		if ((<any>this)[PropertySymbol.shadowRoot]) {
			// eslint-disable-next-line
			(<any>this)[PropertySymbol.shadowRoot][PropertySymbol.connectedToDocument]();
		}
	}

	/**
	 * Called when disconnected from document.
	 */
	public [PropertySymbol.disconnectedFromDocument](): void {
		if (this[PropertySymbol.ownerDocument][PropertySymbol.activeElement] === <unknown>this) {
			this[PropertySymbol.ownerDocument][PropertySymbol.clearCache]();
			this[PropertySymbol.ownerDocument][PropertySymbol.activeElement] = null;
		}

		// eslint-disable-next-line
		if ((<any>this)[PropertySymbol.shadowRoot]) {
			// eslint-disable-next-line
			(<any>this)[PropertySymbol.shadowRoot][PropertySymbol.disconnectedFromDocument]();
		}
	}

	/**
	 * @override
	 */
	public override [PropertySymbol.destroy](): void {
		super[PropertySymbol.destroy]();

		if (this[PropertySymbol.isConnected]) {
			this[PropertySymbol.isConnected] = false;
		}

		const nodeArray = this[PropertySymbol.nodeArray];
		for (let i = 0, max = nodeArray.length; i < max; i++) {
			nodeArray[i][PropertySymbol.destroy]();
		}

		if (this[PropertySymbol.mutationListeners] !== EMPTY_ARRAY) {
			this[PropertySymbol.mutationListeners] = EMPTY_ARRAY;
		}
		if (this[PropertySymbol.parentNode] !== null) {
			this[PropertySymbol.parentNode] = null;
		}
		if (this[PropertySymbol.rootNode] !== null) {
			this[PropertySymbol.rootNode] = null;
		}
		if (this[PropertySymbol.styleNode] !== null) {
			this[PropertySymbol.styleNode] = null;
		}
		if (this[PropertySymbol.textAreaNode] !== null) {
			this[PropertySymbol.textAreaNode] = null;
		}
		if (this[PropertySymbol.formNode] !== null) {
			this[PropertySymbol.formNode] = null;
		}
		if (this[PropertySymbol.selectNode] !== null) {
			this[PropertySymbol.selectNode] = null;
		}
		if (nodeArray !== EMPTY_ARRAY) {
			this[PropertySymbol.nodeArray] = EMPTY_ARRAY;
		}
		if (this[PropertySymbol.elementArray] !== EMPTY_ARRAY) {
			this[PropertySymbol.elementArray] = EMPTY_ARRAY;
		}
		if (this[PropertySymbol.childNodes] !== null) {
			this[PropertySymbol.childNodes] = null;
		}
		if (this[PropertySymbol.assignedToSlot] !== null) {
			this[PropertySymbol.assignedToSlot] = null;
		}

		if (
			this[PropertySymbol.cacheData] !== null ||
			this[PropertySymbol.affectsCacheList] !== null ||
			this[PropertySymbol.computedStyleCache] !== null
		) {
			this[PropertySymbol.clearCache]();
		}
	}

	/**
	 * Reports the position of its argument node relative to the node on which it is called.
	 *
	 * @see https://dom.spec.whatwg.org/#dom-node-comparedocumentposition
	 * @param otherNode Other node.
	 */
	public compareDocumentPosition(otherNode: Node): number {
		/**
		 * 1. If this is other, then return zero.
		 */
		if (this === otherNode) {
			return 0;
		}

		/**
		 * 2. Let node1 be other and node2 be this.
		 */
		let node1: Node = otherNode;
		let node2: Node = this[PropertySymbol.proxy] || this;

		/**
		 * 3. Let attr1 and attr2 be null.
		 */
		let attr1 = null;
		let attr2 = null;

		/**
		 * 4. If node1 is an attribute, then set attr1 to node1 and node1 to attr1’s element.
		 */
		if (node1[PropertySymbol.nodeType] === NodeTypeEnum.attributeNode) {
			attr1 = node1;
			node1 = (<Attr>attr1)[PropertySymbol.ownerElement]!;
		}

		/**
		 * 5. If node2 is an attribute, then:
		 * 5.1. Set attr2 to node2 and node2 to attr2’s element.
		 */
		if (node2[PropertySymbol.nodeType] === NodeTypeEnum.attributeNode) {
			attr2 = node2;
			node2 = (<Attr>attr2)[PropertySymbol.ownerElement]!;

			/**
			 * 5.2. If attr1 and node1 are non-null, and node2 is node1, then:
			 */
			if (attr1 !== null && node1 !== null && node2 === node1) {
				/**
				 * 5.2.1. For each attr in node2’s attribute list:
				 */
				for (const attribute of (<Element>node2)[PropertySymbol.attributes][
					PropertySymbol.items
				].values()) {
					/**
					 * 5.2.1.1. If attr equals attr1, then return the result of adding DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC and DOCUMENT_POSITION_PRECEDING.
					 */
					if (NodeUtility.isEqualNode(attribute, attr1)) {
						return (
							Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC | Node.DOCUMENT_POSITION_PRECEDING
						);
					}

					/**
					 * 5.2.1.2. If attr equals attr2, then return the result of adding DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC and DOCUMENT_POSITION_FOLLOWING.
					 */
					if (NodeUtility.isEqualNode(attribute, attr2)) {
						return (
							Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC | Node.DOCUMENT_POSITION_FOLLOWING
						);
					}
				}
			}
		}

		const node2Ancestors: Node[] = [];
		let node2Ancestor: Node = node2;

		while (node2Ancestor) {
			/**
			 * 7. If node1 is an ancestor of node2 […] then return the result of adding DOCUMENT_POSITION_CONTAINS to DOCUMENT_POSITION_PRECEDING.
			 */
			if (node2Ancestor === node1) {
				return Node.DOCUMENT_POSITION_CONTAINS | Node.DOCUMENT_POSITION_PRECEDING;
			}

			node2Ancestors.push(node2Ancestor);
			node2Ancestor = node2Ancestor[PropertySymbol.parentNode]!;
		}

		const node1Ancestors: Node[] = [];
		let node1Ancestor: Node = node1;

		while (node1Ancestor) {
			/**
			 * 8. If node1 is a descendant of node2 […] then return the result of adding DOCUMENT_POSITION_CONTAINED_BY to DOCUMENT_POSITION_FOLLOWING.
			 */
			if (node1Ancestor === node2) {
				return Node.DOCUMENT_POSITION_CONTAINED_BY | Node.DOCUMENT_POSITION_FOLLOWING;
			}

			node1Ancestors.push(node1Ancestor);
			node1Ancestor = node1Ancestor[PropertySymbol.parentNode]!;
		}

		const reverseArrayIndex = (array: Node[], reverseIndex: number): Node => {
			return array[array.length - 1 - reverseIndex];
		};

		const root = reverseArrayIndex(node2Ancestors, 0);

		/**
		 * 6. If node1 or node2 is null, or node1’s root is not node2’s root, then return the result of adding
		 * DOCUMENT_POSITION_DISCONNECTED, DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC, and either
		 * DOCUMENT_POSITION_PRECEDING or DOCUMENT_POSITION_FOLLOWING, with the constraint that this is to be consistent, together.
		 */
		if (!root || root !== reverseArrayIndex(node1Ancestors, 0)) {
			return (
				Node.DOCUMENT_POSITION_DISCONNECTED |
				Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC |
				Node.DOCUMENT_POSITION_FOLLOWING
			);
		}

		// Find the lowest common ancestor
		let commonAncestorIndex = 0;
		const ancestorsMinLength = Math.min(node2Ancestors.length, node1Ancestors.length);

		for (let i = 0; i < ancestorsMinLength; ++i) {
			const node2Ancestor = reverseArrayIndex(node2Ancestors, i);
			const node1Ancestor = reverseArrayIndex(node1Ancestors, i);

			if (node2Ancestor !== node1Ancestor) {
				break;
			}

			commonAncestorIndex = i;
		}

		const commonAncestor = reverseArrayIndex(node2Ancestors, commonAncestorIndex);

		// Indexes within the common ancestor
		let indexes = 0;
		let node2Index = -1;
		let node1Index = -1;
		const node2Node = reverseArrayIndex(node2Ancestors, commonAncestorIndex + 1);
		const node1Node = reverseArrayIndex(node1Ancestors, commonAncestorIndex + 1);

		const computeNodeIndexes = (nodes: Node[]): void => {
			for (const childNode of nodes) {
				computeNodeIndexes(childNode[PropertySymbol.nodeArray]);

				if (childNode === node2Node) {
					node2Index = indexes;
				} else if (childNode === node1Node) {
					node1Index = indexes;
				}

				if (node2Index !== -1 && node1Index !== -1) {
					break;
				}

				indexes++;
			}
		};

		computeNodeIndexes(commonAncestor[PropertySymbol.nodeArray]);

		/**
		 * 9. If node1 is preceding node2, then return DOCUMENT_POSITION_PRECEDING.
		 * 10. Return DOCUMENT_POSITION_FOLLOWING.
		 */
		return node1Index < node2Index
			? Node.DOCUMENT_POSITION_PRECEDING
			: Node.DOCUMENT_POSITION_FOLLOWING;
	}

	/**
	 * Normalizes the sub-tree of the node, i.e. joins adjacent text nodes, and
	 * removes all empty text nodes.
	 *
	 * @see https://developer.mozilla.org/en-US/docs/Web/API/Node/normalize
	 */
	public normalize(): void {
		let child = this.firstChild;
		while (child) {
			if (NodeUtility.isTextNode(child)) {
				// Append text of all following text nodes, and remove them.
				while (NodeUtility.isTextNode(child.nextSibling)) {
					child.data += child.nextSibling.data;
					child.nextSibling.remove();
				}
				// Remove text node if it is still empty.
				if (!child.data.length) {
					const node = child;
					child = child.nextSibling;
					node.remove();
					continue;
				}
			} else {
				// Normalize child nodes recursively.
				child.normalize();
			}
			child = child.nextSibling;
		}
	}

	/**
	 * Determines whether the given node is equal to the current node.
	 *
	 * @see https://developer.mozilla.org/en-US/docs/Web/API/Node/isSameNode
	 * @param node Node to check.
	 * @returns True if the given node is equal to the current node, otherwise false.
	 */
	public isSameNode(node: Node): boolean {
		return this === node;
	}
}

// According to the spec, these properties should be on the prototype.
(<NodeTypeEnum>Node.prototype.ELEMENT_NODE) = NodeTypeEnum.elementNode;
(<NodeTypeEnum>Node.prototype.ATTRIBUTE_NODE) = NodeTypeEnum.attributeNode;

(<NodeTypeEnum>Node.prototype.TEXT_NODE) = NodeTypeEnum.textNode;
(<NodeTypeEnum>Node.prototype.CDATA_SECTION_NODE) = NodeTypeEnum.cdataSectionNode;
(<NodeTypeEnum>Node.prototype.COMMENT_NODE) = NodeTypeEnum.commentNode;
(<NodeTypeEnum>Node.prototype.DOCUMENT_NODE) = NodeTypeEnum.documentNode;
(<NodeTypeEnum>Node.prototype.DOCUMENT_TYPE_NODE) = NodeTypeEnum.documentTypeNode;
(<NodeTypeEnum>Node.prototype.DOCUMENT_FRAGMENT_NODE) = NodeTypeEnum.documentFragmentNode;
(<NodeTypeEnum>Node.prototype.PROCESSING_INSTRUCTION_NODE) = NodeTypeEnum.processingInstructionNode;
(<NodeDocumentPositionEnum>Node.prototype.DOCUMENT_POSITION_CONTAINED_BY) =
	NodeDocumentPositionEnum.containedBy;
(<NodeDocumentPositionEnum>Node.prototype.DOCUMENT_POSITION_CONTAINS) =
	NodeDocumentPositionEnum.contains;
(<NodeDocumentPositionEnum>Node.prototype.DOCUMENT_POSITION_DISCONNECTED) =
	NodeDocumentPositionEnum.disconnect;
(<NodeDocumentPositionEnum>Node.prototype.DOCUMENT_POSITION_FOLLOWING) =
	NodeDocumentPositionEnum.following;
(<NodeDocumentPositionEnum>Node.prototype.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC) =
	NodeDocumentPositionEnum.implementationSpecific;
(<NodeDocumentPositionEnum>Node.prototype.DOCUMENT_POSITION_PRECEDING) =
	NodeDocumentPositionEnum.preceding;

// Default internal properties on prototype to avoid overflowing V8 in-object property slots.
Node.prototype[PropertySymbol.isConnected] = false;
Node.prototype[PropertySymbol.parentNode] = null;
Node.prototype[PropertySymbol.rootNode] = null;
Node.prototype[PropertySymbol.styleNode] = null;
Node.prototype[PropertySymbol.textAreaNode] = null;
Node.prototype[PropertySymbol.formNode] = null;
Node.prototype[PropertySymbol.selectNode] = null;
Node.prototype[PropertySymbol.mutationListeners] = EMPTY_ARRAY;
Node.prototype[PropertySymbol.nodeArray] = EMPTY_ARRAY;
Node.prototype[PropertySymbol.elementArray] = EMPTY_ARRAY;
Node.prototype[PropertySymbol.childNodes] = null;
Node.prototype[PropertySymbol.assignedToSlot] = null;
Node.prototype[PropertySymbol.cacheData] = null;
Node.prototype[PropertySymbol.affectsCacheList] = null;
Node.prototype[PropertySymbol.computedStyleCache] = null;
Node.prototype[PropertySymbol.proxy] = null;
Node.prototype[PropertySymbol.subtreeVersion] = 0;
Node.prototype[PropertySymbol.styleElements] = null;
