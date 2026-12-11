import createRuleset, {createRule, isRule, resolveId, Rule} from '../src/ruleset';
import {MatcherAction, ResultType, MatcherDefinition} from '../src/collector';

const {COLLECT, COLLECT_THEN_TERMINATE, TERMINATE} = MatcherAction;

const makeRule = (
	id: string,
	trigger: string = 'click',
	channel: string = 'test/channel',
	matchers: MatcherDefinition[] = [{
		selector: 'button',
		action: COLLECT,
		collectors: [{sources: ['"value"'], type: ResultType.STRING, key: 'value'}],
	}],
): Rule => {
	return {id, trigger, channel, matchers};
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
		expect(rules.getForEvent('submit')).toEqual([]);
	});

	it('calls onSet with the added rule and this Rules instance', () => {
		expect.assertions(6);
		const rule = makeRule('one');
		const onSet = jest.fn((r, rs, evs) => {
			expect(r).toBe(rule);
			expect(rs).toBeInstanceOf(Map);
			expect(rs.get('one')).toBe(rule);
			expect(evs).toBeInstanceOf(Map);
			expect(evs.get('click')).toStrictEqual(['one']);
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

		expect(rules.get('one')).toBe(rule);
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
		expect(createRuleset().get('missing')).toBeUndefined();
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

		expect(rules.getForEvent('click')).toEqual([clickRule]);
	});

	it('returns all rules registered for the same event', () => {
		expect.assertions(1);
		const first = makeRule('first', 'click');
		const second = makeRule('second', 'click');
		const rules = createRuleset();
		rules.push(first, second);

		expect(rules.getForEvent('click')).toEqual([first, second]);
	});

	it('returns an empty array when no rules match an event', () => {
		expect.assertions(1);
		const rules = createRuleset();
		rules.push(makeRule('one'))

		expect(rules.getForEvent('submit')).toEqual([]);
	});

	it('deletes a rule by ID', () => {
		expect.assertions(2);
		const rules = createRuleset();
		const rule = makeRule('one');
		rules.push(rule);

		rules.remove('one');

		expect(rules.get('one')).toBeUndefined();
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

		expect(rules.getForEvent('click')).toEqual([otherRule]);
	});

	it('ignores deletion of an unknown ID', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = createRuleset();
		rules.push(rule);

		rules.remove('missing');

		expect(rules.all()).toEqual([rule]);
	});

	it('calls onDelete with the deleted rule and this Rules instance', () => {
		expect.assertions(6);
		const rule = makeRule('one');
		const onDelete = jest.fn((r, rs, evs: Map<string, string[]>) => {
			expect(r).toBe(rule);
			expect(rs).toBeInstanceOf(Map);
			expect(rs.get('one')).toBeUndefined();
			expect(evs.get('click')).toStrictEqual([]);
		});
		const rules = createRuleset(() => undefined, onDelete);
		rules.push(rule);
		expect(rules.all()).toEqual([rule]);

		rules.remove('one');

		expect(onDelete).toHaveBeenCalledTimes(1);
	});

	it('clears all rules', () => {
		expect.assertions(4);
		const rules = createRuleset();
		rules.push(makeRule('first'), makeRule('second', 'submit'));
		expect(rules.all().length).toBe(2);

		rules.clear();

		expect(rules.all()).toEqual([]);
		expect(rules.getForEvent('click')).toEqual([]);
		expect(rules.getForEvent('submit')).toEqual([]);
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
		expect(resolveId('one')).toBe('one');
	});

	it('recognizes a valid rule', () => {
		expect.assertions(1);
		const rule = makeRule('one', 'click', 'test/channel', [
			{selector: 'button', action: COLLECT, collectors: [{sources: ['"value"'], type: ResultType.STRING, key: 'value'}]},
			{selector: 'button', action: COLLECT_THEN_TERMINATE, collectors: [{sources: ['"value"'], type: ResultType.STRING, key: 'value'}]},
			{selector: 'button', action: TERMINATE},
		]);

		expect(isRule(rule)).toBe(true);
	});

	it('creates a rule with matcher definitions', () => {
		expect.assertions(1);
		const rule = makeRule('one');

		expect(createRule(rule.id, rule.trigger, rule.channel, rule.matchers)).toEqual(rule);
	});

	it.each([
		{},
		{id: 'one'},
		{id: 'one', event: 1, matchers: []},
		{...makeRule('one'), matchers: [{selector: 'button', action: 'UNKNOWN'} as unknown as MatcherDefinition]},
		{...makeRule('one'), matchers: [{selector: 'button', action: COLLECT, collectors: [{sources: [], type: 'UNKNOWN', key: 'value'}]} as unknown as MatcherDefinition]},
	])('rejects an invalid rule: %p', (rule) => {
		expect.assertions(1);
		expect(isRule(rule)).toBe(false);
	});

	it.each([
		{} as Rule,
		{id: 'one'} as Rule,
		{id: 'one', event: 1, matchers: []} as unknown as Rule,
		{...makeRule('one'), matchers: [{selector: 'button', action: 'UNKNOWN'} as unknown as MatcherDefinition]},
		{...makeRule('one'), matchers: [{selector: 'button', action: COLLECT, collectors: [{sources: [], type: 'UNKNOWN', key: 'value'}]} as unknown as MatcherDefinition]},
	])('will not create invalid rules: %p', ({id, trigger, channel, matchers}) => {
		expect.assertions(1);
		expect(() => createRule(id, trigger, channel, matchers)).toThrow('Invalid rule');
	})
});