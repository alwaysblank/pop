import Rules, {Rule} from '../src/rules';
import {Type} from '../src/extractor';

const makeRule = (id: string, trigger: string = 'click', channel: string = 'test/channel', matchers = ['button'], extractors = [{source: ['"value"'], type: 'STRING' as Type, key: 'value'}] ): Rule => {
	return { id, trigger, channel, matchers, extractors };
};

describe('Rules', () => {
	it('starts empty by default', () => {
		expect.assertions(1);
		const rules = new Rules();

		expect(rules.rules()).toEqual([]);
	});

	it('loads rules passed to the constructor', () => {
		expect.assertions(1);
		const first = makeRule('first');
		const second = makeRule('second', 'submit');
		const rules = new Rules({}, [first, second]);

		expect(rules.rules()).toEqual([first, second]);
	});

	it('adds a rule', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = new Rules();

		rules.add(rule);

		expect(rules.rules()).toEqual([rule]);
	});

	it('adds multiple rules', () => {
		expect.assertions(1);
		const first = makeRule('first');
		const second = makeRule('second');
		const rules = new Rules();

		rules.add(first, second);

		expect(rules.rules()).toEqual([first, second]);
	});

	it('ignores a rule with an ID that already exists', () => {
		expect.assertions(2);
		const first = makeRule('same-id', 'click');
		const duplicate = makeRule('same-id', 'submit');
		const rules = new Rules();

		rules.add(first, duplicate);

		expect(rules.rules()).toEqual([first]);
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

		expect(rules.rules()).toEqual([first, second]);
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
		expect(rules.rules()).toEqual([]);
	});

	it('deletes a rule by rule object', () => {
		expect.assertions(1);
		const rule = makeRule('one');
		const rules = new Rules({}, [rule]);

		rules.delete(rule);

		expect(rules.rules()).toEqual([]);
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

		expect(rules.rules()).toEqual([rule]);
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

		expect(rules.rules()).toEqual([]);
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
		expect(Rules.isRule(makeRule('one'))).toBe(true);
	});

	it.each([
		{},
		{id: 'one'},
		{id: 'one', event: 1, matchers: [], extractors: []},
		{...makeRule('one'), matchers: ['[']},
		{...makeRule('one'), extractors: [{source: [], type: 'UNKNOWN', key: 'value'}]},
	])('rejects an invalid rule: %p', (rule) => {
		expect.assertions(1);
		expect(Rules.isRule(rule)).toBe(false);
	});

	it.each([
		{} as Rule,
		{id: 'one'} as Rule,
		{id: 'one', event: 1, matchers: [], extractors: []} as unknown as Rule,
		{...makeRule('one'), matchers: ['[']} as Rule,
		{...makeRule('one'), extractors: [{source: [], type: 'UNKNOWN', key: 'value'}]} as unknown as Rule,
	])('will not create invalid rules: %p', ({id, trigger, channel, matchers, extractors}) => {
		expect.assertions(1);
		expect(() => Rules.createRule(id, trigger, channel, matchers, extractors)).toThrow('Invalid rule');
	})
});