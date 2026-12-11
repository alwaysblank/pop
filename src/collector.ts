import {CollectedData, CSSSelector, logger, objectHasProps, unquote} from './util';
import {getXPathExpression} from './xpath';

export type XPathSource = string;
export type StringSource = string;
export type Type = keyof typeof typeMap;
export type Key = string;
export type Source = StringSource | XPathSource;
export type CollectorDefinition = {
	sources: Source[];
	type: Type;
	key: Key;
}
type SourceTypeMap = {
	'STRING': string;
	'NUMBER': number;
	'BOOLEAN': boolean;
}
type MatcherBase = {
	selector: CSSSelector;
	action: 'COLLECT' | 'TERMINATE' | 'COLLECT_THEN_TERMINATE';
}
export type Collect = MatcherBase & {
	action: 'COLLECT';
	collectors: CollectorDefinition[];
}
export type CollectThenTerminate = MatcherBase & {
	action: 'COLLECT_THEN_TERMINATE';
	collectors: CollectorDefinition[];
}
export type Terminate = MatcherBase & {
	action: 'TERMINATE';
}
export type MatcherDefinition = Collect | CollectThenTerminate | Terminate;

export const typeMap = {
	STRING: XPathResult.STRING_TYPE,
	NUMBER: XPathResult.NUMBER_TYPE,
	BOOLEAN: XPathResult.BOOLEAN_TYPE,
} as const;

const makeCollectorBuilder = (data: CollectedData) => {
	return (element: Element) => {
		const needsType = makeXPathParserBuilder(element);
		return (type: Type) => {
			const conformer = makeConformerBuilder(type);
			const parser = needsType(type);
			return (key: Key, source: Source) => {
				let value;
				if (isStringSource(source)) {
					value = conformer(unquote(source));
				} else if (isXPathSource(source)) {
					value = conformer(parser(source));
				} else {
					// No ideal what this is, but we can't do anything with it.
					return false;
				}
				if ('undefined' !== typeof value) {
					data[key] = value;
					return true;
				}
				return false;
			}
		}
	}
}

export const makeConformerBuilder = (expectedType: CollectorDefinition['type']) => (value: unknown): undefined|SourceTypeMap[typeof expectedType] => {
	if ('undefined' === typeof value) return undefined; // We can't coerce undefined to anything.
	if ('STRING' === expectedType) return String(value);
	if ('NUMBER' === expectedType) {
		if ('number' === typeof value) return value;
		if ('string' === typeof value) {
			const toNum = Number(value);
			return Number.isNaN(toNum) ? undefined : toNum;
		}
		if ('boolean' === typeof value) return value ? 1 : 0;
		else return undefined;
	}
	if ('BOOLEAN' === expectedType) {
		if ('false' === value) return false;
		if ('true' === value) return true;
		return !!value;
	}

	return undefined
}

export const makeXPathParserBuilder = (el: Element) => (type: CollectorDefinition['type']) => (path: XPathSource) => {
	const expectedType = typeMap[type];
	const expression = getXPathExpression(path);
	if (!(expression instanceof XPathExpression)) return undefined;

	try {
		const result = expression.evaluate(
			el,
			expectedType
		);
		if (result.resultType !== expectedType) return undefined;

		switch (type) {
			case 'STRING': return result.stringValue.length ? result.stringValue : undefined;
			case 'NUMBER': return Number.isFinite( result.numberValue ) ? result.numberValue : undefined;
			case 'BOOLEAN': return result.booleanValue;
			default: return undefined;
		}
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
		type: 'string',
		key: 'string',
	})) {
		return false;
	}

	return definition.sources.every(s => isStringSource(s) || isXPathSource(s)) && definition.type in typeMap;
}

export const isMatcherDefinition = (definition: unknown): definition is MatcherDefinition => {
	if (!objectHasProps(definition, {
		selector: 'string',
		action: 'string',
	})) {
		return false;
	}

	switch (definition.action) {
		case 'COLLECT':
		case 'COLLECT_THEN_TERMINATE': {
			if (!objectHasProps(definition, {collectors: 'array'})) return false;
			return definition.collectors.every(isCollectorDefinition);
		}
		// Nothing to actually test on Terminate, but we need to return true here so default can fail for unknown actions.
		case 'TERMINATE': return true;
		default: return false;
	}
}

export default makeCollectorBuilder;