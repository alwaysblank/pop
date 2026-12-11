/**
 * Defines functionality around {@link Rule Rules} and {@link Ruleset Rulesets},
 * which are how implementors tell Pop what to do: This is essentially the API.
 *
 * @module pop/ruleset
 */

import {getUUID, objectHasProps} from './util';
import {isMatcherDefinition, MatcherDefinition} from './collector';

/**
 * Event a {@link Rule} will listen for.
 */
export type Trigger = string;

/**
 * Event a {@link Rule} will dispatch on.
 */
export type Channel = string;

/**
 * Ruleset-unique ID for a given {@link Rule}.
 */
export type UniqueID = string;

/**
 * Defines an action to be taken by Pop: What to listen for, and how to harvest
 * data when an event is captured.
 */
export type Rule = {
	/**
	 * Unique identifier for this rule. Must be unique within the ruleset.
	 */
	id: UniqueID;
	/**
	 * Event name (type) that this rule will listen for.
	 *
	 * While it can listen to any event, generally the logic run by a rule
	 * requires that `event.target` be an instance of `HTMLElement`.
	 */
	trigger: Trigger;
	/**
	 * Event name (type) this rule will dispatch.
	 */
	channel: Channel;
	/**
	 * Ordered set of {@link MatcherDefinition Matchers}.
	 */
	matchers: MatcherDefinition[];
}
type RuleMap = Map<UniqueID, Rule>;

/**
 * Map indexed by {@link Trigger Triggers} (event names), containing arrays
 * of {@link UniqueID UniqueIDs} that correspond to {@link Rule rules} in the
 * {@link Ruleset} that listen for that event.
 */
export type EventToIDMap = Map<Trigger, UniqueID[]>;

/**
 * Called when a {@link Rule} is added or removed from the {@link Ruleset}.
 */
export type RuleActionCallback = (rule: Rule, rules: RuleMap, events: EventToIDMap) => void;

/**
 * Ruleset object, created with {@link createRuleset}.
 */
export type Ruleset = {
	/**
	 * Add one or more {@link Rule rules} to the set.
	 *
	 * Rules with `id`s that already exist in the set will be ignored: If you
	 * need to replace an existing rule, first {@link remove} it.
	 */
	push: (...toAdd: Rule[]) => void;

	/**
	 * Remove one or more {@link Rule rules} from the set.
	 *
	 * {@link Rule} object arguments don't need to exist in the set to be
	 * removed: This will only extract their `id`s and use those to look up
	 * rules in the set.
	 */
	remove: (...toRemove: Array<Rule|UniqueID>) => void;

	/**
	 * Retrieve a {@link Rule} from the set.
	 */
	get: (id: Rule|UniqueID) => Rule | undefined;

	/**
	 * Returns an array of all {@link Rule rules} in the set.
	 */
	all: () => Rule[];

	/**
	 * Remove all {@link Rule rules} from the set.
	 *
	 * Note that this will call `onDelete` for each rule removed.
	 */
	clear: () => void;

	/**
	 * Return an array of all {@link Rule rules} that match the given {@link Trigger}.
	 *
	 * Returns an empty array if no such rules exist, or if there are no known
	 * events with that name.
	 */
	getForEvent: (event: Trigger) => Rule[];
}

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

/**
 * Resolve a {@link Rule} or {@link UniqueID} to a {@link UniqueID}.
 *
 * This doesn't verify that such an ID represents a rule in a {@link Ruleset}.
 */
export const resolveId = (id: Rule|UniqueID): UniqueID => {
	return typeof id === "string" ? id : id.id;
}

/**
 * Determine if `ruleset` is a {@link Ruleset}.
 */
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

/**
 * Determine if `rule` is a {@link Rule}.
 */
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