import Rules, {Rule} from '../src/rules';

const makeRule = (): Rule => Rules.createRule(
	'preloaded',
	'click',
	'test/channel',
	[
		{
			selector: 'button',
			action: 'COLLECT',
			collectors: [{
				sources: ['"value"'],
				type: 'STRING',
				key: 'value'
			}],
		}
	],
);

const getPop = () => (window as Window & {
	pop?: {
		queue: Rule[];
		rules: {all(): Rule[]};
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
		expect(getPop()?.rules.all()).toEqual([]);
	});

	it('uses an empty queue when a preexisting pop object has no queue', () => {
		expect.assertions(2);
		(window as unknown as {pop?: {queue?: Rule[]}}).pop = {};

		jest.isolateModules(() => {
			require('../src/main');
		});

		expect(getPop()?.queue).toHaveLength(0);
		expect(getPop()?.rules.all()).toEqual([]);
	});

	it('initializes window.pop with a preexisting rule queue', () => {
		expect.assertions(2);
		const rule = makeRule();
		(window as Window & {pop?: {queue: Rule[]}}).pop = {queue: [rule]};

		jest.isolateModules(() => {
			require('../src/main');
		});

		expect(getPop()?.queue).not.toContain(rule);
		expect(getPop()?.rules.all()).toContain(rule);
	});
});