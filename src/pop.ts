import createRuleset, {isRuleset, Rule, Ruleset} from './ruleset';
import makeCollectorBuilder, {MatcherAction} from './collector';
import {CollectedData, objectHasProps} from './util';
import PopEvent from './event';

/**
 * `EventTarget` that can receive events that bubble up the DOM.
 */
export type Hub = Window|Document|DocumentFragment|HTMLElement;

/**
 * The primary entry point for Pop when interacting at runtime.
 */
export type Pop = {
	rules: Ruleset,
}

const {COLLECT, COLLECT_THEN_TERMINATE, TERMINATE} = MatcherAction;

/**
 * Create a {@link Pop} instance.
 * @param hub An `EventTarget` that can receive events that bubble up the DOM—usually `window`.
 * @param [initialRules] An array of {@link Rule} instances.
 */
const createPop = (hub: Hub, initialRules: Rule[] = []): Pop => {
	const controller = new AbortController();
	const rules = createRuleset(
		rule => hub.addEventListener(rule.trigger, eventHandler, {signal: controller.signal}),
		rule => hub.removeEventListener(rule.trigger, eventHandler),
	)

	const evaluateRule = async (rule: Rule, event: Event) => {
		const elements= event.composedPath().filter(e => e instanceof Element);
		const data: CollectedData = {};
		const {matchers, channel} = rule;
		const needsElement = makeCollectorBuilder(data);
		forElements: for (let i = 0; i < elements.length; i++) {
			const element = elements[i];
			const parser = needsElement(element)
			for (let j = 0; j < matchers.length; j++) {
				const matcher = matchers[j];
				if (!element.matches(matcher.selector)) {
					continue;
				}
				if (matcher.action === COLLECT || matcher.action === COLLECT_THEN_TERMINATE) {
					const {collectors} = matcher;
					for (let k = 0; k < collectors.length; k++) {
						const {key, sources} = collectors[k];
						for (let l = 0; l < sources.length; l++) {
							if (parser(key, sources[l])) {
								break;
							}
						}
					}
				}
				if (matcher.action === COLLECT_THEN_TERMINATE || matcher.action === TERMINATE) {
					break forElements;
				}
			}
		}
		hub.dispatchEvent(new PopEvent(channel, data));
	}

	const eventHandler = (event: Event) => {
		const eventRules = rules.getForEvent(event.type);
		for (let i = 0; i < eventRules.length; i++) {
			evaluateRule(eventRules[i], event);
		}
	}

	rules.push(...initialRules);

	const pop = {rules};

	// We don't really want these being overwritten.
	Object.defineProperties(pop, {
		rules: {
			value: rules,
			writable: false,
			configurable: false,
		},

	})

	return pop;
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