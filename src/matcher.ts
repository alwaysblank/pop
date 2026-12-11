import {isCSSSelector} from './util';
import {Rule} from './rules';

export type MatchedElement = Element;

const makeMatcher = (rule: Rule) => (element: unknown): element is MatchedElement => {
	if (!(element instanceof Element)) return false;
	const selector = rule.matchers.filter(isCSSSelector).join(',');
	return element.matches(selector)
}

export default makeMatcher;