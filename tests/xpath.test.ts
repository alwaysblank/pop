import {ensureLocalXPath, getXPathExpression} from '../src/xpath';

describe('xpath', () => {
	describe('getXPathExpression', () => {
		it('should return a valid expression for a valid path', () => {
			expect.assertions(1);
			expect(getXPathExpression('/html/body/div')).toBeInstanceOf(XPathExpression);
		});

		it.each([
			'\\',
			'',
			'///',
			'/html/body/',
			'//div[',
			'//div[1',
			'//div[=1]',
			'//div]',
			'(',
			')',
			'@',
			'div::',
			'div(',
			"'unterminated",
		])('should fail on an "%s"', (str) => {
			expect.assertions(1);
			expect(getXPathExpression(str)).toBeUndefined();
		});
	});

	describe('ensureLocalXpath', () => {
		it('should add a . if none exists', () => {
			expect.assertions(1);
			expect(ensureLocalXPath('//p')).toBe('.//p');
		});

		it('should not add a . if one already exists', () => {
			expect.assertions(1);
			expect(ensureLocalXPath('.//p')).toBe('.//p');
		});

		it('should return undefined if adding a . results in an invalid path', () => {
			expect.assertions(1);
			expect(ensureLocalXPath('(')).toBeUndefined();
		});
	});
});