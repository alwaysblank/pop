import makeCollectorBuilder, {createCollectorDefinition} from '../src/collector';
import { isStringSource} from "../src/guards";
import {key, sourceString, sourceXpath} from "./test-helpers";

describe('makeExtractionHandler', () => {
	it.each([
		['"hello"', 'hello'],
		['""', ''],
		['string(.//span)', '12'],
		['number(.//span)', 12],
		['number(0)', 0],
		['boolean(.//span)', true],
		['boolean(.//missing)', false],
	])('stores the value returned by source %s', (source, expected) => {
		expect.assertions(2);
		const data = {};
		const element = document.createElement('div');
		element.innerHTML = '<span>12</span>';
		const extract = makeCollectorBuilder(data)(element);

		expect(extract(key('value'), isStringSource(source) ? sourceString(source) : sourceXpath(source))).toBe(true);
		expect(data).toEqual({value: expected});
	});

	it.each(['//*[', 'string(.//missing)'])('does not store a missing XPath result: %s', (source) => {
		expect.assertions(2);
		const data = {};
		const extract = makeCollectorBuilder(data)(document.createElement('div'));
		expect(extract(key('value'), sourceXpath(source))).toBe(false);
		expect(data).toEqual({});
	});
});

describe('createCollectorDefinition', () => {
	it('creates a collector definition from valid sources', () => {
		expect.assertions(1);
		const definition = createCollectorDefinition(key('value'), sourceString('"constant"'), sourceXpath('.//span'));

		expect(definition).toEqual({key: 'value', sources: ['"constant"', './/span']});
	});

	it('rejects an invalid collector definition', () => {
		expect.assertions(1);
		expect(() => createCollectorDefinition(key('value'), sourceXpath('//*['))).toThrow('Invalid collector definition');
	});
});

