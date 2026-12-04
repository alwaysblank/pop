import {CSSSelector, objectHasProps} from './util';
import {ExtractorDefinition, isExtractorRule} from './extractor';
import {isCssSelector} from './selector';

export type EventName = string;
export type UniqueID = string;
export type Rule = {
	id: UniqueID;
	event: EventName;
	matchers: CSSSelector[];
	extractors: ExtractorDefinition[];
}
export type RulesConfig = {
	onSet: (rule: Rule, rules: Rules) => void;
	onDelete: (rule: Rule, rules: Rules) => void;
}

class Rules {
	private _rules: Map<UniqueID, Rule> = new Map();
	private _byEvent: Map<EventName, UniqueID[]> = new Map();

	constructor(private config: Partial<RulesConfig> = {}, rules: Rule[] = []) {
		this.add(...rules);
	}

	add(...rules: Rule[]) {
		for (let i = 0; i < rules.length; i++) {
			const rule = rules[i];
			if (this._rules.has(rule.id)) continue; // Only add nonexistent rules.
			this._rules.set(rule.id, rule);
			this._byEvent.set(rule.event, [...(this._byEvent.get(rule.event) ?? []), rule.id]);
			if (this.config.onSet) this.config.onSet(rule, this);
		}
	}

	delete(...ids: Array<Rule|UniqueID>) {
		for (let i = 0; i < ids.length; i++) {
			const id = Rules.resolveId(ids[i]);
			const rule = this._rules.get(id);
			if (!Rules.isRule(rule)) continue; // Doesn't exist, so nothing to do.
			this._byEvent.set(rule.event, this._byEvent.get(rule.event)?.filter(r => r !== id) ?? []);
			this._rules.delete(id);
			if (this.config.onDelete) this.config.onDelete(rule, this);
		}
	}

	get(rule: UniqueID|Rule): Rule|undefined {
		const id = Rules.resolveId(rule);
		return this._rules.get(id);
	}

	rules(): Rule[] {
		return [...this._rules.values()];
	}

	clear() {
		this.delete(...this._rules.keys());
	}

	forEvent(event: EventName): Rule[] {
		const ids = this._byEvent.get(event) ?? [];
		return ids.map(id => this._rules.get(id)).filter(Rules.isRule);
	}

	static resolveId(id: UniqueID|Rule): UniqueID {
		if (Rules.isRule(id)) {
			return id.id;
		}
		return id;
	}

	static isRule(rule: any): rule is Rule {
		if (!objectHasProps(rule, {
			id: 'string',
			event: 'string',
			matchers: 'array',
			extractors: 'array',
		})) {
			return false;
		}

		return rule.matchers.every(isCssSelector) && rule.extractors.every(isExtractorRule);
	}
}

export default Rules;