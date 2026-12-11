import {objectHasProps} from './util';
import {isMatcherDefinition, MatcherDefinition} from './collector';

export type Trigger = string; // Event to watch for capture.
export type Channel = string; // Event to dispatch on.
export type UniqueID = string;
export type Rule = {
	id: UniqueID;
	trigger: Trigger;
	channel: Channel;
	matchers: MatcherDefinition[];
}
export type RuleMap = Map<UniqueID, Rule>;
export type EventToIDMap = Map<Trigger, UniqueID[]>;
export type RuleActionCallback = (rule: Rule, rules: RuleMap, events: EventToIDMap) => void;

const noop = () => undefined;

const createRuleset = (onSet: RuleActionCallback = noop, onDelete: RuleActionCallback = noop) => {
	const rules: RuleMap = new Map();
	const eventToID: EventToIDMap = new Map();

	const push = (...toAdd: Rule[]) => {
		for (let i = 0; i < toAdd.length; i++) {
			const rule = toAdd[i];
			// Only add nonexistent rules.
			if (rules.has(rule.id)) {
				continue;
			}
			rules.set(rule.id, rule);
			eventToID.set(rule.trigger, [...(eventToID.get(rule.trigger) ?? []), rule.id]);
			onSet(rule, rules, eventToID);
		}
	};

	const remove = (...ids: Array<Rule|UniqueID>) => {
		for (let i = 0; i < ids.length; i++) {
			const id = resolveId(ids[i]);
			const rule = rules.get(id);
			if (!isRule(rule)) {
				continue;
			}
			eventToID.set(rule.trigger, eventToID.get(rule.trigger)?.filter(r => r !== id) ?? []);
			rules.delete(id);
			onDelete(rule, rules, eventToID);
		}
	}

	const get = (id: Rule|UniqueID) => {
		return rules.get(resolveId(id));
	}

	const all = () => [...rules.values()];

	const clear = () => remove(...rules.keys());

	const getForEvent = (event: Trigger) => {
		const ids = eventToID.get(event) ?? [];
		return ids.map(id => rules.get(id)).filter(isRule);
	}

	return {push, remove, get, all, clear, getForEvent};
}

export const resolveId = (id: Rule|UniqueID): UniqueID => {
	return typeof id === "string" ? id : id.id;
}

export const isRuleset = (ruleset: unknown): ruleset is ReturnType<typeof createRuleset> => {
	return objectHasProps(ruleset, {
		push: 'function',
		remove: 'function',
		get: 'function',
		all: 'function',
		clear: 'function',
		getForEvent: 'function',
	});
}

export const isRule = (rule: unknown): rule is Rule => {
	if (!objectHasProps(rule, {
		id: 'string',
		trigger: 'string',
		channel: 'string',
		matchers: 'array',
	})) {
		return false;
	}

	return rule.matchers.every(isMatcherDefinition);
}

export const createRule = (
	id: UniqueID,
	trigger: Trigger,
	channel: Channel,
	matchers: MatcherDefinition[],
): Rule => {
	const rule = {id, trigger, channel, matchers};
	if (!isRule(rule)) {
		throw new TypeError('Invalid rule');
	}
	return rule;
}

export default createRuleset;