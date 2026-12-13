import {createRule} from '../src/ruleset';
import createPop from '../src/pop';

import {MatcherAction} from "../src/matcher";
import {Rule} from "../src/types";
import {channel, getPop, key, selector, sourceString, trigger, uniqueId} from "./test-helpers";

const makeRule = (): Rule => createRule(trigger('click'), channel('test/channel'), [
	{
		selector: selector('button'),
		action: MatcherAction.COLLECT,
		collectors: [{
			sources: [sourceString('"value"')],
			key: key('value')
		}],
	}
], uniqueId('preloaded'));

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

	it('retains a preexisting Pop instance', () => {
		expect.assertions(1);
		const pop = createPop(window);
		// @ts-ignore -- The type that defines this is in `main.ts` which has not been imported at this point.
		window.pop = pop;

		jest.isolateModules(() => {
			require('../src/main');
		});

		expect(getPop()).toBe(pop);
	});
});