import {createRule, type Rule} from '../src/ruleset';
import createPop from '../src/pop';
import {MatcherAction, ResultType} from '../src/collector';

const {COLLECT, COLLECT_THEN_TERMINATE, TERMINATE} = MatcherAction;
const {STRING, BOOLEAN, NUMBER} = ResultType;

const makeRule = (id: string, trigger: string = 'click', channel: string = 'test/channel', selector = 'button', source = '"value"'): Rule => {
	return createRule(trigger, channel, [{
		selector,
		action: COLLECT,
		collectors: [{sources: [source], type: STRING, key: id}]
	}], id)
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
		expect(createPop(dispatcher).rules.all()).toEqual([]);
	});

	it('adds queued rules as they are pushed', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const rule = makeRule('one');
		expect(pop.rules.all().length).toBe(0);

		pop.rules.push(rule);

		expect(pop.rules.all()).toEqual([rule]);
		expect(pop.rules.all().length).toBe(1);
	});

	it('cannot replace rules', () => {
		expect.assertions(1);
		const pop = createPop(dispatcher);
		const first = makeRule('first');
		const second = makeRule('second', 'submit');

		expect(() => pop.rules = [first, second] as never).toThrow();
	});

	it('clears rules when flushed', () => {
		expect.assertions(1);
		const pop = createPop(dispatcher);
		pop.rules.push(makeRule('one'));

		pop.rules.clear();

		expect(pop.rules.all()).toEqual([]);
	});

	it('removes a rule and unregisters its event listener', () => {
		expect.assertions(7);
		const pop = createPop(dispatcher);
		const listener = jest.fn();
		const rule = makeRule('one');

		dispatcher.addEventListener('test/channel', listener);

		pop.rules.push(rule);

		// Event listener exists.
		expect(listener).not.toHaveBeenCalled();
		clickButton();
		expect(listener).toHaveBeenCalledTimes(1);

		pop.rules.remove(rule.id);

		// Event listener does not exist.
		expect(listener).toHaveBeenCalledTimes(1);
		clickButton();
		expect(listener).toHaveBeenCalledTimes(1);

		// Rule is removed.
		expect(pop.rules.all()).toEqual([]);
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

		const pop = createPop(dispatcher);
		const channel = 'channel/click';
		dispatcher.addEventListener(channel, onDispatch);
		const rule = makeRule('label', 'click', channel, 'button', './/span/text()');
		pop.rules.push(rule);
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

		const pop = createPop(dispatcher);
		const channel = 'channel/click';
		dispatcher.addEventListener(channel, onDispatch);
		const rule = makeRule('label', 'click', channel, 'button', './/span/text()');
		pop.rules.push(rule);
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

		const pop = createPop(dispatcher);
		const channel = 'channel/click';
		dispatcher.addEventListener(channel, onDispatch);
		// There is no `img` element in the event path, so this matcher does not run.
		const rule = makeRule('label', 'click', channel, 'img');
		pop.rules.push(rule);
		expect(onDispatch).not.toHaveBeenCalled();

		clickButton();
		expect(onDispatch).toHaveBeenCalled();
		expect(dispatchValue).toHaveBeenCalledWith({});
	});

	it('dispatches separately for each rule matching the event', () => {
		expect.assertions(4);
		const pop = createPop(dispatcher);
		const source = './/span/text()';
		pop.rules.push(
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

	it('runs collectors only for their matching selectors on the event path', () => {
		expect.assertions(2);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(createRule('click', 'test/channel', [
			{
				selector: 'button',
				action: COLLECT,
				collectors: [{sources: ['"button value"'], type: STRING, key: 'button'}]
			},
			{selector: 'span', action: COLLECT, collectors: [{sources: ['"span value"'], type: STRING, key: 'span'}]},
			{
				selector: 'h1',
				action: COLLECT,
				collectors: [{sources: ['"heading value"'], type: STRING, key: 'heading'}]
			},
		], 'scoped'));
		dispatcher.addEventListener('test/channel', onDispatch);

		dispatcher.querySelector('span')?.click();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({button: 'button value', span: 'span value'});
	});

	it('continues to ancestor matchers after a COLLECT matcher', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(createRule('click', 'test/channel', [
			{
				selector: 'button',
				action: COLLECT,
				collectors: [{sources: ['"button value"'], type: STRING, key: 'button'}]
			},
			{
				selector: 'div',
				action: COLLECT,
				collectors: [{sources: ['"ancestor value"'], type: STRING, key: 'ancestor'}]
			},
		], 'collect'));
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({button: 'button value', ancestor: 'ancestor value'});
	});

	it('stops later matchers and ancestors after COLLECT_THEN_TERMINATE', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(createRule('click', 'test/channel', [
			{
				selector: 'button',
				action: COLLECT_THEN_TERMINATE,
				collectors: [{sources: ['"first"'], type: STRING, key: 'collected'}]
			},
			{
				selector: 'button',
				action: COLLECT,
				collectors: [{sources: ['"later matcher"'], type: STRING, key: 'later'}]
			},
			{selector: 'div', action: COLLECT, collectors: [{sources: ['"ancestor"'], type: STRING, key: 'ancestor'}]},
		], 'collect-then-stop'));
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({collected: 'first'});
	});

	it('stops later matchers and ancestors after TERMINATE', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(createRule('click', 'test/channel', [
			{selector: 'button', action: TERMINATE},
			{
				selector: 'button',
				action: COLLECT,
				collectors: [{sources: ['"later matcher"'], type: STRING, key: 'later'}]
			},
			{selector: 'div', action: COLLECT, collectors: [{sources: ['"ancestor"'], type: STRING, key: 'ancestor'}]},
		], 'stop'));
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({});
	});

	it('falls back to later sources and preserves valid false and zero values', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(createRule('click', 'test/channel', [
			{
				selector: 'button',
				action: COLLECT,
				collectors: [
					{sources: ['.//span/@missing', '"fallback"'], type: STRING, key: 'fallback'},
					{sources: ['"false"', '"true"'], type: BOOLEAN, key: 'falseValue'},
					{sources: ['"0"', '"1"'], type: NUMBER, key: 'zeroValue'},
				],
			},
		], 'sources'));
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({fallback: 'fallback', falseValue: false, zeroValue: 0});
	});
});