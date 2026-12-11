import {isCssSelector} from '../src/selector';

describe('selector', () => {
	describe('isCSSSelector', () => {
		it.each([
			['', false],
			[' ', false],
			['.', false],
			['#', false],
			['#0', false],
			['#f', true],
			['#f0', true],
			['*', true],
			['article', true],
			['.file', true],
			['#file', true],
			['[data-state]', true],
			["[data-state='open']", true],
			[".file > select[value='three']", true],
			['main > article + aside ~ section', true],
			['h1, h2, h3', true],
			['li:first-child', true],
			['input:not([disabled])', true],
			['file', true],
			['> div', false],
			['div >', false],
			['div +', false],
			['div,', false],
			['div#', false],
			['[', false],
			['[data-state', false],
			['[data-state=]', false],
			['.file..selected', false],
			[':unknown-pseudo', false],
		])('%s is valid: %s', (selector, isValid) => {
			expect.assertions(1);
			expect(isCssSelector(selector)).toBe(isValid);
		});

		it.each([null, undefined, 0, false, {}, []])('rejects non-string input %p', (selector) => {
			expect.assertions(1);
			expect(isCssSelector(selector)).toBe(false);
		});

		it.each([
			['.cached-valid', true],
			['.cached-invalid[', false],
		])('returns the same result for repeated input %s', (selector, isValid) => {
			expect.assertions(2);
			expect(isCssSelector(selector)).toBe(isValid);
			expect(isCssSelector(selector)).toBe(isValid);
		});
	});
});