import makeMatcher from '../src/matcher';
import type {Rule} from '../src/rules';

const makeRule = (matchers: string[]): Rule => ({
	id: 'test-rule',
	event: 'click',
	matchers,
	extractors: [],
});

describe('matcher', () => {
	it('matches an element with the configured selector', () => {
		const element = document.createElement('button');

		expect(makeMatcher(makeRule(['button']))(element)).toBe(true);
	});

	it('matches an element with one of the configured selectors', () => {
		const element = document.createElement('button');

		expect(makeMatcher(makeRule(['a', 'button']))(element)).toBe(true);
	});

	it('does not match an element outside the configured selectors', () => {
		const element = document.createElement('div');

		expect(makeMatcher(makeRule(['button']))(element)).toBe(false);
	});

	it('ignores invalid selectors when checking valid selectors', () => {
		const element = document.createElement('button');

		expect(makeMatcher(makeRule(['[', 'button']))(element)).toBe(true);
	});

	it.each([null, undefined, {}, document, 'button'])('rejects a non-element value: %p', (value) => {
		expect(makeMatcher(makeRule(['button']))(value)).toBe(false);
	});
});