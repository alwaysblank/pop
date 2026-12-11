import Rules, {EventName, Rule} from './rules';
import makeQueue from './queue';
import makeMatcher from './matcher';
import makeExtractionHandler from './extractor';
import {CollectedData} from './util';

class Pop {
	private controller = new AbortController();
	private _rules: Rules;
	private _queue: Rule[] = []; // Transient queue for adding rules; should be empty most of the time.

	constructor(
		private dispatcher: EventTarget,
		private dispatchEvent: EventName,
		queue: typeof this._queue = [],
	) {
		this._rules = new Rules({
			onSet: (rule: Rule) => this.dispatcher.addEventListener(rule.event, this, {signal: this.controller.signal}),
			onDelete: (rule: Rule) => this.dispatcher.removeEventListener(rule.event, this),
		});
		this._queue = makeQueue(queue, (rule: Rule) => this._rules.add(rule));
	}

	get queue(): typeof this._queue {
		return this._queue;
	}

	set queue(queue: typeof this._queue) {
		this.flush();
		this._queue = makeQueue(queue, (rule: Rule) => this._rules.add(rule));
	}

	get rules(): typeof this._rules {
		return this._rules;
	}

	set rules(rules: Rule[]|Rules) {
		const list = rules instanceof Rules ? rules.rules() : rules;
		this._rules.clear();
		this._rules.add(...list);
	}

	flush() {
		this._rules.clear();
		this.controller.abort();
	}

	handleEvent(event: Event) {
		const rules = this.rules.forEvent(event.type);
		if (!rules || !rules.length) return;
		for (let i = 0; i < rules.length; i++) {
			// Rules don't depend on each other, so run them all asynchronously to prevent blocking.
			this.evaluateRule(rules[i], event);
		}
	}

	private async evaluateRule(rule: Rule, event: Event) {
		const matcher = makeMatcher(rule);
		const elements= event.composedPath().filter(matcher);
		const data: CollectedData = {};
		const needsElement = makeExtractionHandler(data);
		for (let i = 0; i < elements.length; i++) {
			const needsExtractor = needsElement(elements[i]);
			for (let j = 0; j < rule.extractors.length; j++) {
				const parseSource = needsExtractor(rule.extractors[j].type);
				for (let k = 0; k < rule.extractors[j].source.length; k++) {
					parseSource(rule.extractors[j].key, rule.extractors[j].source[k]);
				}
			}
		}
		this.dispatcher.dispatchEvent(new CustomEvent(this.dispatchEvent, {detail: data}));
	}
}

export default Pop;