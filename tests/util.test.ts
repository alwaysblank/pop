import {objectHasProps, PropertyRule} from '../src/util';

describe('objectHasProps', () => {
	it.each([
		[{}, true],
		[{sandwich: 'string'} as PropertyRule, true],
		[{cost: 'number'} as PropertyRule, true],
		[{good: 'boolean'} as PropertyRule, true],
		[{toppings: 'array'} as PropertyRule, true],
		[{preparation: 'object'} as PropertyRule, true],
		[{notes: 'any'} as PropertyRule, true],
		[{preparation: 'object', notes: 'number'} as PropertyRule, false],
		[{nonexistent: 'string'} as PropertyRule, false],
		[{nonexistent: 'undefined'} as PropertyRule, true],
	])(`%j should be %s`, (props, result) => {
		const object = {
			sandwich: 'reuben',
			cost: 2.50,
			good: true,
			toppings: ['sauerkraut', 'russian dressing' ],
			preparation: {
				'step1': 'heat frying pan',
			},
			notes: 'good sandwich',
		};
		expect(objectHasProps(object, props)).toBe(result);
	});
});