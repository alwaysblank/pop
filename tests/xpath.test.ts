import {createXPathExpression, makeXPathParserBuilder} from "../src/xpath";
import {sourceXpath} from "./test-helpers";

describe('getXPathExpression', () => {
    it('should return a valid expression for a valid path', () => {
        expect.assertions(1);
        expect(createXPathExpression('/html/body/div')).toBeInstanceOf(XPathExpression);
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
        expect(createXPathExpression(str)).toBeUndefined();
    });
});
describe('makeXPathParser', () => {
    beforeEach(jest.resetAllMocks);
    it('targeting context element', () => {
        expect.assertions(8);
        const element = document.createElement('div');
        element.setAttribute('data-value', '12');
        element.innerHTML = '<span data-value="13" data-child="true">13</span><div data-value="14"></div>';

        // Match root div if it meets the condition.
        expect(makeXPathParserBuilder(element)(sourceXpath('string(self::div[@data-value="12"]/@data-value)'))).toBe('12');
        // Fail to match root div if it does not meet condition.
        expect(makeXPathParserBuilder(element)(sourceXpath('string(self::div[@data-value="14"]/@data-value)'))).toBeUndefined();
        // Current node (.) cannot be tested in this way; use `self::<test>`.
        expect(makeXPathParserBuilder(element)(sourceXpath('string(self::span/@data-value)'))).toBeUndefined();
        // Return [data-value] attribute of the current (result) element.
        expect(makeXPathParserBuilder(element)(sourceXpath('string(./@data-value)'))).toBe('12');
        // Current (result) element has no [data-child] attribute.
        expect(makeXPathParserBuilder(element)(sourceXpath('string(./@data-child)'))).toBeUndefined();
        // Return the first item with a [data-value] attribute.
        expect(makeXPathParserBuilder(element)(sourceXpath('string((.//@data-value)[1])'))).toBe('12');
        // Return the first item with a [data-child] attribute.
        expect(makeXPathParserBuilder(element)(sourceXpath('string((.//@data-child)[1])'))).toBe('true');
        // Return span beneath current (result) element.
        expect(makeXPathParserBuilder(element)(sourceXpath('string((./span/@data-value)[1])'))).toBe('13');
    });

    it.each([
        ['string(.//span)', '12'],
        ['number(.//span)', 12],
        ['boolean(.//span)', true],
        ['number(0)', 0],
        ['boolean(.//missing)', false],
    ])('evaluates an XPath value from its result: %s', (path, expected) => {
        expect.assertions(1);
        const element = document.createElement('div');
        element.innerHTML = '<span>12</span>';

        expect(makeXPathParserBuilder(element)(sourceXpath(path))).toBe(expected);
    });

    it('returns undefined for a non-finite XPath number', () => {
        expect.assertions(1);
        expect(makeXPathParserBuilder(document.createElement('div'))(sourceXpath("number('not a number')"))).toBeUndefined();
    });

    it('returns undefined for an invalid XPath', () => {
        expect.assertions(1);
        expect(makeXPathParserBuilder(document.createElement('div'))(sourceXpath('//*['))).toBeUndefined();
    });

    it('returns undefined when XPath evaluation produces a node set', () => {
        expect.assertions(1);
        const element = document.createElement('div');
        element.innerHTML = '<span>value</span>';
        expect(makeXPathParserBuilder(element)(sourceXpath('.//span'))).toBeUndefined();
    });

    it('returns undefined when XPath evaluation throws', () => {
        expect.assertions(1);
        const evaluate = jest.spyOn(XPathExpression.prototype, 'evaluate').mockImplementation(() => {
            throw new Error('evaluation failed');
        });

        try {
            expect(makeXPathParserBuilder(document.createElement('div'))(sourceXpath('.//span'))).toBeUndefined();
        } finally {
            evaluate.mockRestore();
        }
    });
});
