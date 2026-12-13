/**
 * Defines functionality around {@link Rule Rules} and {@link Ruleset Rulesets},
 * which are how implementors tell Pop what to do: This is essentially the API.
 *
 * @module pop/ruleset
 */

import {getUUID} from './util';
import {isRule} from "./guards";
import {
	Channel,
	EventToIDMap,
	MatcherDefinition,
	Rule,
	RuleActionCallback,
	RuleMap,
	Ruleset,
	Trigger,
	UniqueID
} from "./types";

const noop = () => undefined;

/**
 * Create a new {@link Ruleset} object.
 *
 * @param [onSet] Called after a rule is added to the set.
 * @param [onDelete] Called after a rule is removed from the set.
 */
const createRuleset = (onSet: RuleActionCallback = noop, onDelete: RuleActionCallback = noop): Ruleset => {
	const rules: RuleMap = new Map();
	const eventToID: EventToIDMap = new Map();

	const push = (...toAdd: Rule[]) => {
		for (const rule of toAdd) {
			// Reject rules that already exist or are invalid.
			if (rules.has(rule.id) || !isRule(rule)) {
				continue;
			}
			rules.set(rule.id, rule);
			let events = eventToID.get(rule.trigger);
			if (!events) {
				events = new Set<UniqueID>();
			}
			events.add(rule.id);
			eventToID.set(rule.trigger, events);
			onSet(rule, rules, eventToID);
		}
	};

	const remove = (...ids: Array<Rule|UniqueID>) => {
		for (let id of ids) {
			id = resolveId(id);
			const rule = rules.get(id);
			if (!rule) {
				continue;
			}
			const existingRules = eventToID.get(rule.trigger);
			if (existingRules) {
				existingRules.delete(id);
				if (existingRules.size === 0) {
					eventToID.delete(rule.trigger);
				} else {
					eventToID.set(rule.trigger, existingRules);
				}
			}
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
		return [...ids.values()].map(id => rules.get(id)).filter(r => 'undefined' !== typeof r);
	}

	return {push, remove, get, all, clear, getForEvent};
}

/**
 * Resolve a {@link Rule} or {@link UniqueID} to a {@link UniqueID}.
 *
 * This doesn't verify that such an ID represents a rule in a {@link Ruleset}.
 */
export const resolveId = (id: Rule|UniqueID): UniqueID => {
	return typeof id === "string" ? id : id.id;
}

/**
 * Create a rule.
 *
 * @param trigger The event name that this should listen for. Can be a native event or a custom event.
 * @param channel The event name that will be used when an event is dispatched by this rule.
 * @param matchers A set of {@link MatcherDefinition matchers} which defines how to collect and store data in the object that will be sent.
 * @param id Unique identifier for this rule. Must be unique within the ruleset. If none is provided, a UUID will be generated.
 */
export const createRule = (
	trigger: Trigger,
	channel: Channel,
	matchers: MatcherDefinition[],
	id?: UniqueID,
): Rule => {
	if (!id) {
		id = getUUID();
	}
	const rule = {id, trigger, channel, matchers};
	if (!isRule(rule)) {
		throw new TypeError('Invalid rule');
	}
	return rule;
}

export default createRuleset;