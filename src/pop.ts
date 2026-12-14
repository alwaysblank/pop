/**
 * Pop is a library for declaratively harvesting data from the DOM in response to specified events.
 *
 * @module pop
 */

import createRuleset, {createRule} from './ruleset';
import makeCollectorBuilder, {createCollectorDefinition} from './collector';
import {objectHasProps} from './util';
import PopEvent from './event';
import {createMatcherDefinition, MatcherAction} from "./matcher";
import type {CollectedData, Hub, Pop, Rule, Trigger} from "./types";
import {isRuleset} from "./guards";

const {COLLECT} = MatcherAction;

/**
 * Create a {@link Pop} instance.
 *
 * @param hub An `EventTarget` that can receive events that bubble up the DOM—usually `window`.
 * @param [initialRules] An array of {@link Rule} instances.
 */
const createPop = (hub: Hub, initialRules: Rule[] = []): Pop => {
	const controller = new AbortController();
	const rules = createRuleset(
		/**
		 * This will be called for events that are shared between rules, but because the listener
		 * signals are identical the browser API won't duplicate the listener.
		 */
		rule => hub.addEventListener(rule.trigger, eventHandler, {signal: controller.signal}),
		/**
		 * The browser API registers only a single listener per event, so we only want to remove
		 * a listener for a given trigger if no other rule relies on it.
		 */
		(rule, _, eventList) => {
			if (eventList.has(rule.trigger)) {
				return;
			}
			hub.removeEventListener(rule.trigger, eventHandler)
		},
	)

	const evaluateRule = (rule: Rule, event: Event) => {
		const elements= event.composedPath().filter(e => e instanceof Element);
		const data: CollectedData = {};
		const {matchers, channel} = rule;
		const needsElement = makeCollectorBuilder(data);
		forElements: for (const element of elements) {
			const collect = needsElement(element)
			for (const matcher of matchers) {
				if (!element.matches(matcher.selector)) {
					continue;
				}
				if ('collectors' in matcher) {
					for (const {key, sources} of matcher.collectors) {
						sources.some(s => collect(key, s))
					}
				}
				if (matcher.action !== COLLECT) {
					break forElements;
				}
			}
		}
		hub.dispatchEvent(new PopEvent(channel, data));
	}

	const eventHandler = (event: Event) => {
		const eventRules = rules.getForEvent(event.type as Trigger);
		for (let i = 0; i < eventRules.length; i++) {
			evaluateRule(eventRules[i], event);
		}
	}

	rules.push(...initialRules);

	return {
		rules,
		rule: {create: createRule},
		matcher: {
			create: createMatcherDefinition,
			actions: MatcherAction,
		},
		collector: {create: createCollectorDefinition},
	};
}

/**
 * Determine whether a value is a {@link Pop} instance.
 */
export const isPop = (pop: unknown): pop is Pop => {
	return objectHasProps(pop, {
		rules: 'object',
	}) && isRuleset(pop.rules);
}

export default createPop;