import Rules, {Rule} from './rules';
import makeQueue from './queue';
import makeCollectorBuilder from './collector';
import {CollectedData} from './util';
import PopEvent from './event';

type InstanceInit = ['lc', 'init', 'pre'|'post', Pop];
type RuleAction = ['lc', 'rule', 'add'|'remove', Rule, Pop];
type Hub = Window|Document|DocumentFragment|HTMLElement; // Only allow Nodes which can receive events that bubble up the DOM.

class Pop {
	static EVENT_CHANNEL = 'pop/event';

	private controller = new AbortController();
	private readonly _rules: Rules;
	private _queue: Rule[] = []; // Transient queue for adding rules; should be empty most of the time.

	constructor(
		private hub: Hub,
		queue: typeof this._queue = [],
	) {
		this.send<InstanceInit>(['lc', 'init', 'pre', this]);
		this._rules = new Rules({
			onSet: (rule: Rule) => {
				this.hub.addEventListener(rule.trigger, this, {signal: this.controller.signal});
				this.send<RuleAction>(['lc', 'rule', 'add', rule, this]);
			},
			onDelete: (rule: Rule) => {
				this.hub.removeEventListener(rule.trigger, this);
				this.send<RuleAction>(['lc', 'rule', 'remove', rule, this]);
			},
		});
		this._queue = makeQueue(queue, (rule: Rule) => this._rules.add(rule));
		this.send<InstanceInit>(['lc', 'init', 'post', this]);
	}

	private send<P>(payload: P, channel: string = Pop.EVENT_CHANNEL) {
		this.hub.dispatchEvent(new PopEvent(channel, payload));
	}

	get queue(): typeof this._queue {
		return this._queue;
	}

	set queue(queue: typeof this._queue) {
		this._queue = makeQueue(queue, (rule: Rule) => this._rules.add(rule));
	}

	get rules(): typeof this._rules {
		return this._rules;
	}

	set rules(_: never) {
		throw new TypeError('Cannot set rules property');
	}

	flush() {
		this._rules.clear();
		this.controller.abort();
	}

	handleEvent(event: Event) {
		const rules = this._rules.forEvent(event.type);
		if (!rules || !rules.length) return;
		for (let i = 0; i < rules.length; i++) {
			// Rules don't depend on each other, so run them all asynchronously to prevent blocking.
			this.evaluateRule(rules[i], event);
		}
	}

	private async evaluateRule(rule: Rule, event: Event) {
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
		this.send(data, channel);
	}
}

export default Pop;