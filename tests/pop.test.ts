import {createRule} from '../src/ruleset';
import createPop, {isPop} from '../src/pop';

import {MatcherAction} from "../src/matcher";
import {CollectorDefinition, MatcherDefinition, Rule} from "../src/types";
import {isStringSource} from "../src/guards";
import {channel, key, selector, sourceString, sourceXpath, trigger, uniqueId} from "./test-helpers";

const {COLLECT, COLLECT_THEN_TERMINATE, TERMINATE} = MatcherAction;

const makeRule = (id: string, type: string = 'click', chan: string = 'test/channel', sel = 'button', src = '"value"'): Rule => {
	const source = isStringSource(src) ? sourceString(src) : sourceXpath(src);
	return createRule(trigger(type), channel(chan), [{
		selector: selector(sel),
		action: COLLECT,
		collectors: [{sources: [source], key: key(id)}]
	}], uniqueId(id))
};

const makeCollector = (sources: string[], collectorKey: string): CollectorDefinition => ({
	sources: sources.map(source => isStringSource(source) ? sourceString(source) : sourceXpath(source)),
	key: key(collectorKey),
});

const makeCollectMatcher = (matcherSelector: string, collectors: CollectorDefinition[]): MatcherDefinition => ({
	selector: selector(matcherSelector),
	action: COLLECT,
	collectors,
});

const makeCollectThenTerminateMatcher = (matcherSelector: string, collectors: CollectorDefinition[]): MatcherDefinition => ({
	selector: selector(matcherSelector),
	action: COLLECT_THEN_TERMINATE,
	collectors,
});

const makeTerminateMatcher = (matcherSelector: string): MatcherDefinition => ({
	selector: selector(matcherSelector),
	action: TERMINATE,
});

const makeRuleWithMatchers = (id: string, matchers: MatcherDefinition[]): Rule => createRule(
	trigger('click'), channel('test/channel'), matchers, uniqueId(id)
);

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

	it('recognizes valid Pop instances', () => {
		expect.assertions(1);
		expect(isPop(createPop(dispatcher))).toBe(true);
	});

	it.each([null, {}, {rules: {}}])('rejects invalid Pop instances: %p', (pop) => {
		expect.assertions(1);
		expect(isPop(pop)).toBe(false);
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

	it('keeps a shared trigger listener active for the remaining rule', () => {
		expect.assertions(7);
		const pop = createPop(dispatcher);
		const firstRule = makeRule('first', 'click', 'test/first');
		const secondRule = makeRule('second', 'click', 'test/second');
		const firstListener = jest.fn();
		const secondListener = jest.fn();
		const removeListener = jest.spyOn(dispatcher, 'removeEventListener');
		dispatcher.addEventListener('test/first', firstListener);
		dispatcher.addEventListener('test/second', secondListener);
		pop.rules.push(firstRule, secondRule);

		pop.rules.remove(firstRule);
		expect(removeListener).not.toHaveBeenCalled();
		clickButton();

		expect(firstListener).not.toHaveBeenCalled();
		expect(secondListener).toHaveBeenCalledTimes(1);
		expect(pop.rules.all()).toEqual([secondRule]);

		pop.rules.remove(secondRule);
		expect(removeListener).toHaveBeenCalledTimes(1);
		expect(removeListener).toHaveBeenCalledWith('click', expect.any(Function));
	});

	it('unregisters listeners when the last rule for each trigger is removed', () => {
		expect.assertions(1);
		const pop = createPop(dispatcher);
		const clickRule = makeRule('click-rule', 'click', 'test/click');
		const keydownRule = makeRule('keydown-rule', 'keydown', 'test/keydown');
		const removeListener = jest.spyOn(dispatcher, 'removeEventListener');
		pop.rules.push(clickRule, keydownRule);

		pop.rules.remove(clickRule);
		pop.rules.remove(keydownRule);

		expect(removeListener.mock.calls.map(([eventType]) => eventType)).toEqual(['click', 'keydown']);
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
		const rule = makeRule('label', 'click', channel, 'button', 'string(.//span/text())');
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
		const rule = makeRule('label', 'click', channel, 'button', 'string(.//span/text())');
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
		const source = 'string(.//span/text())';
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
		pop.rules.push(makeRuleWithMatchers('scoped', [
			makeCollectMatcher('button', [makeCollector(['"button value"'], 'button')]),
			makeCollectMatcher('span', [makeCollector(['"span value"'], 'span')]),
			makeCollectMatcher('h1', [makeCollector(['"heading value"'], 'heading')]),
		]));
		dispatcher.addEventListener('test/channel', onDispatch);

		dispatcher.querySelector('span')?.click();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({button: 'button value', span: 'span value'});
	});

	it('continues to ancestor matchers after a COLLECT matcher', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(makeRuleWithMatchers('collect', [
			makeCollectMatcher('button', [makeCollector(['"button value"'], 'button')]),
			makeCollectMatcher('div', [makeCollector(['"ancestor value"'], 'ancestor')]),
		]));
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({button: 'button value', ancestor: 'ancestor value'});
	});

	it('stops later matchers and ancestors after COLLECT_THEN_TERMINATE', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(makeRuleWithMatchers('collect-then-stop', [
			makeCollectThenTerminateMatcher('button', [makeCollector(['"first"'], 'collected')]),
			makeCollectMatcher('button', [makeCollector(['"later matcher"'], 'later')]),
			makeCollectMatcher('div', [makeCollector(['"ancestor"'], 'ancestor')]),
		]));
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({collected: 'first'});
	});

	it('stops later matchers and ancestors after TERMINATE', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(makeRuleWithMatchers('stop', [
			makeTerminateMatcher('button'),
			makeCollectMatcher('button', [makeCollector(['"later matcher"'], 'later')]),
			makeCollectMatcher('div', [makeCollector(['"ancestor"'], 'ancestor')]),
		]));
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({});
	});

	it('falls back to later sources and preserves valid false and zero values', () => {
		expect.assertions(3);
		const pop = createPop(dispatcher);
		const onDispatch = jest.fn();
		pop.rules.push(makeRuleWithMatchers('sources', [
			makeCollectMatcher('button', [
				makeCollector(['string(.//missing)', '"fallback"', '"later"'], 'fallback'),
				makeCollector(['boolean(.//missing)', 'boolean(.//span)'], 'falseValue'),
				makeCollector(['number(0)', 'number(1)'], 'zeroValue'),
			]),
		]));
		dispatcher.addEventListener('test/channel', onDispatch);

		clickButton();

		expect(onDispatch).toHaveBeenCalledTimes(1);
		expect(onDispatch.mock.calls[0][0].detail).toEqual({fallback: 'fallback', falseValue: false, zeroValue: 0});
	});
});