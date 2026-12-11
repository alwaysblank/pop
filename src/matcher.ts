import {Rule} from './rules';
import {isCssSelector} from './selector';

export type MatchedElement = Element;

const makeMatcher = (rule: Rule) => (element: unknown): element is MatchedElement => {
	if (!(element instanceof Element)) return false;
	const selector = rule.matchers.filter(isCssSelector).join(',');
	return element.matches(selector)
}

export default makeMatcher;