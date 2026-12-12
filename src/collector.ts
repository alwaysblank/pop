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
 * XPath expression used to extract data from the DOM.
 */
export type XPathSource = string;

/**
 * String which will simply be returned as-is when a rule matches.
 */
export type StringSource = string;

/**
 * The value type expected to be returned by a {@link CollectorDefinition}.
 */
export type Type = keyof SourceTypeMap;

/**
 *
 */
export type Key = string;
export type Source = StringSource | XPathSource;
export type CollectorDefinition = {
	sources: Source[];
	type: Type;
	key: Key;
}
export type SourceTypeMap = {
	1: number;
	2: string;
	3: boolean;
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
type XPathType = XPathResult['BOOLEAN_TYPE'] | XPathResult['NUMBER_TYPE'] | XPathResult['STRING_TYPE'];

export const MatcherAction = {
	COLLECT: 1,
	COLLECT_THEN_TERMINATE: 2,
	TERMINATE: 3,
} as const;

export const ResultType = {
	NUMBER: 1,
	STRING: 2,
	BOOLEAN: 3,
} as const;

const makeCollectorBuilder = (data: CollectedData) => (element: Element) => (type: Type) => {
	const parser = makeXPathParserBuilder(element)(type);
	return <T extends boolean|string|number>(key: Key, source: Source, converter: (value: unknown) => T) => {
		const value = isStringSource(source) ? unquote(source) : parser(source);
		try {
			data[key] = converter(value);
			return true;
		} catch (_) {
			return false;
		}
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
export const makeXPathParserBuilder = (el: Element) => (type: XPathType) => (path: XPathSource) => {
	const expression = getXPathExpression(path);
	if (!(expression instanceof XPathExpression)) return undefined;
	try {
		const result = expression.evaluate(
			el,
			type,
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
		type: 'number',
		key: 'string',
	})) {
		return false;
	}

	return definition.sources.every(s => isStringSource(s) || isXPathSource(s)) && [1,2,3].includes(definition.type);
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

export const makeCollectorDefinition = (key: Key, type: Type, ...sources: Source[] ) => {
	const collector = {key, type, sources};
	if (!isCollectorDefinition(collector)) {
		throw new Error('Invalid collector definition');
	}
	return collector;
}

export default makeCollectorBuilder;