import makeCollectorBuilder, {
	isCollectorDefinition,
	isMatcherDefinition,
	isStringSource,
	isXPathSource,
	makeMatcher,
	makeXPathParserBuilder,
	type CollectorDefinition,
	type Type, ResultType, MatcherAction,
} from '../src/collector';
const {STRING, NUMBER} = ResultType;
const {COLLECT, COLLECT_THEN_TERMINATE, TERMINATE} = MatcherAction;

describe('extractor', () => {
	describe('source validation', () => {
	it.each(['"text"', '""'])('recognizes a quoted string source: %s', (source) => {
		expect.assertions(1);
		expect(isStringSource(source)).toBe(true);
	});

	it.each(['text', "'text'", '"unfinished'])('rejects a non-literal string source: %s', (source) => {
		expect.assertions(1);
		expect(isStringSource(source)).toBe(false);
	});

	it('recognizes a valid XPath source', () => {
		expect.assertions(1);
		expect(isXPathSource('.//span')).toBe(true);
	});

	it('rejects an invalid XPath source', () => {
		expect.assertions(1);
		expect(isXPathSource('//*[')).toBe(false);
	});

	it('recognizes a valid extractor definition', () => {
		expect.assertions(1);
		const definition: CollectorDefinition = {
			sources: ['"constant"', './/span'],
			type: STRING,
			key: 'value',
		};

		expect(isCollectorDefinition(definition)).toBe(true);
	});

	it.each([
		{},
		{source: '"constant"', type: STRING, key: 'value'},
		{source: ['not a source'], type: STRING, key: 'value'},
		{source: ['"constant"'], type: 999, key: 'value'},
	])('rejects an invalid extractor definition: %p', (definition) => {
		expect.assertions(1);
		expect(isCollectorDefinition(definition)).toBe(false);
	});
});

	describe('matcher validation', () => {
		it.each([
			[{selector: 'button', action: COLLECT, collectors: [{sources: ['"value"'], type: STRING, key: 'value'}]}, true],
			[{selector: 'button', action: COLLECT_THEN_TERMINATE, collectors: []}, true],
			[{selector: 'button', action: TERMINATE}, true],
			[{}, false],
			[{selector: 1, action: TERMINATE}, false],
			[{selector: 'button', action: 1}, false],
			[{selector: 'button', action: COLLECT}, false],
			[{selector: 'button', action: COLLECT, collectors: 'not an array'}, false],
			[{selector: 'button', action: COLLECT, collectors: [{}]}, false],
			[{selector: 'button', action: 999}, false],
		])('validates matcher definition %p', (definition, expected) => {
			expect.assertions(1);
			expect(isMatcherDefinition(definition)).toBe(expected);
		});
	});

	describe('makeMatcher', () => {
		it('creates each matcher variant and rejects invalid collectors', () => {
			const collectors: CollectorDefinition[] = [{sources: ['"value"'], type: STRING, key: 'value'}];
			expect(makeMatcher(COLLECT, 'button', collectors)).toEqual({action: COLLECT, selector: 'button', collectors});
			expect(makeMatcher(COLLECT_THEN_TERMINATE, 'button', collectors)).toEqual({action: COLLECT_THEN_TERMINATE, selector: 'button', collectors});
			expect(makeMatcher(TERMINATE, 'button')).toEqual({action: TERMINATE, selector: 'button'});
			expect(() => makeMatcher(COLLECT, 'button', [{sources: ['//*['], type: STRING, key: 'value'}])).toThrow('Invalid matcher definition');
		});
	});

	describe('makeXPathParser', () => {
		beforeEach(jest.resetAllMocks);
		it('targeting context element', () => {
			expect.assertions(9);
			const element = document.createElement('div');
			element.setAttribute('data-value', '12');
			element.innerHTML = '<span data-value="13" data-child="true">13</span><div data-value="14"></div>';

			// Match root div if it meets the condition.
			expect(makeXPathParserBuilder(element)(STRING)('self::div[@data-value="12"]/@data-value')).toBe('12');
			// Current node (.) cannot be tested in this way; use `self::<test>`.
			expect(makeXPathParserBuilder(element)(STRING)('.div[@data-value="12"]/@data-value')).toBeUndefined()
			// Fail to match root div if it does not meet condition.
			expect(makeXPathParserBuilder(element)(STRING)('self::div[@data-value="14"]/@data-value')).toBeUndefined();
			// Current node (.) cannot be tested in this way; use `self::<test>`.
			expect(makeXPathParserBuilder(element)(STRING)('./[@data-value="14"]/@data-value')).toBeUndefined();
			// Return [data-value] attribute of the current (result) element.
			expect(makeXPathParserBuilder(element)(STRING)('./@data-value')).toBe('12');
			// Current (result) element has no [data-child] attribute.
			expect(makeXPathParserBuilder(element)(STRING)('./@data-child')).toBeUndefined();
			// Return the first item with a [data-value] attribute.
			expect(makeXPathParserBuilder(element)(STRING)('.//@data-value')).toBe('12');
			// Return the first item with a [data-child] attribute.
			expect(makeXPathParserBuilder(element)(STRING)('.//@data-child')).toBe('true');
			// Return span beneath current (result) element.
			expect(makeXPathParserBuilder(element)(STRING)('./span/@data-value')).toBe('13');
		});

		it.each([
			[STRING, 'string(.//span)', '12'],
			[NUMBER, 'number(.//span)', 12],
			[ResultType.BOOLEAN, 'boolean(.//span)', true],
		])('evaluates a %s XPath value', (type, path, expected) => {
			expect.assertions(1);
			const element = document.createElement('div');
			element.innerHTML = '<span>12</span>';

			expect(makeXPathParserBuilder(element)(type)(path)).toBe(expected);
		});

		it('returns undefined for a non-finite XPath number', () => {
			expect.assertions(1);
			expect(makeXPathParserBuilder(document.createElement('div'))(NUMBER)("number('not a number')")).toBeUndefined();
		});

		it('returns undefined for an invalid XPath', () => {
			expect.assertions(1);
			expect(makeXPathParserBuilder(document.createElement('div'))(STRING)('//*[')).toBeUndefined();
		});

		it('returns undefined when XPath evaluation produces an unexpected result type', () => {
			expect.assertions(1);
			const evaluate = jest.spyOn(XPathExpression.prototype, 'evaluate').mockReturnValue({
				resultType: XPathResult.NUMBER_TYPE,
			} as XPathResult);

			try {
				expect(makeXPathParserBuilder(document.createElement('div'))(STRING)('.//span')).toBeUndefined();
			} finally {
				evaluate.mockRestore();
			}
		});

		it('returns undefined for an unsupported XPath result type', () => {
			expect.assertions(1);
			const evaluate = jest.spyOn(XPathExpression.prototype, 'evaluate').mockReturnValue({
				resultType: undefined,
			} as unknown as XPathResult);

			try {
				expect(makeXPathParserBuilder(document.createElement('div'))(999 as Type)('.//span')).toBeUndefined();
			} finally {
				evaluate.mockRestore();
			}
		});

		it('returns undefined when XPath evaluation throws', () => {
			expect.assertions(1);
			const evaluate = jest.spyOn(XPathExpression.prototype, 'evaluate').mockImplementation(() => {
				throw new Error('evaluation failed');
			});

			try {
				expect(makeXPathParserBuilder(document.createElement('div'))(STRING)('.//span')).toBeUndefined();
			} finally {
				evaluate.mockRestore();
			}
		});
	});

	describe('makeExtractionHandler', () => {
		const passthrough = (t: unknown) => t as string|boolean|number;

		it('stores a quoted string source under its key', () => {
			expect.assertions(2);
			const data = {};
			const element = document.createElement('div');
			const extract = makeCollectorBuilder(data)(element)(STRING);

			expect(extract('label', '"hello"', passthrough)).toBe(true);
			expect(data).toEqual({label: 'hello'});
		});

		it('stores an XPath value under its key', () => {
			expect.assertions(2);
			const data = {};
			const element = document.createElement('div');
			element.innerHTML = '<span>12</span>';
			const extract = makeCollectorBuilder(data)(element)(NUMBER);

			expect(extract('count', 'count(.//span)', passthrough)).toBe(true);
			expect(data).toEqual({count: 1});
		});

		it('passes an invalid XPath source to the converter as undefined', () => {
			const data = {};
			const extract = makeCollectorBuilder(data)(document.createElement('div'))(STRING);
			const converter = jest.fn(() => 'fallback');

			expect(extract('value', '//*[', converter)).toBe(true);
			expect(converter).toHaveBeenCalledWith(undefined);
			expect(data).toEqual({value: 'fallback'});
		});

		it('converters that throw errors result in `false`', () => {
			expect.assertions(2);
			const data = {};
			const element = document.createElement('div');
			const extract = makeCollectorBuilder(data)(element)(STRING);
			expect(extract('key', 'not a source', () => { throw new Error() } )).toBe(false);
			expect(data).toEqual({});
		});

		it('does not store a value that cannot be conformed to its type', () => {
			expect.assertions(2);
			const data = {};
			const extract = makeCollectorBuilder(data)(document.createElement('div'))(NUMBER);
			expect(extract('key', '"not a number"', () => { throw new Error() })).toBe(false);
			expect(data).toEqual({});
		});
	});
});