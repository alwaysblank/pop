import {getUUID, logger, objectHasProps, unquote} from '../src/util';
import {PropertyRule} from "../src/types";

describe('objectHasProps', () => {
	it.each([
		[{}, true],
		[{sandwich: 'string'} as PropertyRule, true],
		[{cost: 'number'} as PropertyRule, true],
		[{good: 'boolean'} as PropertyRule, true],
		[{toppings: 'array'} as PropertyRule, true],
		[{preparation: 'object'} as PropertyRule, true],
		[{handler: 'function'} as PropertyRule, true],
		[{notes: 'any'} as PropertyRule, true],
		[{preparation: 'object', notes: 'number'} as PropertyRule, false],
		[{nonexistent: 'string'} as PropertyRule, false],
		[{nonexistent: 'undefined'} as PropertyRule, true],
	])(`%j should be %s`, (props, result) => {
		expect.assertions(1);
		const object = {
			sandwich: 'reuben',
			cost: 2.50,
			good: true,
			toppings: ['sauerkraut', 'russian dressing' ],
			preparation: {
				'step1': 'heat frying pan',
			},
			handler: () => undefined,
			notes: 'good sandwich',
		};
		expect(objectHasProps(object, props)).toBe(result);
	});

	it.each([
		[null, false],
		['not an object', false],
	])('rejects non-object value %p', (value, expected) => {
		expect.assertions(1);
		expect(objectHasProps(value, {})).toBe(expected);
	});

	it.each([
		[{toppings: 'not an array'}, {toppings: 'array'} as PropertyRule],
		[{preparation: null}, {preparation: 'object'} as PropertyRule],
		[{preparation: 'not an object'}, {preparation: 'object'} as PropertyRule],
		[{handler: 'not a function'}, {handler: 'function'} as PropertyRule],
	])('rejects an invalid property type in %p', (value, props) => {
		expect.assertions(1);
		expect(objectHasProps(value, props)).toBe(false);
	});
});

describe('getUUID', () => {
	const cryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

	afterEach(() => {
		if (cryptoDescriptor) {
			Object.defineProperty(globalThis, 'crypto', cryptoDescriptor);
		} else {
			Reflect.deleteProperty(globalThis, 'crypto');
		}
	});

	it('uses crypto.randomUUID when available', () => {
		expect.assertions(2);
		const randomUUID = jest.fn(() => '00000000-0000-4000-8000-000000000000');
		Object.defineProperty(globalThis, 'crypto', {
			configurable: true,
			value: {randomUUID} as unknown as Crypto,
		});

		expect(getUUID()).toBe('00000000-0000-4000-8000-000000000000');
		expect(randomUUID).toHaveBeenCalledTimes(1);
	});

	it('uses the random-values fallback when crypto.randomUUID throws', () => {
		expect.assertions(3);
		const randomUUID = jest.fn(() => {
			throw new Error('randomUUID unavailable');
		});
		const getRandomValues = jest.fn((values: Uint8Array) => {
			values[0] = 0;
			return values;
		});
		Object.defineProperty(globalThis, 'crypto', {
			configurable: true,
			value: {randomUUID, getRandomValues} as unknown as Crypto,
		});

		expect(getUUID()).toBe('00000000-0000-4000-8000-000000000000');
		expect(randomUUID).toHaveBeenCalledTimes(1);
		expect(getRandomValues).toHaveBeenCalledTimes(31);
	});
});

describe('unquote', () => {
	it.each([
		['"value"', 'value'],
		['""', ''],
		['value', 'value'],
		["'value'", "'value'"],
	])('removes surrounding double quotes from %p', (value, expected) => {
		expect.assertions(1);
		expect(unquote(value)).toBe(expected);
	});
});

describe('logger', () => {
	afterEach(jest.clearAllMocks);

	describe('console', () => {
		it.each([
			['info' as Parameters<typeof logger>[0], 'logging to info', [1,2,3]],
			['debug' as Parameters<typeof logger>[0], 'logging to debug', [1,2,3]],
			['warn' as Parameters<typeof logger>[0], 'logging to warn', [1,2,3]],
			['error' as Parameters<typeof logger>[0], 'logging to error', [1,2,3]],
		])('logging to console %s', (level, message, ...args) => {
			expect.assertions(2);
			logger(level, message, ...args);
			const mock = console['info' === level ? 'log' : level];
			expect(mock).toHaveBeenCalledWith(message, ...args);
			expect(window.pop_logger).toBeUndefined();
		});

		it('should not log when level is invalid', () => {
			expect.assertions(5);
			logger('invalid' as Parameters<typeof logger>[0], 'logging to invalid');
			expect(console.log).not.toHaveBeenCalled();
			expect(console.debug).not.toHaveBeenCalled();
			expect(console.warn).not.toHaveBeenCalled();
			expect(console.error).not.toHaveBeenCalled();
			expect(window.pop_logger).toBeUndefined();
		});
	});

	describe('custom', () => {
		beforeEach(() => {
			window.pop_logger = {
				info: jest.fn(),
				debug: jest.fn(),
				warn: jest.fn(),
				error: jest.fn(),
			};
		});

		it.each([
			['info' as Parameters<typeof logger>[0], 'logging to custom info'],
			['debug' as Parameters<typeof logger>[0], 'logging to custom debug'],
			['warn' as Parameters<typeof logger>[0], 'logging to custom warn'],
			['error' as Parameters<typeof logger>[0], 'logging to custom error'],
		])('logging to custom %s', (level, message, ...args) => {
			expect.assertions(2);
			logger(level, message, ...args);
			if(!window.pop_logger || !(level in window.pop_logger)) {
				fail('pop_logger not initialized or level not found');
			}
			expect(window.pop_logger[level]).toHaveBeenCalledWith(message, ...args);
			const mock = console['info' === level ? 'log' : level];
			expect(mock).not.toHaveBeenCalled();
		});

		it('should not log when level is invalid', () => {
			expect.assertions(8);
			logger('invalid' as Parameters<typeof logger>[0], 'logging to invalid');
			if(!window.pop_logger) {
				fail('pop_logger not initialized');
			}
			expect(window.pop_logger.info).not.toHaveBeenCalled();
			expect(window.pop_logger.debug).not.toHaveBeenCalled();
			expect(window.pop_logger.warn).not.toHaveBeenCalled();
			expect(window.pop_logger.error).not.toHaveBeenCalled();
			expect(console.log).not.toHaveBeenCalled();
			expect(console.debug).not.toHaveBeenCalled();
			expect(console.warn).not.toHaveBeenCalled();
			expect(console.error).not.toHaveBeenCalled();
		});
	});
});