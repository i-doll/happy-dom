import type Element from '../nodes/element/Element.js';
import * as PropertySymbol from '../PropertySymbol.js';
import Node from '../nodes/node/Node.js';
import type DocumentType from '../nodes/document-type/DocumentType.js';
import type HTMLTemplateElement from '../nodes/html-template-element/HTMLTemplateElement.js';
import NodeTypeEnum from '../nodes/node/NodeTypeEnum.js';
import type ProcessingInstruction from '../nodes/processing-instruction/ProcessingInstruction.js';
import type DocumentFragment from '../nodes/document-fragment/DocumentFragment.js';
import type ShadowRoot from '../nodes/shadow-root/ShadowRoot.js';
import HTMLElementConfig from '../config/HTMLElementConfig.js';
import HTMLElementConfigContentModelEnum from '../config/HTMLElementConfigContentModelEnum.js';
import XMLEncodeUtility from '../utilities/XMLEncodeUtility.js';

const VOID_OR_RAW_TAGS: { [key: string]: HTMLElementConfigContentModelEnum } = Object.create(null);
for (const tag of Object.keys(HTMLElementConfig)) {
	const cm = (<any>HTMLElementConfig)[tag].contentModel;
	if (
		cm === HTMLElementConfigContentModelEnum.noDescendants ||
		cm === HTMLElementConfigContentModelEnum.rawText
	) {
		VOID_OR_RAW_TAGS[tag] = cm;
	}
}

function serializeAttributes(element: Element): string {
	const attrsMap = element[PropertySymbol.attributesMap];
	const attributes = attrsMap !== null ? attrsMap[PropertySymbol.attrItems] : null;
	const isValue = element[PropertySymbol.isValue];
	if ((!attributes || attributes.size === 0) && !isValue) {
		return '';
	}
	let attrStr = '';
	if (
		isValue &&
		(!attributes ||
			!(attrsMap![PropertySymbol.attrHasNamespaced]
				? attrsMap!.getNamedItem('is') !== null
				: attributes.has('is')))
	) {
		attrStr = ' is="' + XMLEncodeUtility.encodeHTMLAttributeValue(isValue) + '"';
	}
	if (attributes) {
		for (const [key, entry] of attributes) {
			if (typeof entry === 'string') {
				attrStr += ' ' + key + '="' + XMLEncodeUtility.encodeHTMLAttributeValue(entry) + '"';
			} else {
				attrStr +=
					' ' +
					entry[PropertySymbol.name]! +
					'="' +
					XMLEncodeUtility.encodeHTMLAttributeValue(entry[PropertySymbol.value]) +
					'"';
			}
		}
	}
	return attrStr;
}

function serializeNodeFast(root: Node, parentIsRawText: boolean): string {
	const nodeType = root[PropertySymbol.nodeType];
	if (nodeType === NodeTypeEnum.elementNode) {
		const element = <Element>root;
		const prefix = element[PropertySymbol.prefix];
		const localName = element[PropertySymbol.localName]!;
		const contentModel = VOID_OR_RAW_TAGS[localName];
		const tagName = prefix ? `${prefix}:${localName}` : localName;
		const attrStr = serializeAttributes(element);

		if (contentModel === HTMLElementConfigContentModelEnum.noDescendants) {
			return '<' + tagName + attrStr + '>';
		}

		const isRawText = contentModel === HTMLElementConfigContentModelEnum.rawText;
		const childNodes =
			localName === 'template' && !prefix
				? (<DocumentFragment>(<HTMLTemplateElement>root).content)[PropertySymbol.nodeArray]
				: root[PropertySymbol.nodeArray];
		const childLen = childNodes.length;

		if (childLen === 0) {
			return '<' + tagName + attrStr + '></' + tagName + '>';
		}

		if (childLen === 1) {
			const onlyChild = childNodes[0];
			if (onlyChild[PropertySymbol.nodeType] === NodeTypeEnum.textNode) {
				const data: string = (<any>onlyChild)[PropertySymbol.data];
				return (
					'<' +
					tagName +
					attrStr +
					'>' +
					(isRawText ? data : XMLEncodeUtility.encodeTextContent(data)) +
					'</' +
					tagName +
					'>'
				);
			}
			return (
				'<' +
				tagName +
				attrStr +
				'>' +
				serializeNodeFast(onlyChild, isRawText) +
				'</' +
				tagName +
				'>'
			);
		}

		let innerHTML = '';
		for (let i = 0; i < childLen; i++) {
			const child = childNodes[i];
			if (child[PropertySymbol.nodeType] === NodeTypeEnum.textNode) {
				const data: string = (<any>child)[PropertySymbol.data];
				innerHTML += isRawText ? data : XMLEncodeUtility.encodeTextContent(data);
			} else {
				innerHTML += serializeNodeFast(child, isRawText);
			}
		}

		return '<' + tagName + attrStr + '>' + innerHTML + '</' + tagName + '>';
	}

	if (nodeType === NodeTypeEnum.textNode) {
		const data: string = (<any>root)[PropertySymbol.data];
		return parentIsRawText ? data : XMLEncodeUtility.encodeTextContent(data);
	}

	switch (nodeType) {
		case Node.DOCUMENT_FRAGMENT_NODE:
		case Node.DOCUMENT_NODE: {
			let html = '';
			const docNodes = root[PropertySymbol.nodeArray];
			for (let i = 0, max = docNodes.length; i < max; i++) {
				html += serializeNodeFast(docNodes[i], false);
			}
			return html;
		}
		case NodeTypeEnum.commentNode:
			return '<!--' + (<any>root)[PropertySymbol.data] + '-->';
		case NodeTypeEnum.processingInstructionNode:
			return (
				'<!--?' +
				(<ProcessingInstruction>root).target +
				' ' +
				(<any>root)[PropertySymbol.data] +
				'?-->'
			);
		case NodeTypeEnum.documentTypeNode: {
			const doctype = <DocumentType>root;
			const identifier = doctype.publicId ? ' PUBLIC' : doctype.systemId ? ' SYSTEM' : '';
			const publicId = doctype.publicId ? ` "${doctype.publicId}"` : '';
			const systemId = doctype.systemId ? ` "${doctype.systemId}"` : '';
			return `<!DOCTYPE ${doctype.name}${identifier}${publicId}${systemId}>`;
		}
	}

	return '';
}

const DEFAULT_OPTIONS = {
	serializableShadowRoots: false,
	shadowRoots: <ShadowRoot[] | null>null,
	allShadowRoots: false,
	excludeShadowRootTags: <string[] | null>null
};

/**
 * Serializes a node into HTML.
 */
export default class HTMLSerializer {
	private options: {
		serializableShadowRoots: boolean;
		shadowRoots: ShadowRoot[] | null;
		allShadowRoots: boolean;
		excludeShadowRootTags: string[] | null;
	} = DEFAULT_OPTIONS;
	private hasShadowOptions = false;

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
	}) {
		if (options) {
			this.options = {
				serializableShadowRoots: !!options.serializableShadowRoots,
				shadowRoots: options.shadowRoots || null,
				allShadowRoots: !!options.allShadowRoots,
				excludeShadowRootTags: options.excludeShadowRootTags || null
			};
			this.hasShadowOptions =
				this.options.allShadowRoots ||
				this.options.serializableShadowRoots ||
				this.options.shadowRoots !== null;
		}
	}

	/**
	 * Renders an element as HTML.
	 *
	 * @param root Root element.
	 * @returns Result.
	 */
	public serializeToString(root: Node): string {
		if (root[PropertySymbol.nodeType] === NodeTypeEnum.textNode) {
			const parentNode = root[PropertySymbol.parentNode];
			if (parentNode && parentNode[PropertySymbol.nodeType] === NodeTypeEnum.elementNode) {
				const parentCM = VOID_OR_RAW_TAGS[(<Element>parentNode)[PropertySymbol.localName]!];
				if (parentCM === HTMLElementConfigContentModelEnum.rawText) {
					return (<any>root)[PropertySymbol.data];
				}
			}
			return XMLEncodeUtility.encodeTextContent((<any>root)[PropertySymbol.data]);
		}
		if (!this.hasShadowOptions) {
			return serializeNodeFast(root, false);
		}
		return this.serializeNode(root, false);
	}

	/**
	 * Serializes a node into HTML knowing whether its parent has a rawText content model.
	 *
	 * @param root Root node.
	 * @param parentIsRawText Whether parent element is a rawText element.
	 * @returns Serialized HTML.
	 */
	private serializeNode(root: Node, parentIsRawText: boolean): string {
		const nodeType = root[PropertySymbol.nodeType];
		if (nodeType === NodeTypeEnum.elementNode) {
			const element = <Element>root;
			const prefix = element[PropertySymbol.prefix];
			const localName = element[PropertySymbol.localName]!;
			const contentModel = VOID_OR_RAW_TAGS[localName];
			const tagName = prefix ? `${prefix}:${localName}` : localName;
			const attrStr = serializeAttributes(element);

			if (contentModel === HTMLElementConfigContentModelEnum.noDescendants) {
				return '<' + tagName + attrStr + '>';
			}

			const isRawText = contentModel === HTMLElementConfigContentModelEnum.rawText;
			let innerHTML = '';

			// TODO: Should we include closed shadow roots? We are currently only including open shadow roots.
			if (this.hasShadowOptions) {
				const shadowRoot = element[PropertySymbol.shadowRoot];
				if (
					shadowRoot &&
					shadowRoot[PropertySymbol.mode] === 'open' &&
					(this.options.allShadowRoots ||
						(this.options.serializableShadowRoots && shadowRoot[PropertySymbol.serializable]) ||
						this.options.shadowRoots?.includes(shadowRoot)) &&
					(!this.options.excludeShadowRootTags ||
						!this.options.excludeShadowRootTags.includes(tagName))
				) {
					innerHTML += `<template shadowrootmode="${shadowRoot[PropertySymbol.mode]}"${
						shadowRoot[PropertySymbol.serializable] ? ' shadowrootserializable=""' : ''
					}>`;

					const shadowNodes = shadowRoot[PropertySymbol.nodeArray];
					for (let i = 0, max = shadowNodes.length; i < max; i++) {
						innerHTML += this.serializeNode(shadowNodes[i], false);
					}

					innerHTML += '</template>';
				}
			}

			const childNodes =
				localName === 'template' && !prefix
					? (<DocumentFragment>(<HTMLTemplateElement>root).content)[PropertySymbol.nodeArray]
					: root[PropertySymbol.nodeArray];
			const childLen = childNodes.length;

			if (childLen === 1) {
				const onlyChild = childNodes[0];
				if (onlyChild[PropertySymbol.nodeType] === NodeTypeEnum.textNode) {
					const data: string = (<any>onlyChild)[PropertySymbol.data];
					innerHTML += isRawText ? data : XMLEncodeUtility.encodeTextContent(data);
				} else {
					innerHTML += this.serializeNode(onlyChild, isRawText);
				}
			} else if (childLen > 1) {
				for (let i = 0; i < childLen; i++) {
					const child = childNodes[i];
					if (child[PropertySymbol.nodeType] === NodeTypeEnum.textNode) {
						const data: string = (<any>child)[PropertySymbol.data];
						innerHTML += isRawText ? data : XMLEncodeUtility.encodeTextContent(data);
					} else {
						innerHTML += this.serializeNode(child, isRawText);
					}
				}
			}

			return '<' + tagName + attrStr + '>' + innerHTML + '</' + tagName + '>';
		}

		if (nodeType === NodeTypeEnum.textNode) {
			const data: string = (<any>root)[PropertySymbol.data];
			return parentIsRawText ? data : XMLEncodeUtility.encodeTextContent(data);
		}

		switch (nodeType) {
			case Node.DOCUMENT_FRAGMENT_NODE:
			case Node.DOCUMENT_NODE: {
				let html = '';
				const docNodes = root[PropertySymbol.nodeArray];
				for (let i = 0, max = docNodes.length; i < max; i++) {
					html += this.serializeNode(docNodes[i], false);
				}
				return html;
			}
			case NodeTypeEnum.commentNode:
				return '<!--' + (<any>root)[PropertySymbol.data] + '-->';
			case NodeTypeEnum.processingInstructionNode:
				return (
					'<!--?' +
					(<ProcessingInstruction>root).target +
					' ' +
					(<any>root)[PropertySymbol.data] +
					'?-->'
				);
			case NodeTypeEnum.documentTypeNode: {
				const doctype = <DocumentType>root;
				const identifier = doctype.publicId ? ' PUBLIC' : doctype.systemId ? ' SYSTEM' : '';
				const publicId = doctype.publicId ? ` "${doctype.publicId}"` : '';
				const systemId = doctype.systemId ? ` "${doctype.systemId}"` : '';
				return `<!DOCTYPE ${doctype.name}${identifier}${publicId}${systemId}>`;
			}
		}

		return '';
	}
}
