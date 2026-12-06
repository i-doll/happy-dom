const GET_SIMPLE_VARIABLE_REGEXP = /^var\(\s*(--(?:\\.|[^,)\s\\])+)\s*\)$/;
const GET_FALLBACK_VARIABLE_REGEXP = /^var\(\s*(--(?:\\.|[^,)\s\\])+),\s*(.+)\)$/;
const RESOLVE_REGEXP = /var\(\s*(--(?:\\.|[^,)\s\\])+),?|(\()|(\))/;

/**
 * CSS variable formatter.
 */
export default class CSSVariableFormatter {
	/**
	 * Formats CSS variable.
	 *
	 * @param value Value containing CSS variable.
	 * @returns Parsed value.
	 */
	public static getVariable(value: string): string | null {
		// Fast reject: CSS variables always start with 'var('
		if (
			value.length < 7 ||
			value.charCodeAt(0) !== 118 ||
			value.charCodeAt(1) !== 97 ||
			value.charCodeAt(2) !== 114 ||
			value.charCodeAt(3) !== 40
		) {
			return null;
		}
		const simpleVariableMatch = value.match(GET_SIMPLE_VARIABLE_REGEXP);

		if (simpleVariableMatch) {
			return `var(${simpleVariableMatch[1]})`;
		}

		const variableMatch = value.match(GET_FALLBACK_VARIABLE_REGEXP);

		if (variableMatch) {
			const fallbackValue = variableMatch[2].trim();
			return `var(${variableMatch[1]}, ${this.getVariable(fallbackValue) || fallbackValue})`;
		}

		return null;
	}

	/**
	 * Resolves CSS variables into it's value.
	 *
	 * Custom properties taking part in a reference cycle are invalid at computed-value time, so they resolve to an empty value and their fallbacks are not used.
	 *
	 * @param value Value containing CSS variable.
	 * @param cssVariables CSS variables.
	 * @param [name] Name of the property the value belongs to. Used for detecting cycles when it is a custom property.
	 * @returns Parsed value.
	 */
	public static resolveVariables(
		value: string,
		cssVariables: { [k: string]: string },
		name?: string
	): string {
		const isCustomProperty = !!name && name.startsWith('--');
		const referenceChain = new Set<string>(isCustomProperty ? [name] : []);
		const cycleStarts = new Set<string>();
		const resolved = this.resolveVariablesInChain(value, cssVariables, referenceChain, cycleStarts);
		return isCustomProperty && cycleStarts.has(name) ? '' : resolved;
	}

	/**
	 * Resolves CSS variables, tracking the chain of custom properties being resolved.
	 *
	 * A reference to a property already in the chain closes a cycle. Every property in the chain from that property onwards is then invalid, which is signalled to the callers through "cycleStarts".
	 *
	 * @param value Value containing CSS variable.
	 * @param cssVariables CSS variables.
	 * @param referenceChain Names of the custom properties currently being resolved.
	 * @param cycleStarts Names of the custom properties that cycles have been closed at, which haven't been unwound yet.
	 * @returns Parsed value.
	 */
	private static resolveVariablesInChain(
		value: string,
		cssVariables: { [k: string]: string },
		referenceChain: Set<string>,
		cycleStarts: Set<string>
	): string {
		const regexp = new RegExp(RESOLVE_REGEXP, 'g');
		let match: RegExpMatchArray | null;
		let variable: {
			parentheses: number;
			name: string;
			index: number;
			fallbackIndex: number;
		} | null = null;
		let parentheses = 0;

		while ((match = regexp.exec(value)) != null) {
			if (match[1] && !variable) {
				variable = {
					parentheses,
					name: match[1],
					index: match.index!,
					fallbackIndex: match.index! + match[0].length
				};
			}

			if (match[1] || match[2]) {
				parentheses++;
			} else if (match[3]) {
				parentheses--;
			}

			if (variable && variable.parentheses === parentheses) {
				const variableName = variable.name;

				// Cyclic reference - E.g. "--a: var(--b); --b: var(--a);"
				if (referenceChain.has(variableName)) {
					cycleStarts.add(variableName);
					return '';
				}

				let variableValue = cssVariables[variableName];

				if (variableValue) {
					referenceChain.add(variableName);
					variableValue = this.resolveVariablesInChain(
						variableValue,
						cssVariables,
						referenceChain,
						cycleStarts
					);
					referenceChain.delete(variableName);

					if (cycleStarts.size) {
						if (!cycleStarts.has(variableName)) {
							// This value is part of a cycle that is still being unwound.
							return '';
						}
						// The cycle started at the referenced variable, which makes it invalid, but not this value.
						cycleStarts.delete(variableName);
						variableValue = '';
					}
				}

				const resolvedValue =
					variableValue ||
					this.resolveVariablesInChain(
						value.substring(variable.fallbackIndex, match.index).trim(),
						cssVariables,
						referenceChain,
						cycleStarts
					);
				if (cycleStarts.size) {
					return '';
				}

				// The rest of the value may hold further var() references (e.g. "calc(var(--a) + var(--b))").
				const rest = this.resolveVariablesInChain(
					value.substring(match.index! + match[0].length),
					cssVariables,
					referenceChain,
					cycleStarts
				);
				if (cycleStarts.size) {
					return '';
				}

				return `${value.substring(0, variable.index)}${resolvedValue}${rest}`;
			}
		}

		return value;
	}
}
