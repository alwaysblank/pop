import {
	CollectedData,
	CSSSelector,
	logger,
	objectHasProps,
	unquote
} from './util';
import {getXPathExpression} from './xpath';

export type XPathSource = string;
export type StringSource = string;
export type Type = keyof SourceTypeMap;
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
type MatcherBase = {
	selector: CSSSelector;
	action: number;
}
export type Collect = MatcherBase & {
	action: typeof MatcherAction['COLLECT'];
	collectors: CollectorDefinition[];
}
export type CollectThenTerminate = MatcherBase & {
	action: typeof MatcherAction['COLLECT_THEN_TERMINATE'];
	collectors: CollectorDefinition[];
}
export type Terminate = MatcherBase & {
	action: typeof MatcherAction['TERMINATE'];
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

export const isMatcherDefinition = (definition: unknown): definition is MatcherDefinition => {
	if (!objectHasProps(definition, {
		selector: 'string',
		action: 'number',
	})) {
		return false;
	}

	const {action} = definition;

	if (MatcherAction.TERMINATE === action) {
		return true;
	}
	if (MatcherAction.COLLECT === action || MatcherAction.COLLECT_THEN_TERMINATE === action) {
		return objectHasProps(definition, {collectors: 'array'})
			&& definition.collectors.every(isCollectorDefinition);
	}
	return false;
}

export default makeCollectorBuilder;