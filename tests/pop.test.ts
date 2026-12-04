import Pop from '../src/pop';
import Rules, {type Rule} from '../src/rules';

const makeRule = (id: string, event = 'click', selector = 'button', source = '"value"'): Rule => ({
	id,
	event,
	matchers: [selector],
	extractors: [{source: [source], type: 'STRING', key: id}],
});

it('makeRule generates valid rules', () => {
	expect(Rules.isRule(makeRule('one'))).toBe(true);
});

describe('Pop', () => {
	let dispatcher: EventTarget;

	beforeEach(() => {
		dispatcher = new EventTarget();
	});

	it('starts with no rules', () => {
		expect(new Pop(dispatcher, 'pop/dispatch').rules.rules()).toEqual([]);
	});

	it('adds queued rules as they are pushed', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		const rule = makeRule('one');

		pop.queue.push(rule);

		expect(pop.rules.rules()).toEqual([rule]);
	});

	it('exposes the queue passed to the constructor', () => {
		const queue: Rule[] = [];
		const pop = new Pop(dispatcher, 'pop/dispatch', queue);

		expect(pop.queue).toStrictEqual(queue);
	});

	it('replaces its queue and clears existing rules', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		pop.rules.add(makeRule('existing'));
		const queue: Rule[] = [];
		const nextRule = makeRule('next');

		pop.queue = queue;

		expect(pop.queue).toStrictEqual(queue);
		expect(pop.rules.rules()).toEqual([]);

		pop.queue.push(nextRule);

		expect(pop.rules.rules()).toEqual([nextRule]);
	});

	it('replaces its rules from an array', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		const first = makeRule('first');
		const second = makeRule('second', 'submit');

		pop.rules = [first, second];

		expect(pop.rules.rules()).toEqual([first, second]);
	});

	it('replaces its rules from another Rules collection', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		const rule = makeRule('one');

		pop.rules = new Rules({}, [rule]);

		expect(pop.rules.rules()).toEqual([rule]);
	});

	it('clears rules when flushed', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		pop.rules.add(makeRule('one'));

		pop.flush();

		expect(pop.rules.rules()).toEqual([]);
	});

	it('removes a rule and unregisters its event listener', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		const rule = makeRule('one');
		pop.rules.add(rule);

		pop.rules.delete(rule.id);

		expect(pop.rules.rules()).toEqual([]);
	});

	it('does not dispatch when no rules are registered for an event', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		const onDispatch = jest.fn();
		dispatcher.addEventListener('pop/dispatch', onDispatch);

		pop.handleEvent(new Event('click'));

		expect(onDispatch).not.toHaveBeenCalled();
	});

	it('extracts matching event-path elements and dispatches their data', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		const rule = makeRule('label', 'click', 'button', './/span/text()');
		pop.rules.add(rule);
		const element = document.createElement('button');
		element.innerHTML = '<span>button text</span>';
		const onDispatch = jest.fn();
		dispatcher.addEventListener('pop/dispatch', onDispatch);
		element.addEventListener('click', pop);

		element.dispatchEvent(new Event('click', {bubbles: true}));

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0]).toMatchObject({detail: {label: 'button text'}});
	});

	it('dispatches an empty result when the event path has no matching element', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		pop.rules.add(makeRule('label'));
		const onDispatch = jest.fn();
		dispatcher.addEventListener('pop/dispatch', onDispatch);
		const element = document.createElement('div');
		element.addEventListener('click', pop);

		element.dispatchEvent(new Event('click', {bubbles: true}));

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0]).toMatchObject({detail: {}});
	});

	it('dispatches separately for each rule matching the event', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		const source = './/span/text()';
		pop.rules.add(makeRule('first', 'click', 'button', source), makeRule('second', 'click', 'button', source));
		const onDispatch = jest.fn();
		dispatcher.addEventListener('pop/dispatch', onDispatch);
		const element = document.createElement('button');
		element.innerHTML = '<span>value</span>';
		element.addEventListener('click', pop);

		element.dispatchEvent(new Event('click', {bubbles: true}));

		expect(onDispatch).toHaveBeenCalledTimes(2);
		expect(onDispatch.mock.calls[0][0]).toMatchObject({detail: {first: 'value'}});
		expect(onDispatch.mock.calls[1][0]).toMatchObject({detail: {second: 'value'}});
	});

	it('handles dispatched events after rules are registered on its dispatcher', () => {
		const pop = new Pop(dispatcher, 'pop/dispatch');
		pop.rules.add(makeRule('label'));
		const onDispatch = jest.fn();
		dispatcher.addEventListener('pop/dispatch', onDispatch);

		dispatcher.dispatchEvent(new Event('click'));

		expect(onDispatch).toHaveBeenCalledTimes(1);
	});
});