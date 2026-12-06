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

		it('Returns the correct "display" for inline, unknown and table elements.', () => {
			document.body.innerHTML =
				'<table><thead><tr><th>h</th></tr></thead><tbody><tr><td>x</td></tr></tbody></table><span>s</span><x-foo>c</x-foo>';

			const expected = {
				td: 'table-cell',
				th: 'table-cell',
				tbody: 'table-row-group',
				thead: 'table-header-group',
				span: 'inline',
				'x-foo': 'inline'
			};

			for (const selector of Object.keys(expected)) {
				expect(window.getComputedStyle(document.querySelector(selector)!).display).toBe(
					(<any>expected)[selector]
				);
			}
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

		it('Resolves a var() chain whose links are declared on different elements.', () => {
			document.documentElement.style.setProperty('--font-sans', 'Inter');
			document.body.innerHTML = `
				<div style="--snap: var(--font-sans)">
					<div id="inner" style="--font-sans: var(--snap); font-family: var(--font-sans)">text</div>
				</div>`;

			const inner = <HTMLElement>document.getElementById('inner');
			const computedStyle = window.getComputedStyle(inner);

			expect(computedStyle.fontFamily).toBe('Inter');
			expect(computedStyle.getPropertyValue('--font-sans')).toBe('Inter');
		});

		it('Substitutes var() in a custom property on the element that declares it.', () => {
			document.documentElement.setAttribute('style', '--size: 1px; --width: var(--size);');
			document.body.appendChild(element);
			element.setAttribute('style', '--size: 2px; width: var(--width); height: var(--size);');

			const computedStyle = window.getComputedStyle(element);

			// --width is computed on <html>, where --size is 1px, and inherited as "1px".
			expect(computedStyle.width).toBe('1px');
			expect(computedStyle.height).toBe('2px');
		});

		it('Resolves custom properties declared later on the same element.', () => {
			document.body.appendChild(element);
			element.setAttribute(
				'style',
				'--a: var(--b) solid; --b: 3px; border: var(--a) var(--c, red); --c: green;'
			);

			const computedStyle = window.getComputedStyle(element);

			expect(computedStyle.getPropertyValue('--a')).toBe('3px solid');
			expect(computedStyle.border).toBe('3px solid green');
		});

		it('Lets an important custom property win over a later declaration.', () => {
			document.body.appendChild(element);
			element.setAttribute('style', '--x: 1px !important; --x: 2px; width: var(--x);');

			const computedStyle = window.getComputedStyle(element);

			expect(computedStyle.getPropertyValue('--x')).toBe('1px');
			expect(computedStyle.width).toBe('1px');
		});

		it('Treats custom properties in a reference cycle as invalid.', () => {
			document.body.appendChild(element);
			element.setAttribute(
				'style',
				'--a: var(--b); --b: var(--a); --c: var(--a, 4px); --d: var(--c); width: var(--a, 5px); height: var(--d);'
			);

			const computedStyle = window.getComputedStyle(element);

			expect(computedStyle.getPropertyValue('--a')).toBe('');
			expect(computedStyle.getPropertyValue('--b')).toBe('');
			expect(computedStyle.getPropertyValue('--c')).toBe('4px');
			expect(computedStyle.width).toBe('5px');
			expect(computedStyle.height).toBe('4px');
		});

		for (const cached of [false, true]) {
			const when = cached ? 'when the parent style is cached' : 'when nothing is cached';

			it(`Passes a custom property invalidated by a cycle down to the children ${when}.`, () => {
				document.documentElement.setAttribute('style', '--a: 1px; --x: 7px;');
				document.body.innerHTML = `
					<div id="parent" style="--a: var(--b); --b: var(--a); --y: var(--x)">
						<div id="child" style="--c: var(--a); --d: var(--a, 6px); padding-top: var(--a, 5px); padding-right: var(--c, 4px); padding-bottom: var(--d); padding-left: var(--y); margin-top: var(--x)"></div>
						<div id="redefined" style="--a: 3px; width: var(--a, 5px)"></div>
					</div>`;

				if (cached) {
					// Computes and caches the style of the parent and its ancestors.
					expect(
						window
							.getComputedStyle(<HTMLElement>document.getElementById('parent'))
							.getPropertyValue('--a')
					).toBe('');
				}

				const child = window.getComputedStyle(<HTMLElement>document.getElementById('child'));

				// --a is invalid on the parent, so the children inherit the
				// guaranteed-invalid value and not the "1px" from <html>.
				expect(child.paddingTop).toBe('5px');
				expect(child.getPropertyValue('--c')).toBe('');
				expect(child.paddingRight).toBe('4px');
				expect(child.getPropertyValue('--d')).toBe('6px');
				expect(child.paddingBottom).toBe('6px');
				// Custom properties that are not part of the cycle are still inherited.
				expect(child.paddingLeft).toBe('7px');
				expect(child.marginTop).toBe('7px');

				const redefined = window.getComputedStyle(
					<HTMLElement>document.getElementById('redefined')
				);

				expect(redefined.width).toBe('3px');
			});
		}

		it('Uses the custom properties of an ancestor that is cached and has since been invalidated.', () => {
			document.documentElement.setAttribute('style', '--a: 1px;');
			document.body.innerHTML = `
				<div id="parent" style="--a: var(--b); --b: var(--a)">
					<div id="child" style="width: var(--a, 5px)"></div>
				</div>`;
			const parent = <HTMLElement>document.getElementById('parent');

			expect(window.getComputedStyle(parent).getPropertyValue('--a')).toBe('');

			parent.setAttribute('style', '--a: 2px');

			expect(window.getComputedStyle(parent).getPropertyValue('--a')).toBe('2px');
			expect(window.getComputedStyle(<HTMLElement>document.getElementById('child')).width).toBe(
				'2px'
			);
		});

		it('Resolves rem against root element font size when ancestor computed style is cached (#2586).', () => {
			document.documentElement.style.fontSize = '10px';
			// Triggers caching on document.documentElement (HTML)
			expect(window.getComputedStyle(document.documentElement).fontSize).toBe('10px');

			document.body.appendChild(element);
			element.style.padding = '0.8rem';

			const computedStyle = window.getComputedStyle(element);
			expect(computedStyle.padding).toBe('8px');
		});

		it('Resolves em against parent element font size when ancestor computed style is cached (#2586).', () => {
			const parent = document.createElement('div');
			parent.style.fontSize = '20px';
			document.body.appendChild(parent);
			// Triggers caching on parent
			expect(window.getComputedStyle(parent).fontSize).toBe('20px');

			parent.appendChild(element);
			element.style.padding = '1.5em';

			const computedStyle = window.getComputedStyle(element);
			expect(computedStyle.padding).toBe('30px');
		});

		it('Resolves em against a cached parent font size inside a shadow root (#2586).', () => {
			const host = document.createElement('div');
			document.body.appendChild(host);
			const shadowRoot = host.attachShadow({ mode: 'open' });
			const parent = document.createElement('div');
			parent.style.fontSize = '20px';
			shadowRoot.appendChild(parent);
			// Triggers caching on parent
			expect(window.getComputedStyle(parent).fontSize).toBe('20px');

			parent.appendChild(element);
			element.style.padding = '1.5em';

			expect(window.getComputedStyle(element).padding).toBe('30px');
		});
	});
});
