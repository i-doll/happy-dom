import * as PropertySymbol from '../PropertySymbol.js';
import DocumentImplementation from '../nodes/document/Document.js';
import HTMLDocumentImplementation from '../nodes/html-document/HTMLDocument.js';
import XMLDocumentImplementation from '../nodes/xml-document/XMLDocument.js';
import DocumentFragmentImplementation from '../nodes/document-fragment/DocumentFragment.js';
import TextImplementation from '../nodes/text/Text.js';
import CommentImplementation from '../nodes/comment/Comment.js';
import ImageImplementation from '../nodes/html-image-element/Image.js';
import AudioImplementation from '../nodes/html-audio-element/Audio.js';
import MutationObserverImplementation from '../mutation-observer/MutationObserver.js';
import MessagePortImplementation from '../event/MessagePort.js';
import CSSStyleSheetImplementation from '../css/CSSStyleSheet.js';
import DOMExceptionImplementation from '../exception/DOMException.js';
import HeadersImplementation from '../fetch/Headers.js';
import RequestImplementation from '../fetch/Request.js';
import ResponseImplementation from '../fetch/Response.js';
import EventTargetImplementation from '../event/EventTarget.js';
import XMLHttpRequestUploadImplementation from '../xml-http-request/XMLHttpRequestUpload.js';
import XMLHttpRequestEventTargetImplementation from '../xml-http-request/XMLHttpRequestEventTarget.js';
import AbortControllerImplementation from '../fetch/AbortController.js';
import AbortSignalImplementation from '../fetch/AbortSignal.js';
import FormDataImplementation from '../form-data/FormData.js';
import PermissionStatusImplementation from '../permissions/PermissionStatus.js';
import XMLHttpRequestImplementation from '../xml-http-request/XMLHttpRequest.js';
import DOMParserImplementation from '../dom-parser/DOMParser.js';
import RangeImplementation from '../range/Range.js';
import VTTCueImplementation from '../nodes/html-media-element/VTTCue.js';
import TextTrackImplementation from '../nodes/html-media-element/TextTrack.js';
import TextTrackListImplementation from '../nodes/html-media-element/TextTrackList.js';
import TextTrackCueImplementation from '../nodes/html-media-element/TextTrackCue.js';
import RemotePlaybackImplementation from '../nodes/html-media-element/RemotePlayback.js';
import FileReaderImplementation from '../file/FileReader.js';
import MediaStreamImplementation from '../nodes/html-media-element/MediaStream.js';
import MediaStreamTrackImplementation from '../nodes/html-media-element/MediaStreamTrack.js';
import CanvasCaptureMediaStreamTrackImplementation from '../nodes/html-canvas-element/CanvasCaptureMediaStreamTrack.js';
import URLImplementation from '../url/URL.js';
import WebSocketImplementation from '../web-socket/WebSocket.js';
import ImageDataImplementation from '../canvas/ImageData.js';
import OffscreenCanvasImplementation from '../canvas/OffscreenCanvas.js';
import DOMMatrixReadOnlyImplementation from '../dom/dom-matrix/DOMMatrixReadOnly.js';
import DOMMatrixImplementation from '../dom/dom-matrix/DOMMatrix.js';
import DOMPointReadOnlyImplementation from '../dom/DOMPointReadOnly.js';
import DOMPointImplementation from '../dom/DOMPoint.js';
import AnimationImplementation from '../animation/Animation.js';
import KeyframeEffectImplementation from '../animation/KeyframeEffect.js';
/* eslint-disable jsdoc/require-jsdoc */
const CLASS_FACTORIES = [
    [
        'Document',
        (window) => {
            class Document extends DocumentImplementation {
            }
            Document.prototype[PropertySymbol.window] = window;
            return Document;
        }
    ],
    [
        'XMLDocument',
        (window) => {
            class XMLDocument extends XMLDocumentImplementation {
            }
            XMLDocument.prototype[PropertySymbol.window] = window;
            return XMLDocument;
        }
    ],
    [
        'DocumentFragment',
        (window) => {
            class DocumentFragment extends DocumentFragmentImplementation {
            }
            DocumentFragment.prototype[PropertySymbol.window] = window;
            return DocumentFragment;
        }
    ],
    [
        'Text',
        (window) => {
            class Text extends TextImplementation {
            }
            Text.prototype[PropertySymbol.window] = window;
            return Text;
        }
    ],
    [
        'Comment',
        (window) => {
            class Comment extends CommentImplementation {
            }
            Comment.prototype[PropertySymbol.window] = window;
            return Comment;
        }
    ],
    [
        'Image',
        (window) => {
            class Image extends ImageImplementation {
            }
            Image.prototype[PropertySymbol.window] = window;
            return Image;
        }
    ],
    [
        'Audio',
        (window) => {
            class Audio extends AudioImplementation {
            }
            Audio.prototype[PropertySymbol.window] = window;
            return Audio;
        }
    ],
    [
        'MutationObserver',
        (window) => {
            class MutationObserver extends MutationObserverImplementation {
            }
            MutationObserver.prototype[PropertySymbol.window] = window;
            return MutationObserver;
        }
    ],
    [
        'MessagePort',
        (window) => {
            class MessagePort extends MessagePortImplementation {
            }
            MessagePort.prototype[PropertySymbol.window] = window;
            return MessagePort;
        }
    ],
    [
        'CSSStyleSheet',
        (window) => {
            class CSSStyleSheet extends CSSStyleSheetImplementation {
            }
            CSSStyleSheet.prototype[PropertySymbol.window] = window;
            return CSSStyleSheet;
        }
    ],
    [
        'DOMException',
        () => {
            class DOMException extends DOMExceptionImplementation {
            }
            return DOMException;
        }
    ],
    [
        'Headers',
        (window) => {
            class Headers extends HeadersImplementation {
            }
            Headers.prototype[PropertySymbol.window] = window;
            return Headers;
        }
    ],
    [
        'Request',
        (window) => {
            class Request extends RequestImplementation {
            }
            Request.prototype[PropertySymbol.window] = window;
            return Request;
        }
    ],
    [
        'Response',
        (window) => {
            class Response extends ResponseImplementation {
            }
            Response.prototype[PropertySymbol.window] = window;
            Response[PropertySymbol.window] = window;
            return Response;
        }
    ],
    [
        'EventTarget',
        (window) => {
            class EventTarget extends EventTargetImplementation {
            }
            EventTarget.prototype[PropertySymbol.window] = window;
            return EventTarget;
        }
    ],
    [
        'XMLHttpRequestUpload',
        (window) => {
            class XMLHttpRequestUpload extends XMLHttpRequestUploadImplementation {
            }
            XMLHttpRequestUpload.prototype[PropertySymbol.window] = window;
            return XMLHttpRequestUpload;
        }
    ],
    [
        'XMLHttpRequestEventTarget',
        (window) => {
            class XMLHttpRequestEventTarget extends XMLHttpRequestEventTargetImplementation {
            }
            XMLHttpRequestEventTarget.prototype[PropertySymbol.window] = window;
            return XMLHttpRequestEventTarget;
        }
    ],
    [
        'AbortController',
        (window) => {
            class AbortController extends AbortControllerImplementation {
            }
            AbortController.prototype[PropertySymbol.window] = window;
            return AbortController;
        }
    ],
    [
        'AbortSignal',
        (window) => {
            class AbortSignal extends AbortSignalImplementation {
            }
            AbortSignal.prototype[PropertySymbol.window] = window;
            AbortSignal[PropertySymbol.window] = window;
            return AbortSignal;
        }
    ],
    [
        'FormData',
        (window) => {
            class FormData extends FormDataImplementation {
            }
            FormData.prototype[PropertySymbol.window] = window;
            return FormData;
        }
    ],
    [
        'PermissionStatus',
        (window) => {
            class PermissionStatus extends PermissionStatusImplementation {
            }
            PermissionStatus.prototype[PropertySymbol.window] = window;
            return PermissionStatus;
        }
    ],
    [
        'XMLHttpRequest',
        (window) => {
            class XMLHttpRequest extends XMLHttpRequestImplementation {
            }
            XMLHttpRequest.prototype[PropertySymbol.window] = window;
            return XMLHttpRequest;
        }
    ],
    [
        'DOMParser',
        (window) => {
            class DOMParser extends DOMParserImplementation {
            }
            DOMParser.prototype[PropertySymbol.window] = window;
            return DOMParser;
        }
    ],
    [
        'Range',
        (window) => {
            class Range extends RangeImplementation {
            }
            Range.prototype[PropertySymbol.window] = window;
            return Range;
        }
    ],
    [
        'VTTCue',
        (window) => {
            class VTTCue extends VTTCueImplementation {
            }
            VTTCue.prototype[PropertySymbol.window] = window;
            return VTTCue;
        }
    ],
    [
        'TextTrack',
        (window) => {
            class TextTrack extends TextTrackImplementation {
            }
            TextTrack.prototype[PropertySymbol.window] = window;
            return TextTrack;
        }
    ],
    [
        'TextTrackList',
        (window) => {
            class TextTrackList extends TextTrackListImplementation {
            }
            TextTrackList.prototype[PropertySymbol.window] = window;
            return TextTrackList;
        }
    ],
    [
        'TextTrackCue',
        (window) => {
            class TextTrackCue extends TextTrackCueImplementation {
            }
            TextTrackCue.prototype[PropertySymbol.window] = window;
            return TextTrackCue;
        }
    ],
    [
        'RemotePlayback',
        (window) => {
            class RemotePlayback extends RemotePlaybackImplementation {
            }
            RemotePlayback.prototype[PropertySymbol.window] = window;
            return RemotePlayback;
        }
    ],
    [
        'FileReader',
        (window) => {
            class FileReader extends FileReaderImplementation {
            }
            FileReader.prototype[PropertySymbol.window] = window;
            return FileReader;
        }
    ],
    [
        'MediaStream',
        (window) => {
            class MediaStream extends MediaStreamImplementation {
            }
            MediaStream.prototype[PropertySymbol.window] = window;
            return MediaStream;
        }
    ],
    [
        'MediaStreamTrack',
        (window) => {
            class MediaStreamTrack extends MediaStreamTrackImplementation {
            }
            MediaStreamTrack.prototype[PropertySymbol.window] = window;
            return MediaStreamTrack;
        }
    ],
    [
        'CanvasCaptureMediaStreamTrack',
        (window) => {
            class CanvasCaptureMediaStreamTrack extends CanvasCaptureMediaStreamTrackImplementation {
            }
            CanvasCaptureMediaStreamTrack.prototype[PropertySymbol.window] = window;
            return CanvasCaptureMediaStreamTrack;
        }
    ],
    [
        'URL',
        (window) => {
            class URL extends URLImplementation {
            }
            URL.prototype[PropertySymbol.window] = window;
            return URL;
        }
    ],
    [
        'WebSocket',
        (window) => {
            class WebSocket extends WebSocketImplementation {
            }
            WebSocket.prototype[PropertySymbol.window] = window;
            return WebSocket;
        }
    ],
    [
        'ImageData',
        (window) => {
            class ImageData extends ImageDataImplementation {
            }
            ImageData.prototype[PropertySymbol.window] = window;
            return ImageData;
        }
    ],
    [
        'OffscreenCanvas',
        (window) => {
            class OffscreenCanvas extends OffscreenCanvasImplementation {
            }
            OffscreenCanvas.prototype[PropertySymbol.window] = window;
            return OffscreenCanvas;
        }
    ],
    [
        'DOMMatrixReadOnly',
        (window) => {
            class DOMMatrixReadOnly extends DOMMatrixReadOnlyImplementation {
            }
            DOMMatrixReadOnly.prototype[PropertySymbol.window] = window;
            return DOMMatrixReadOnly;
        }
    ],
    [
        'DOMMatrix',
        (window) => {
            class DOMMatrix extends DOMMatrixImplementation {
            }
            DOMMatrix.prototype[PropertySymbol.window] = window;
            return DOMMatrix;
        }
    ],
    [
        'DOMPointReadOnly',
        (window) => {
            class DOMPointReadOnly extends DOMPointReadOnlyImplementation {
            }
            DOMPointReadOnly.prototype[PropertySymbol.window] = window;
            return DOMPointReadOnly;
        }
    ],
    [
        'DOMPoint',
        (window) => {
            class DOMPoint extends DOMPointImplementation {
            }
            DOMPoint.prototype[PropertySymbol.window] = window;
            return DOMPoint;
        }
    ],
    [
        'Animation',
        (window) => {
            class Animation extends AnimationImplementation {
            }
            Animation.prototype[PropertySymbol.window] = window;
            return Animation;
        }
    ],
    [
        'KeyframeEffect',
        (window) => {
            class KeyframeEffect extends KeyframeEffectImplementation {
            }
            KeyframeEffect.prototype[PropertySymbol.window] = window;
            return KeyframeEffect;
        }
    ]
];
/* eslint-enable jsdoc/require-jsdoc */
const LAZY_CLASS_DESCRIPTORS = {};
for (const [name, factory] of CLASS_FACTORIES) {
    LAZY_CLASS_DESCRIPTORS[name] = {
        configurable: true,
        enumerable: true,
        get() {
            const cls = factory(this);
            Object.defineProperty(this, name, {
                value: cls,
                configurable: true,
                enumerable: true,
                writable: true
            });
            return cls;
        },
        set(value) {
            Object.defineProperty(this, name, {
                value,
                configurable: true,
                enumerable: true,
                writable: true
            });
        }
    };
}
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
    static getLazyClassDescriptors() {
        return LAZY_CLASS_DESCRIPTORS;
    }
    /**
     * Installs lazy class getters once on BrowserWindow.prototype.
     *
     * @param prototype BrowserWindow prototype.
     */
    static installLazyClassesOnPrototype(prototype) {
        Object.defineProperties(prototype, LAZY_CLASS_DESCRIPTORS);
    }
    /**
     * Extends classes with a "window" property.
     *
     * @param window Window.
     */
    static extendClasses(window) {
        /* eslint-disable jsdoc/require-jsdoc */
        // HTMLDocument is used immediately during BrowserWindow construction.
        // All other 43 extended classes are lazily instantiated via BrowserWindow.prototype getters.
        class HTMLDocument extends HTMLDocumentImplementation {
        }
        HTMLDocument.prototype[PropertySymbol.window] = window;
        window.HTMLDocument = HTMLDocument;
        /* eslint-enable jsdoc/require-jsdoc */
    }
}
//# sourceMappingURL=WindowContextClassExtender.js.map