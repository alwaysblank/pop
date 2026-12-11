import createRuleset, {isRuleset, Rule} from './ruleset';
import makeCollectorBuilder from './collector';
import {CollectedData, objectHasProps} from './util';
import PopEvent from './event';

type Hub = Window|Document|DocumentFragment|HTMLElement; // Only allow Nodes which can receive events that bubble up the DOM.
export type Pop = {
	rules: ReturnType<typeof createRuleset>,
}

const createPop = (hub: Hub, initialRules: Rule[] = []): Pop => {
	const controller = new AbortController();
	const rules = createRuleset(
		rule => hub.addEventListener(rule.trigger, eventHandler, {signal: controller.signal}),
		rule => hub.removeEventListener(rule.trigger, eventHandler),
	)

	const send = (data: CollectedData, channel: string) => {
		hub.dispatchEvent(new PopEvent(channel, data));
	}

	const evaluateRule = async (rule: Rule, event: Event) => {
		const elements= event.composedPath().filter(e => e instanceof Element);
		const data: CollectedData = {};
		const {matchers, channel} = rule;
		const needsElement = makeCollectorBuilder(data);
		forElements: for (let i = 0; i < elements.length; i++) {
			const element = elements[i];
			const needsType = needsElement(element)
			for (let j = 0; j < matchers.length; j++) {
				const matcher = matchers[j];
				if (!element.matches(matcher.selector)) continue;
				if (matcher.action === 'COLLECT' || matcher.action === 'COLLECT_THEN_TERMINATE') {
					const {collectors} = matcher;
					for (let k = 0; k < collectors.length; k++) {
						const {key, type, sources} = collectors[k];
						const parser = needsType(type);
						for (let l = 0; l < sources.length; l++) {
							if (parser(key, sources[l])) break;
						}
					}
				}
				if(matcher.action === 'COLLECT_THEN_TERMINATE' || matcher.action === 'TERMINATE') break forElements;
			}
		}
		send(data, channel);
	}

	const eventHandler = (event: Event) => {
		const eventRules = rules.getForEvent(event.type);
		if (!eventRules || !eventRules.length) {
			return;
		}
		for (let i = 0; i < eventRules.length; i++) {
			evaluateRule(eventRules[i], event);
		}
	}

	rules.push(...initialRules);

	return {rules};
}

export const isPop = (pop: unknown): pop is Pop => {
	return objectHasProps(pop, {
		rules: 'object',
	}) && isRuleset(pop.rules);
}

export default createPop;