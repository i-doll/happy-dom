import DOMException from '../../exception/DOMException.js';
import type HTMLInputElement from './HTMLInputElement.js';

/**
 * HTML input element value stepping.
 */
export default class HTMLInputElementValueStepping {
	/**
	 * Steps up or down.
	 *
	 * @param input Input element.
	 * @param direction Direction.
	 * @param [n] Number of times to step.
	 * @returns New value.
	 */
	public static step(input: HTMLInputElement, direction: -1 | 1, n?: number): string | null {
		const type = input.type;
		switch (type) {
			case 'number':
				return this.getNumberValue(input, direction, n);
			case 'date':
			case 'month':
			case 'week':
			case 'time':
			case 'datetime-local':
			case 'range':
				// TODO: Implement support for additional types
				return null;
			default:
				throw new DOMException('This form element is not steppable.');
		}
	}

	/**
	 * Returns the stepped value for "number" input field.
	 *
	 * @see https://html.spec.whatwg.org/multipage/input.html#dom-input-stepup
	 * @param input Input element.
	 * @param direction Direction.
	 * @param [n] Number of times to step.
	 */
	private static getNumberValue(input: HTMLInputElement, direction: -1 | 1, n?: number): string {
		const minValue = input.min;
		const maxValue = input.max;
		const stepValue = input.step;

		let min = minValue !== '' ? Number(minValue) : null;
		let max = maxValue !== '' ? Number(maxValue) : null;
		let step = stepValue !== '' ? Number(stepValue) : 1;
		let valueBeforeStepping = input.valueAsNumber;

		min = min === null || !Number.isFinite(min) ? null : min;
		max = max === null || !Number.isFinite(max) ? null : max;
		step = !Number.isFinite(step) || step === 0 ? 1 : step;
		// "n" is a WebIDL long.
		const count = n === undefined ? 1 : Number.isFinite(n) ? Math.trunc(n) : 0;

		// Preserve value when out of bounds
		if (
			count === 0 ||
			(direction === -1 && min !== null && valueBeforeStepping <= min) ||
			(direction === 1 && max !== null && valueBeforeStepping >= max) ||
			(min !== null && max !== null && min > max)
		) {
			return input.value;
		}

		if (Number.isNaN(valueBeforeStepping)) {
			valueBeforeStepping = 0;

			// Default value when min is above zero
			// (Chromium behaviour, WebKit preserves value on step down)
			if (min !== null && min > 0) {
				return minValue;
			}

			// Default value when max is below zero
			// (Chromium behaviour, WebKit preserves value on step up)
			if (max !== null && max < 0) {
				return maxValue;
			}
		}

		// Steps in scaled integers so that decimal steps don't accumulate floating point errors (e.g. 0.1 + 0.2).
		const scale = Math.max(
			this.getDecimals(valueBeforeStepping),
			this.getDecimals(step),
			min !== null ? this.getDecimals(min) : 0,
			max !== null ? this.getDecimals(max) : 0
		);
		const scaledBase = min !== null ? this.toScaled(min, scale) : BigInt(0);
		const scaledStep = this.toScaled(step, scale);
		const steps = BigInt(count) * BigInt(direction);

		// Previous or next valid step from value
		let value =
			this.roundToStep(
				this.toScaled(valueBeforeStepping, scale) - scaledBase,
				scaledStep,
				direction === 1 ? 'floor' : 'ceil'
			) +
			scaledBase +
			scaledStep * steps;

		// Clamp to min
		if (min !== null && value < scaledBase) {
			value = scaledBase;
		}

		// Clamp to max
		if (max !== null) {
			const scaledMax = this.toScaled(max, scale);
			if (value > scaledMax) {
				value = this.roundToStep(scaledMax - scaledBase, scaledStep, 'floor') + scaledBase;
			}
		}

		return this.fromScaled(value, scale);
	}

	/**
	 * Returns the parts of the shortest decimal representation of a finite number.
	 *
	 * @param value Value.
	 * @returns Sign, digits and the position of the decimal point within the digits.
	 */
	private static getDecimalParts(value: number): {
		negative: boolean;
		digits: string;
		pointPosition: number;
	} {
		const [mantissa, exponent] = String(value).split('e');
		const negative = mantissa.startsWith('-');
		const [integerPart, fractionPart = ''] = (negative ? mantissa.slice(1) : mantissa).split('.');
		return {
			negative,
			digits: integerPart + fractionPart,
			pointPosition: integerPart.length + Number(exponent ?? 0)
		};
	}

	/**
	 * Returns the number of decimals of a finite number.
	 *
	 * @param value Value.
	 * @returns Number of decimals.
	 */
	private static getDecimals(value: number): number {
		const { digits, pointPosition } = this.getDecimalParts(value);
		return Math.max(0, digits.length - pointPosition);
	}

	/**
	 * Converts a finite number to an integer scaled by 10^scale.
	 *
	 * @param value Value.
	 * @param scale Number of decimals to scale by (at least the number of decimals of the value).
	 * @returns Scaled integer.
	 */
	private static toScaled(value: number, scale: number): bigint {
		const { negative, digits, pointPosition } = this.getDecimalParts(value);
		const scaled = BigInt(digits) * BigInt(10) ** BigInt(pointPosition - digits.length + scale);
		return negative ? -scaled : scaled;
	}

	/**
	 * Converts an integer scaled by 10^scale to a decimal string.
	 *
	 * @param value Scaled integer.
	 * @param scale Number of decimals the value is scaled by.
	 * @returns Decimal string.
	 */
	private static fromScaled(value: bigint, scale: number): string {
		const negative = value < BigInt(0);
		const digits = (negative ? -value : value).toString().padStart(scale + 1, '0');
		const integerPart = digits.slice(0, digits.length - scale);
		const fractionPart = digits.slice(digits.length - scale).replace(/0+$/, '');
		const result = fractionPart ? `${integerPart}.${fractionPart}` : integerPart;
		return negative && result !== '0' ? `-${result}` : result;
	}

	/**
	 * Rounds a scaled integer down or up to a multiple of a step.
	 *
	 * @param value Scaled value.
	 * @param step Scaled step.
	 * @param rounding Rounding mode.
	 * @returns Scaled value rounded to a multiple of the step.
	 */
	private static roundToStep(value: bigint, step: bigint, rounding: 'floor' | 'ceil'): bigint {
		const absoluteStep = step < BigInt(0) ? -step : step;
		let quotient = value / absoluteStep;
		const remainder = value % absoluteStep;
		if (remainder !== BigInt(0)) {
			if (rounding === 'floor' && remainder < BigInt(0)) {
				quotient -= BigInt(1);
			} else if (rounding === 'ceil' && remainder > BigInt(0)) {
				quotient += BigInt(1);
			}
		}
		return quotient * absoluteStep;
	}
}
