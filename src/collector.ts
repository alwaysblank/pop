/**
 * Logic for extracting data from the DOM as part of a {@link Rule}.
 *
 * This is the heart of Pop, but implementors and users will generally not
 * interact with it directly. Instead, you interact with it by defining
 * {@link Rule Rules} and passing those to the {@link Pop} instance.
 *
 * @module pop/collector
 */

import {Pop} from './pop';
import {Rule} from './ruleset';
import {CollectedData, CSSSelector, logger, objectHasProps, unquote} from './util';

/**
 * Identifies a string containing an XPath expression, which will be evaluated against the matched DOM element if its associated {@link CollectorDefinition} matches.
 *
 * This is in contrast to {@link StringSource} strings, which are string literals that are simply returned,
 * not evaluated.
 */
export type XPathSource = string;

/**
 * Identifies a string literal sources, which will simply be returned if their associated {@link CollectorDefinition} matches.
 *
 * This is in contrast to {@link XPathSource} strings, which represent an XPath expression, and which will be evaluated
 * against the matched DOM element to determine what to return.
 */
export type StringSource = string;

/**
 *
 */
export type Key = string;
export type Source = StringSource | XPathSource;
export type CollectorDefinition = {
	sources: Source[];
	key: Key;
}
export type Collect = {
	action: typeof MatcherAction['COLLECT'];
	selector: CSSSelector;
	collectors: CollectorDefinition[];
}
export type CollectThenTerminate = {
	action: typeof MatcherAction['COLLECT_THEN_TERMINATE'];
	selector: CSSSelector;
	collectors: CollectorDefinition[];
}
export type Terminate = {
	action: typeof MatcherAction['TERMINATE'];
	selector: CSSSelector;
}
export type MatcherDefinition = Collect | CollectThenTerminate | Terminate;

export const MatcherAction = {
	COLLECT: 1,
	COLLECT_THEN_TERMINATE: 2,
	TERMINATE: 3,
} as const;

const makeCollectorBuilder = (data: CollectedData) => (element: Element) => {
	const parser = makeXPathParserBuilder(element);
	return <T extends boolean|string|number>(key: Key, source: Source) => {
		const value = isStringSource(source) ? unquote(source) : parser(source);
		if ("undefined" === typeof value) {
			return false;
		}
		data[key] = value;
		return true;
	}
}

const expressionCache = new Map<string, XPathExpression>();
const expressionEvaluator = new XPathEvaluator();

/**
 * Create an XPath expression from a string, if possible.
 *
 * @returns An XPath expression, or `undefined` if the string is not a valid XPath expression.
 */
export const getXPathExpression = (pathString: string): undefined | XPathExpression => {
	if (expressionCache.has(pathString)) {
		return expressionCache.get(pathString);
	}
	try {
		const expression = expressionEvaluator.createExpression(pathString);
		expressionCache.set(pathString, expression);
		return expression;
	} catch (e) {
		return undefined;
	}
}

/**
 * Build a parser for individual XPath expressions.
 */
export const makeXPathParserBuilder = (el: Element) => (path: XPathSource) => {
	const expression = getXPathExpression(path);
	if (!(expression instanceof XPathExpression)) return undefined;
	try {
		const result = expression.evaluate(
			el,
			XPathResult.ANY_TYPE,
		);
		if (1 === result.resultType) {
			return Number.isFinite( result.numberValue ) ? result.numberValue : undefined;
		}
		if ( 2 === result.resultType) {
			return result.stringValue.length ? result.stringValue : undefined;
		}
		if ( 3 === result.resultType) {
			return result.booleanValue;
		}
		return undefined; // We don't currently support any other types.
	} catch (e) {
		logger('error', 'Failed to evaluate XPath expression', e);
		return undefined;
	}
}

export const isStringSource = (source: unknown): source is StringSource => {
	return 'string' === typeof source && source.startsWith('"') && source.endsWith('"');

};

export const isXPathSource = (source: unknown): source is XPathSource => {
	return 'string' === typeof source && typeof getXPathExpression(source) !== 'undefined';
}

export const isCollectorDefinition = (definition: unknown): definition is CollectorDefinition => {
	if (!objectHasProps(definition, {
		sources: 'array',
		key: 'string',
	})) {
		return false;
	}

	return definition.sources.every(s => isStringSource(s) || isXPathSource(s));
}

const selectorFragment = document.createDocumentFragment();
export const isCssSelector = (selector: unknown): selector is CSSSelector => {
	if (typeof selector !== 'string' || selector.trim().length === 0) return false;

	try {
		selectorFragment.querySelector(selector);
		return true;
	} catch {
		return false;
	}
};

export const isMatcherDefinition = (definition: unknown): definition is MatcherDefinition => {
	if (!objectHasProps(definition, {
		selector: 'string',
		action: 'number',
	})) {
		return false;
	}

	const {action} = definition;

	if (!isCssSelector(definition.selector)) {
		return false;
	}

	if (MatcherAction.TERMINATE === action) {
		return true;
	}
	if (MatcherAction.COLLECT === action || MatcherAction.COLLECT_THEN_TERMINATE === action) {
		return objectHasProps(definition, {collectors: 'array'})
			&& definition.collectors.every(isCollectorDefinition);
	}
	return false;
}

export function makeMatcherDefinition<A extends Collect['action'] | CollectThenTerminate['action']>(
	action: A, selector: CSSSelector, collectors: CollectorDefinition[],
): Extract<MatcherDefinition, {action: A}>;
export function makeMatcherDefinition(action: Terminate['action'], selector: CSSSelector): Terminate;
export function makeMatcherDefinition(action: MatcherDefinition['action'], selector: CSSSelector, collectors?: CollectorDefinition[]) {
	let matcher;
	if (action === MatcherAction.TERMINATE) {
		matcher = {action, selector};
	} else {
		matcher = {action, selector, collectors};
	}
	if (!isMatcherDefinition(matcher)) {
		throw new Error('Invalid matcher definition');
	}
	return matcher;
}

export const makeCollectorDefinition = (key: Key, ...sources: Source[] ) => {
	const collector = {key, sources};
	if (!isCollectorDefinition(collector)) {
		throw new Error('Invalid collector definition');
	}
	return collector;
}

export default makeCollectorBuilder;