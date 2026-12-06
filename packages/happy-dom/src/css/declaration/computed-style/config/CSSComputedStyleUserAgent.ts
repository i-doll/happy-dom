/**
 * User agent rules that depend on more than the tag name of an element.
 *
 * "attribute" is an attribute the element must have for the selector to be able to match, which avoids running the selector for most elements.
 */
export default <
	Array<{ attribute: string; selector: string; cssText: string; important: boolean }>
>[
	{
		attribute: 'popover',
		selector: '[popover]:not(:popover-open)',
		cssText: 'display: none !important;',
		important: true
	}
];
