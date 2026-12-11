import makeMatcher from '../src/matcher';
import Rules, {Rule} from '../src/rules';

const makeRule = (matchers: string[]): Rule => {
	return Rules.createRule(
		'test-rule',
		'click',
		'test/channel',
		matchers,
		[]
	);
};

describe('matcher', () => {
	it('matches an element with the configured selector', () => {
		expect.assertions(1);
		const element = document.createElement('button');

		expect(makeMatcher(makeRule(['button']))(element)).toBe(true);
	});

	it('matches an element with one of the configured selectors', () => {
		expect.assertions(1);
		const element = document.createElement('button');

		expect(makeMatcher(makeRule(['a', 'button']))(element)).toBe(true);
	});

	it('does not match an element outside the configured selectors', () => {
		expect.assertions(1);
		const element = document.createElement('div');

		expect(makeMatcher(makeRule(['button']))(element)).toBe(false);
	});

	it('ignores invalid selectors when checking valid selectors', () => {
		expect.assertions(1);
		const element = document.createElement('button');

		// Rules.createRule() will throw if rule is invalid, so we build it manually.
		expect(makeMatcher({
			id: 'test-rule',
			trigger: 'click',
			channel: 'test/channel',
			matchers: ['[', 'button'],
			extractors: [],
		})(element)).toBe(true);
	});

	it.each([null, undefined, {}, document, 'button'])('rejects a non-element value: %p', (value) => {
		expect.assertions(1);
		expect(makeMatcher(makeRule(['button']))(value)).toBe(false);
	});
});