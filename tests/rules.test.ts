import Rules, {Rule} from '../src/rules';
import {MatcherDefinition} from '../src/collector';

const makeRule = (
	id: string,
	trigger: string = 'click',
	channel: string = 'test/channel',
	matchers: MatcherDefinition[] = [{
		selector: 'button',
		action: 'COLLECT',
		collectors: [{sources: ['"value"'], type: 'STRING', key: 'value'}],
	}],
): Rule => {
	return {id, trigger, channel, matchers};
};

describe('Rules', () => {
	it('starts empty by default', () => {
		expect.assertions(1);
		const rules = new Rules();

		expect(rules.all()).toEqual([]);
	});

	it('loads rules passed to the constructor', () => {
		expect.assertions(1);
		const first = makeRule('first');
		const second = makeRule('second', 'submit');
		const rules = new Rules({}, [first, second]);

		expect(rules.all()).toEqual([first, second]);
	});

	it('adds a rule', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = new Rules();

		rules.add(rule);

		expect(rules.all()).toEqual([rule]);
	});

	it('adds multiple rules', () => {
		expect.assertions(1);
		const first = makeRule('first');
		const second = makeRule('second');
		const rules = new Rules();

		rules.add(first, second);

		expect(rules.all()).toEqual([first, second]);
	});

	it('ignores a rule with an ID that already exists', () => {
		expect.assertions(2);
		const first = makeRule('same-id', 'click');
		const duplicate = makeRule('same-id', 'submit');
		const rules = new Rules();

		rules.add(first, duplicate);

		expect(rules.all()).toEqual([first]);
		expect(rules.forEvent('submit')).toEqual([]);
	});

	it('calls onSet with the added rule and this Rules instance', () => {
		expect.assertions(2);
		const rule = makeRule('one');
		const onSet = jest.fn();
		const rules = new Rules({onSet});

		rules.add(rule);

		expect(onSet).toHaveBeenCalledTimes(1);
		expect(onSet).toHaveBeenCalledWith(rule, rules);
	});

	it('gets a rule by ID', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = new Rules({}, [rule]);

		expect(rules.get('one')).toBe(rule);
	});

	it('gets a rule by rule object', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = new Rules({}, [rule]);

		expect(rules.get(rule)).toBe(rule);
	});

	it('returns undefined for an unknown ID', () => {
		expect.assertions(1);
		expect(new Rules().get('missing')).toBeUndefined();
	});

	it('returns rules in insertion order', () => {
		expect.assertions(1);
		const first = makeRule('first');
		const second = makeRule('second');
		const rules = new Rules({}, [first, second]);

		expect(rules.all()).toEqual([first, second]);
	});

	it('returns rules for an event', () => {
		expect.assertions(1);
		const clickRule = makeRule('click-rule', 'click');
		const submitRule = makeRule('submit-rule', 'submit');
		const rules = new Rules({}, [clickRule, submitRule]);

		expect(rules.forEvent('click')).toEqual([clickRule]);
	});

	it('returns all rules registered for the same event', () => {
		expect.assertions(1);
		const first = makeRule('first', 'click');
		const second = makeRule('second', 'click');
		const rules = new Rules({}, [first, second]);

		expect(rules.forEvent('click')).toEqual([first, second]);
	});

	it('returns an empty array when no rules match an event', () => {
		expect.assertions(1);
		const rules = new Rules({}, [makeRule('one')]);

		expect(rules.forEvent('submit')).toEqual([]);
	});

	it('deletes a rule by ID', () => {
		expect.assertions(2);
		const rule = makeRule('one');
		const rules = new Rules({}, [rule]);

		rules.delete('one');

		expect(rules.get('one')).toBeUndefined();
		expect(rules.all()).toEqual([]);
	});

	it('deletes a rule when its event index is missing', () => {
		expect.assertions(2);
		const rule = makeRule('one');
		const rules = new Rules({}, [rule]);
		(rules as unknown as {_byEvent: Map<string, string[]>})._byEvent.delete(rule.trigger);

		rules.delete(rule.id);

		expect(rules.get(rule.id)).toBeUndefined();
		expect(rules.forEvent(rule.trigger)).toEqual([]);
	});

	it('deletes a rule by rule object', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = new Rules({}, [rule]);

		rules.delete(rule);

		expect(rules.all()).toEqual([]);
	});

	it('removes a deleted rule from its event results', () => {
		expect.assertions(1);
		const rule = makeRule('one', 'click');
		const otherRule = makeRule('two', 'click');
		const rules = new Rules({}, [rule, otherRule]);

		rules.delete(rule);

		expect(rules.forEvent('click')).toEqual([otherRule]);
	});

	it('ignores deletion of an unknown ID', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = new Rules({}, [rule]);

		rules.delete('missing');

		expect(rules.all()).toEqual([rule]);
	});

	it('calls onDelete with the deleted rule and this Rules instance', () => {
		expect.assertions(2);
		const rule = makeRule('one');
		const onDelete = jest.fn();
		const rules = new Rules({onDelete}, [rule]);

		rules.delete('one');

		expect(onDelete).toHaveBeenCalledTimes(1);
		expect(onDelete).toHaveBeenCalledWith(rule, rules);
	});

	it('clears all rules', () => {
		expect.assertions(3);
		const rules = new Rules({}, [makeRule('first'), makeRule('second', 'submit')]);

		rules.clear();

		expect(rules.all()).toEqual([]);
		expect(rules.forEvent('click')).toEqual([]);
		expect(rules.forEvent('submit')).toEqual([]);
	});

	it('calls onDelete for each cleared rule', () => {
		expect.assertions(3);
		const first = makeRule('first');
		const second = makeRule('second');
		const onDelete = jest.fn();
		const rules = new Rules({onDelete}, [first, second]);

		rules.clear();

		expect(onDelete).toHaveBeenCalledTimes(2);
		expect(onDelete).toHaveBeenNthCalledWith(1, first, rules);
		expect(onDelete).toHaveBeenNthCalledWith(2, second, rules);
	});

	it('resolves a rule object to its ID', () => {
		expect.assertions(1);
		const rule = makeRule('one');

		expect(Rules.resolveId(rule)).toBe('one');
	});

	it('resolves an ID to itself', () => {
		expect.assertions(1);
		expect(Rules.resolveId('one')).toBe('one');
	});

	it('recognizes a valid rule', () => {
		expect.assertions(1);
		const rule = makeRule('one', 'click', 'test/channel', [
			{selector: 'button', action: 'COLLECT', collectors: [{sources: ['"value"'], type: 'STRING', key: 'value'}]},
			{selector: 'button', action: 'COLLECT_THEN_TERMINATE', collectors: [{sources: ['"value"'], type: 'STRING', key: 'value'}]},
			{selector: 'button', action: 'TERMINATE'},
		]);

		expect(Rules.isRule(rule)).toBe(true);
	});

	it('creates a rule with matcher definitions', () => {
		expect.assertions(1);
		const rule = makeRule('one');

		expect(Rules.createRule(rule.id, rule.trigger, rule.channel, rule.matchers)).toEqual(rule);
	});

	it.each([
		{},
		{id: 'one'},
		{id: 'one', event: 1, matchers: []},
		{...makeRule('one'), matchers: [{selector: 'button', action: 'UNKNOWN'} as unknown as MatcherDefinition]},
		{...makeRule('one'), matchers: [{selector: 'button', action: 'COLLECT', collectors: [{sources: [], type: 'UNKNOWN', key: 'value'}]} as unknown as MatcherDefinition]},
	])('rejects an invalid rule: %p', (rule) => {
		expect.assertions(1);
		expect(Rules.isRule(rule)).toBe(false);
	});

	it.each([
		{} as Rule,
		{id: 'one'} as Rule,
		{id: 'one', event: 1, matchers: []} as unknown as Rule,
		{...makeRule('one'), matchers: [{selector: 'button', action: 'UNKNOWN'} as unknown as MatcherDefinition]},
		{...makeRule('one'), matchers: [{selector: 'button', action: 'COLLECT', collectors: [{sources: [], type: 'UNKNOWN', key: 'value'}]} as unknown as MatcherDefinition]},
	])('will not create invalid rules: %p', ({id, trigger, channel, matchers}) => {
		expect.assertions(1);
		expect(() => Rules.createRule(id, trigger, channel, matchers)).toThrow('Invalid rule');
	})
});