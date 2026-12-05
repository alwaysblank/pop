import Pop from '../src/pop';
import Rules, {type Rule} from '../src/rules';
import queue from '../src/queue';

const makeRule = (id: string, trigger: string = 'click', channel: string = 'test/channel', selector = 'button', source = '"value"'): Rule => {
	return Rules.createRule(
		id,
		trigger,
		channel,
		[selector],
		[{source: [source], type: 'STRING', key: id}],
	)
};

const getDispatcher = () => {
	const doc = new DocumentFragment();
	const hubElement = document.createElement('div');
	hubElement.id = 'hub-element';
	hubElement.innerHTML = `<h1>Heading</h1><div><p>Paragraph Content</p><button type="submit"><span>Submit</span></button></div>`;
	doc.appendChild(hubElement);
	return hubElement;
}

describe('Pop', () => {
	let dispatcher: HTMLElement;

	const clickButton = () => {
		const button = dispatcher.querySelector('button');
		expect(button).toBeInstanceOf(HTMLButtonElement);
		button?.click();
	}

	beforeEach(() => {
		dispatcher = getDispatcher();
	});

	it('starts with no rules', () => {
		expect.assertions(1);
		expect(new Pop(dispatcher).rules.all()).toEqual([]);
	});

	it('adds queued rules as they are pushed', () => {
		expect.assertions(2);
		const pop = new Pop(dispatcher);
		const rule = makeRule('one');

		pop.queue.push(rule);

		expect(pop.rules.all()).toEqual([rule]);
		expect(pop.queue.length).toBe(0);
	});

	it('exposes the queue passed to the constructor', () => {
		expect.assertions(1);
		const queue: Rule[] = [];
		const pop = new Pop(dispatcher, queue);

		expect(pop.queue).toBe(queue);
	});

	it('replacing queue adds items', () => {
		expect.assertions(4);
		const pop = new Pop(dispatcher);
		const existingRule = makeRule('existing');
		pop.rules.add(existingRule);
		const queue: Rule[] = [];
		const nextRule = makeRule('next');

		pop.queue = queue;

		expect(pop.queue).toBe(queue);
		expect(pop.rules.all()).toEqual([existingRule]);

		pop.queue.push(nextRule);

		expect(pop.rules.all()).toEqual([existingRule, nextRule]);
		expect(pop.queue.length).toBe(0);
	});

	it('cannot replace rules', () => {
		expect.assertions(1);
		const pop = new Pop(dispatcher);
		const first = makeRule('first');
		const second = makeRule('second', 'submit');

		expect(() => pop.rules = [first, second] as never).toThrow(new TypeError('Cannot set rules property'));
	});

	it('clears rules when flushed', () => {
		expect.assertions(1);
		const pop = new Pop(dispatcher);
		pop.rules.add(makeRule('one'));

		pop.flush();

		expect(pop.rules.all()).toEqual([]);
	});

	it('removes a rule and unregisters its event listener', () => {
		expect.assertions(7);
		const pop = new Pop(dispatcher);
		const listener = jest.fn();
		const rule = makeRule('one');

		dispatcher.addEventListener('test/channel', listener);

		pop.rules.add(rule);

		// Event listener exists.
		expect(listener).not.toHaveBeenCalled();
		clickButton();
		expect(listener).toHaveBeenCalledTimes(1);

		pop.rules.delete(rule.id);

		// Event listener does not exist.
		expect(listener).toHaveBeenCalledTimes(1);
		clickButton();
		expect(listener).toHaveBeenCalledTimes(1);

		// Rule is removed.
		expect(pop.rules.all()).toEqual([]);
	});

	it('does not dispatch when no rules are registered for an event', () => {
		expect.assertions(2);
		const pop = new Pop(dispatcher);
		const handler = jest.spyOn(pop, 'handleEvent');

		clickButton();

		expect(handler).not.toHaveBeenCalled();
	});

	it('tracks rule event and sends payload', () => {
		expect.assertions(7);
		const control = jest.fn();
		const onDispatch = jest.fn();

		// We track on our own to make sure this event bubbles up.
		dispatcher.addEventListener('click', control);
		clickButton();
		expect(control).toHaveBeenCalledTimes(1);
		expect(onDispatch).not.toHaveBeenCalled();

		const pop = new Pop(dispatcher);
		const channel = 'channel/click';
		dispatcher.addEventListener(channel, onDispatch);
		const rule = makeRule('label', 'click', channel, 'button', './/span/text()');
		pop.rules.add(rule);
		expect(onDispatch).not.toHaveBeenCalled();

		clickButton();
		expect(control).toHaveBeenCalledTimes(2);
		expect(onDispatch).toHaveBeenCalledTimes(1);
	});

	it('extracts matching event-path elements and dispatches their data', () => {
		expect.assertions(7);
		const control = jest.fn();
		const dispatchValue = jest.fn();
		const onDispatch = jest.fn(evt => dispatchValue(evt.detail));

		// We track on our own to make sure this event bubbles up.
		dispatcher.addEventListener('click', control);
		clickButton();
		expect(control).toHaveBeenCalledTimes(1);
		expect(onDispatch).not.toHaveBeenCalled();

		const pop = new Pop(dispatcher);
		const channel = 'channel/click';
		dispatcher.addEventListener(channel, onDispatch);
		const rule = makeRule('label', 'click', channel, 'button', './/span/text()');
		pop.rules.add(rule);
		expect(onDispatch).not.toHaveBeenCalled();

		clickButton();
		expect(onDispatch).toHaveBeenCalled();
		expect(dispatchValue).toHaveBeenCalledWith({label: "Submit"});
	});

	it('dispatches an empty result when the event path has no matching element', () => {
		expect.assertions(7);
		const control = jest.fn();
		const dispatchValue = jest.fn();
		const onDispatch = jest.fn(evt => dispatchValue(evt.detail));

		// We track on our own to make sure this event bubbles up.
		dispatcher.addEventListener('click', control);
		clickButton();
		expect(control).toHaveBeenCalledTimes(1);
		expect(onDispatch).not.toHaveBeenCalled();

		const pop = new Pop(dispatcher);
		const channel = 'channel/click';
		dispatcher.addEventListener(channel, onDispatch);
		// There is no `img` element in the button, and if there was it would have no text.
		const rule = makeRule('label', 'click', channel, 'button', './/img/text()');
		pop.rules.add(rule);
		expect(onDispatch).not.toHaveBeenCalled();

		clickButton();
		expect(onDispatch).toHaveBeenCalled();
		expect(dispatchValue).toHaveBeenCalledWith({});
	});

	it('dispatches separately for each rule matching the event', () => {
		expect.assertions(4);
		const pop = new Pop(dispatcher);
		const source = './/span/text()';
		pop.rules.add(
			makeRule('first', 'click', 'test/channel', 'button', source),
			makeRule('second', 'click', 'test/channel', 'button', source)
		);

		const onDispatch = jest.fn();
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(2);
		expect(onDispatch.mock.calls[0][0]).toMatchObject({detail: {first: 'Submit'}});
		expect(onDispatch.mock.calls[1][0]).toMatchObject({detail: {second: 'Submit'}});
	});
});