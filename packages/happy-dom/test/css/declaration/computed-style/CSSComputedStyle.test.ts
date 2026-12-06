import Window from '../../../../src/window/Window.js';
import type Document from '../../../../src/nodes/document/Document.js';
import type HTMLElement from '../../../../src/nodes/html-element/HTMLElement.js';
import CSSComputedStyle from '../../../../src/css/declaration/computed-style/CSSComputedStyle.js';
import { beforeEach, describe, it, expect } from 'vitest';

describe('CSSComputedStyle', () => {
	let window: Window;
	let document: Document;
	let element: HTMLElement;

	beforeEach(() => {
		window = new Window();
		document = window.document;
		element = document.createElement('div');
	});

	describe('getComputedStyle()', () => {
		it('Is using a cache.', () => {
			document.body.appendChild(element);
			element.setAttribute('style', `border: 2px solid green;border-radius: 2px;font-size: 12px;`);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager).toBe(computedStyle.getComputedStyle());
			element.setAttribute('style', `border: 2px solid green;`);

			expect(computedStyle.getComputedStyle()).not.toBe(propertyManager);
		});

		it('Parses variables correctly.', () => {
			document.body.appendChild(element);
			element.setAttribute(
				'style',
				`--bg-color: rgb(0 128 0 / 1); background-color: var(--bg-color);`
			);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('background-color')?.value).toBe('rgb(0 128 0 / 1)');
		});

		it('Parses nested variables correctly.', () => {
			document.body.appendChild(element);
			element.setAttribute(
				'style',
				`--bg-color-alpha: 1; background-color: rgb(0 128 0 / var(--bg-color-alpha, 1));`
			);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('background-color')?.value).toBe('rgb(0 128 0 / 1)');
		});

		it('Preserves var() with fallback value in a CSS property.', () => {
			document.body.appendChild(element);
			element.setAttribute('style', `width: var(--x, 10px);`);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('width')?.value).toBe('10px');
		});

		it('Preserves var() with nested fallback value (e.g. rgb()) in a CSS property.', () => {
			document.body.appendChild(element);
			element.setAttribute('style', `color: var(--primary, rgb(255, 0, 0));`);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('color')?.value).toBe('rgb(255, 0, 0)');
		});

		it('Uses fallback value for var() with for list of RGB colors in a CSS property.', () => {
			document.body.appendChild(element);
			element.setAttribute('style', `background-color: rgb(var(--my-background, 255, 255, 255));`);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('background-color')?.value).toBe('rgb(255, 255, 255)');
		});

		it('Uses variable when there is a fallback value for var() with for list of RGB colors in a CSS property.', () => {
			document.body.appendChild(element);
			element.setAttribute(
				'style',
				`--my-background: 255, 219, 0; background-color: rgb(var(--my-background, 255, 255, 255));`
			);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('background-color')?.value).toBe('rgb(255, 219, 0)');
		});

		it('Resolves every var() in a value, not only the first one.', () => {
			document.body.appendChild(element);
			element.setAttribute(
				'style',
				`--box: 20px; --gap: 2px; width: calc(5 * var(--box) + 6 * var(--gap)); height: calc(var(--gap) + var(--gap));`
			);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('width')?.value).toBe('calc(5 * 20px + 6 * 2px)');
			expect(propertyManager.get('height')?.value).toBe('calc(2px + 2px)');
		});

		it('Resolves var() with fallback after an earlier var() in a shorthand value.', () => {
			document.body.appendChild(element);
			element.setAttribute('style', `--x: 16px; margin: var(--x) var(--x, 4px) var(--y, 8px);`);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('margin-top')?.value).toBe('16px');
			expect(propertyManager.get('margin-right')?.value).toBe('16px');
			expect(propertyManager.get('margin-bottom')?.value).toBe('8px');
		});

		it('Ignores invalid CSS variable fallback value.', () => {
			document.body.appendChild(element);
			element.setAttribute('style', `width: var(--my-width, invalid);`);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('width')).toBe(null);
		});

		it('Does not hang on cyclic CSS variable references.', () => {
			document.documentElement.style.setProperty('--a', 'var(--b)');
			document.documentElement.style.setProperty('--b', 'var(--a)');

			const computedStyle = window.getComputedStyle(document.documentElement);

			expect(computedStyle.getPropertyValue('--a')).toBe('');
		});

		it('Does not hang on cyclic CSS variable references with fallback values.', () => {
			document.documentElement.style.setProperty('--a', 'var(--b, red)');
			document.documentElement.style.setProperty('--b', 'var(--a, blue)');

			const computedStyle = window.getComputedStyle(document.documentElement);

			expect(computedStyle.getPropertyValue('--a')).toBe('');
		});

		it('Uses the fallback value of a property referencing a CSS variable in a cycle.', () => {
			document.body.appendChild(element);
			element.setAttribute(
				'style',
				`--a: var(--b, red); --b: var(--a, blue); background-color: var(--a, green);`
			);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('background-color')?.value).toBe('green');
			expect(propertyManager.get('--a')).toBeNull();
		});

		it('Parses a CSS variable used multiple times in the value of another CSS variable.', () => {
			document.documentElement.style.setProperty('--zero', '0px');
			document.documentElement.style.setProperty(
				'--position',
				'var(--zero) var(--zero) var(--zero) var(--zero)'
			);

			const computedStyle = window.getComputedStyle(document.documentElement);

			expect(computedStyle.getPropertyValue('--position')).toBe('0px 0px 0px 0px');
		});

		it('Parses CSS variables referencing the same CSS variable.', () => {
			document.documentElement.style.setProperty('--zero', '0px');
			document.documentElement.style.setProperty('--top', 'var(--zero)');
			document.documentElement.style.setProperty('--left', 'var(--zero)');
			document.documentElement.style.setProperty('--position', 'var(--top) var(--left)');

			const computedStyle = window.getComputedStyle(document.documentElement);

			expect(computedStyle.getPropertyValue('--position')).toBe('0px 0px');
		});

		it('Parses a CSS variable used multiple times in a property value.', () => {
			document.body.appendChild(element);
			element.setAttribute(
				'style',
				`--color: 128; background-color: rgb(var(--color) var(--color) var(--color) / 1);`
			);

			const computedStyle = new CSSComputedStyle(element);
			const propertyManager = computedStyle.getComputedStyle();

			expect(propertyManager.get('background-color')?.value).toBe('rgb(128 128 128 / 1)');
		});

		it('Handles nested computed-style lookup triggered by em/rem media queries.', () => {
			const style = document.createElement('style');
			style.textContent = '@media (min-width: 1em) { div { color: red; } }';
			document.head.appendChild(style);
			document.body.appendChild(element);

			const cs = window.getComputedStyle(element);
			expect(cs.color).toBe('red');
		});

		it('Preserves source order across nested conditional rules.', () => {
			const style = document.createElement('style');
			style.textContent =
				'@supports (display: block) { .unused {} .x { color: red; } @supports (display: block) { .x { color: blue; } } }';
			document.head.appendChild(style);
			element.className = 'x';
			document.body.appendChild(element);

			const cs = window.getComputedStyle(element);
			expect(cs.color).toBe('blue');
		});

		it('Applies tag stylesheet rules to SVG elements including mixed-case tag names.', () => {
			const style = document.createElement('style');
			style.textContent = 'rect { fill: red; } linearGradient { opacity: 0.5; }';
			document.head.appendChild(style);

			const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
			const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
			const grad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
			svg.appendChild(rect);
			svg.appendChild(grad);
			document.body.appendChild(svg);

			expect(window.getComputedStyle(rect).fill).toBe('red');
			expect(window.getComputedStyle(grad).opacity).toBe('0.5');
		});

		it('Preserves inherited CSS custom properties when an intermediate ancestor is cached first.', () => {
			document.documentElement.style.setProperty('--theme', 'red');
			const parent = document.createElement('div');
			const child = document.createElement('span');
			child.setAttribute('style', 'color: var(--theme);');
			parent.appendChild(child);
			document.body.appendChild(parent);

			// Cache parent before computing child's style.
			expect(window.getComputedStyle(parent).display).toBe('block');
			expect(window.getComputedStyle(child).color).toBe('red');

			// Also verify shadow-DOM general path after caching a light-DOM ancestor.
			const host = document.createElement('div');
			const shadow = host.attachShadow({ mode: 'open' });
			const shadowSpan = document.createElement('span');
			shadowSpan.setAttribute('style', 'color: var(--theme);');
			shadow.appendChild(shadowSpan);
			parent.appendChild(host);

			expect(window.getComputedStyle(host).display).toBe('block');
			expect(window.getComputedStyle(shadowSpan).color).toBe('red');
		});

		it('Unregisters descendant style elements from their original shadow root when a wrapper is moved out.', () => {
			const host = document.createElement('div');
			const shadow = host.attachShadow({ mode: 'open' });
			const wrapper = document.createElement('div');
			const style = document.createElement('style');
			style.textContent = 'span { color: red; }';
			wrapper.appendChild(style);
			const shadowSpan = document.createElement('span');
			shadow.appendChild(wrapper);
			shadow.appendChild(shadowSpan);
			document.body.appendChild(host);

			expect(window.getComputedStyle(shadowSpan).color).toBe('red');

			// Move the wrapper (ancestor-driven disconnection) out of the shadow root.
			document.head.appendChild(wrapper);

			expect(window.getComputedStyle(shadowSpan).color).toBe('');

			// Verify SVGStyleElement inside a moved wrapper as well.
			const svgWrapper = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
			const svgStyle = document.createElementNS('http://www.w3.org/2000/svg', 'style');
			svgStyle.textContent = 'span { color: blue; }';
			svgWrapper.appendChild(svgStyle);
			shadow.appendChild(svgWrapper);

			expect(window.getComputedStyle(shadowSpan).color).toBe('blue');

			document.body.appendChild(svgWrapper);

			expect(window.getComputedStyle(shadowSpan).color).toBe('');
		});
	});
});
