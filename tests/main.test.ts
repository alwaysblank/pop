import {createRule, Rule} from '../src/ruleset';
import {MatcherAction, ResultType} from '../src/collector';

const makeRule = (): Rule => createRule(
	'preloaded',
	'click',
	'test/channel',
	[
		{
			selector: 'button',
			action: MatcherAction.COLLECT,
			collectors: [{
				sources: ['"value"'],
				type: ResultType.STRING,
				key: 'value'
			}],
		}
	],
);

const getPop = () => (window as Window & {
	pop?: {
		rules: {all(): Rule[]};
	};
}).pop;

describe('main entry point', () => {
	afterEach(() => {
		Reflect.deleteProperty(window, 'pop');
		jest.resetModules();
	});

	it('initializes window.pop with an empty queue when none exists', () => {
		expect.assertions(2);
		jest.isolateModules(() => {
			require('../src/main');
		});

		expect(getPop()).toBeDefined();
		expect(getPop()?.rules.all()).toEqual([]);
	});

	it('uses an empty queue when a preexisting pop object has no queue', () => {
		expect.assertions(1);
		// @ts-expect-error -- The type that defines this is in `main.ts` which has not been imported at this point.
		window.pop = {};

		jest.isolateModules(() => {
			require('../src/main');
		});

		expect(getPop()?.rules.all()).toEqual([]);
	});

	it('initializes window.pop with a preexisting rule queue', () => {
		expect.assertions(1);
		const rule = makeRule();
		// @ts-ignore -- The type that defines this is in `main.ts` which has not been imported at this point.
		window.pop = {rules: [rule]};

		jest.isolateModules(() => {
			require('../src/main');
		});

		expect(getPop()?.rules.all()).toContain(rule);
	});
});