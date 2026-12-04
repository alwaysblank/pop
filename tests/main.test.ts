import type {Rule} from '../src/rules';

const makeRule = (): Rule => ({
	id: 'preloaded',
	event: 'click',
	matchers: ['button'],
	extractors: [{source: ['"value"'], type: 'STRING', key: 'value'}],
});

const getPop = () => (window as Window & {
	pop?: {
		queue: Rule[];
		rules: {rules(): Rule[]};
	};
}).pop;

describe('main entry point', () => {
	afterEach(() => {
		Reflect.deleteProperty(window, 'pop');
		jest.resetModules();
	});

	it('initializes window.pop with an empty queue when none exists', () => {
		expect.assertions(3);
		jest.isolateModules(() => {
			require('../src/main');
		});

		expect(getPop()).toBeDefined();
		expect(getPop()?.queue).toHaveLength(0);
		expect(getPop()?.rules.rules()).toEqual([]);
	});

	it('initializes window.pop with a preexisting rule queue', () => {
		expect.assertions(2);
		const rule = makeRule();
		(window as Window & {pop?: {queue: Rule[]}}).pop = {queue: [rule]};

		jest.isolateModules(() => {
			require('../src/main');
		});

		expect(getPop()?.queue).not.toContain(rule);
		expect(getPop()?.rules.rules()).toContain(rule);
	});
});