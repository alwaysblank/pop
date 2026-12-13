import createRuleset, {createRule, resolveId} from '../src/ruleset';
import {MatcherAction} from "../src/matcher";
import {EventToIDMap, MatcherDefinition, Rule} from "../src/types";
import {isRule} from "../src/guards";
import {channel, key, selector, sourceString, trigger, uniqueId} from "./test-helpers";

const {COLLECT, COLLECT_THEN_TERMINATE, TERMINATE} = MatcherAction;

const makeRule = (
	id: string,
	triggerName: string = 'click',
	channelName: string = 'test/channel',
	matchers: MatcherDefinition[] = [{
		selector: selector('button'),
		action: COLLECT,
		collectors: [{sources: [sourceString('"value"')], key: key('value')}],
	}],
): Rule => {
	return {id: uniqueId(id), trigger: trigger(triggerName), channel: channel(channelName), matchers};
};

describe('Rules', () => {
	it('starts empty by default', () => {
		expect.assertions(1);
		const ruleset = createRuleset();

		expect(ruleset.all()).toEqual([]);
	});

	it('adds a rule', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = createRuleset();

		rules.push(rule);

		expect(rules.all()).toEqual([rule]);
	});

	it('adds multiple rules', () => {
		expect.assertions(1);
		const first = makeRule('first');
		const second = makeRule('second');
		const rules = createRuleset();

		rules.push(first, second);

		expect(rules.all()).toEqual([first, second]);
	});

	it('ignores a rule with an ID that already exists', () => {
		expect.assertions(2);
		const first = makeRule('same-id', 'click');
		const duplicate = makeRule('same-id', 'submit');
		const rules = createRuleset();

		rules.push(first, duplicate);

		expect(rules.all()).toEqual([first]);
		expect(rules.getForEvent(trigger('submit'))).toEqual([]);
	});

	it('calls onSet with the added rule and this Rules instance', () => {
		expect.assertions(6);
		const rule = makeRule('one');
		const onSet = jest.fn((r, rs, evs) => {
			expect(r).toBe(rule);
			expect(rs).toBeInstanceOf(Map);
			expect(rs.get(uniqueId('one'))).toBe(rule);
			expect(evs).toBeInstanceOf(Map);
			expect(evs.get(trigger('click'))).toStrictEqual(new Set([uniqueId('one')]));
		});
		const rules = createRuleset(onSet);

		rules.push(rule);

		expect(onSet).toHaveBeenCalledTimes(1);
	});

	it('gets a rule by ID', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = createRuleset();
		rules.push(rule);

		expect(rules.get(uniqueId('one'))).toBe(rule);
	});

	it('gets a rule by rule object', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = createRuleset();
		rules.push(rule);

		expect(rules.get(rule)).toBe(rule);
	});

	it('returns undefined for an unknown ID', () => {
		expect.assertions(1);
		expect(createRuleset().get(uniqueId('missing'))).toBeUndefined();
	});

	it('returns rules in insertion order', () => {
		expect.assertions(1);
		const first = makeRule('first');
		const second = makeRule('second');
		const rules = createRuleset();

		rules.push(first, second);

		expect(rules.all()).toEqual([first, second]);
	});

	it('returns rules for an event', () => {
		expect.assertions(1);
		const clickRule = makeRule('click-rule', 'click');
		const submitRule = makeRule('submit-rule', 'submit');
		const rules = createRuleset();
		rules.push(clickRule, submitRule);

		expect(rules.getForEvent(trigger('click'))).toEqual([clickRule]);
	});

	it('returns all rules registered for the same event', () => {
		expect.assertions(1);
		const first = makeRule('first', 'click');
		const second = makeRule('second', 'click');
		const rules = createRuleset();
		rules.push(first, second);

		expect(rules.getForEvent(trigger('click'))).toEqual([first, second]);
	});

	it('returns an empty array when no rules match an event', () => {
		expect.assertions(1);
		const rules = createRuleset();
		rules.push(makeRule('one'))

		expect(rules.getForEvent(trigger('submit'))).toEqual([]);
	});

	it('deletes a rule by ID', () => {
		expect.assertions(2);
		const rules = createRuleset();
		const rule = makeRule('one');
		rules.push(rule);

		rules.remove(uniqueId('one'));

		expect(rules.get(uniqueId('one'))).toBeUndefined();
		expect(rules.all()).toEqual([]);
	});

	it('removes rule from event list when it is removed', () => {
		expect.assertions(5);
		const rule = makeRule('one');
		const rules = createRuleset();
		rules.push(rule);
		expect(rules.getForEvent(rule.trigger)).toEqual([rule]);
		expect(rules.all()).toEqual([rule]);

		rules.remove(rule.id);

		expect(rules.get(rule.id)).toBeUndefined();
		expect(rules.getForEvent(rule.trigger)).toEqual([]);
		expect(rules.all()).toEqual([]);
	});

	it('deletes a rule by rule object', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = createRuleset();
		rules.push(rule);

		rules.remove(rule);

		expect(rules.all()).toEqual([]);
	});

	it('removes a deleted rule from its event results', () => {
		expect.assertions(1);
		const rule = makeRule('one', 'click');
		const otherRule = makeRule('two', 'click');
		const rules = createRuleset();
		rules.push(rule, otherRule);

		rules.remove(rule);

		expect(rules.getForEvent(trigger('click'))).toEqual([otherRule]);
	});

	it('ignores deletion of an unknown ID', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = createRuleset();
		rules.push(rule);

		rules.remove(uniqueId('missing'));

		expect(rules.all()).toEqual([rule]);
	});

	it('removes a rule when its event index is missing', () => {
		expect.assertions(3);
		const rule = makeRule('one');
		const onDelete = jest.fn();
		const rules = createRuleset((added, _rules, eventToID) => {
			eventToID.delete(added.trigger);
		}, onDelete);
		rules.push(rule);

		rules.remove(rule);

		expect(rules.all()).toEqual([]);
		expect(onDelete.mock.calls[0][2].has(rule.trigger)).toBe(false);
		expect(onDelete.mock.calls[0][2].get(rule.trigger)).toBeUndefined();
	});

	it('calls onDelete with the deleted rule and this Rules instance', () => {
		expect.assertions(7);
		const rule = makeRule('one');
		const onDelete = jest.fn((r, rs, evs: EventToIDMap) => {
			expect(r).toBe(rule);
			expect(rs).toBeInstanceOf(Map);
			expect(rs.get(uniqueId('one'))).toBeUndefined();
			expect(evs.has(trigger('click'))).toBe(false);
			expect(evs.get(trigger('click'))).toBeUndefined();
		});
		const rules = createRuleset(() => undefined, onDelete);
		rules.push(rule);
		expect(rules.all()).toEqual([rule]);

		rules.remove(uniqueId('one'));

		expect(onDelete).toHaveBeenCalledTimes(1);
	});

	it('updates the event index before each deletion callback', () => {
		expect.assertions(2);
		const firstRule = makeRule('first');
		const secondRule = makeRule('second');
		const readdedRule = makeRule('readded');
		const observedSetIndexes: Array<[boolean, string[] | undefined]> = [];
		const observedIndexes: Array<[boolean, string[] | undefined]> = [];
		const rules = createRuleset(
			(rule, _rules, eventToID) => {
				const events = eventToID.get(rule.trigger);
				const strings = events ? [...events.values()] : undefined;
				observedSetIndexes.push([eventToID.has(rule.trigger), strings]);
			},
			(rule, _rules, eventToID) => {
				const events = eventToID.get(rule.trigger);
				const strings = events ? [...events.values()] : undefined;
				observedIndexes.push([eventToID.has(rule.trigger), strings]);
			},
		);
		rules.push(firstRule, secondRule);

		rules.remove(firstRule);
		rules.remove(secondRule);
		rules.push(readdedRule);

		expect(observedSetIndexes).toEqual([
			[true, [firstRule.id]],
			[true, [firstRule.id, secondRule.id]],
			[true, [readdedRule.id]],
		]);
		expect(observedIndexes).toEqual([
			[true, [secondRule.id]],
			[false, undefined],
		]);
	});

	it('clears all rules', () => {
		expect.assertions(4);
		const rules = createRuleset();
		rules.push(makeRule('first'), makeRule('second', 'submit'));
		expect(rules.all().length).toBe(2);

		rules.clear();

		expect(rules.all()).toEqual([]);
		expect(rules.getForEvent(trigger('click'))).toEqual([]);
		expect(rules.getForEvent(trigger('submit'))).toEqual([]);
	});

	it('calls onDelete for each cleared rule', () => {
		expect.assertions(4);
		const first = makeRule('first');
		const second = makeRule('second');
		const onDelete = jest.fn();
		const rules = createRuleset(() => undefined, onDelete);

		rules.push(first, second);
		expect(rules.all().length).toBe(2);

		rules.clear();

		expect(onDelete).toHaveBeenCalledTimes(2);
		expect(onDelete).toHaveBeenNthCalledWith(1, first, expect.any(Map), expect.any(Map));
		expect(onDelete).toHaveBeenNthCalledWith(2, second, expect.any(Map), expect.any(Map));
	});

	it('resolves a rule object to its ID', () => {
		expect.assertions(1);
		const rule = makeRule('one');

		expect(resolveId(rule)).toBe('one');
	});

	it('resolves an ID to itself', () => {
		expect.assertions(1);
		expect(resolveId(uniqueId('one'))).toBe('one');
	});

	it('recognizes a valid rule', () => {
		expect.assertions(1);
		const rule = makeRule('one', 'click', 'test/channel', [
			{selector: selector('button'), action: COLLECT, collectors: [{sources: [sourceString('"value"')], key: key('value')}]},
			{selector: selector('button'), action: COLLECT_THEN_TERMINATE, collectors: [{sources: [sourceString('"value"')], key: key('value')}]},
			{selector: selector('button'), action: TERMINATE},
		]);

		expect(isRule(rule)).toBe(true);
	});

	it('creates a rule with matcher definitions', () => {
		expect.assertions(1);
		const rule = makeRule('one');

		expect(createRule(rule.trigger, rule.channel, rule.matchers, rule.id)).toEqual(rule);
	});

	it.each([
		{},
		{id: 'one'},
		{id: 'one', event: 1, matchers: []},
		{...makeRule('one'), matchers: [{selector: 'button', action: 'UNKNOWN'} as unknown as MatcherDefinition]},
		{...makeRule('one'), matchers: [{selector: 'button', action: COLLECT, collectors: [{sources: ['//*['], key: 'value'}]} as unknown as MatcherDefinition]},
	])('rejects an invalid rule: %p', (rule) => {
		expect.assertions(1);
		expect(isRule(rule)).toBe(false);
	});

	it.each([
		{} as Rule,
		{id: 'one'} as Rule,
		{id: 'one', event: 1, matchers: []} as unknown as Rule,
		{...makeRule('one'), matchers: [{selector: 'button', action: 'UNKNOWN'} as unknown as MatcherDefinition]},
		{...makeRule('one'), matchers: [{selector: 'button', action: COLLECT, collectors: [{sources: ['//*['], key: 'value'}]} as unknown as MatcherDefinition]},
	])('will not create invalid rules: %p', ({id, trigger: triggerName, channel: channelName, matchers}) => {
		expect.assertions(1);
		expect(() => createRule(trigger(triggerName), channel(channelName), matchers, uniqueId(id))).toThrow('Invalid rule');
	})
});