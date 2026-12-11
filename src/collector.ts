import {CollectedData, CSSSelector, logger, objectHasProps, unquote, ValueOf} from './util';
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
type SourceTypeMap = {
	1: number;
	2: string;
	3: boolean;
}
type MatcherBase = {
	selector: CSSSelector;
	action: number;
}
export type Collect = MatcherBase & {
	action: typeof actionType['COLLECT'];
	collectors: CollectorDefinition[];
}
export type CollectThenTerminate = MatcherBase & {
	action: typeof actionType['COLLECT_THEN_TERMINATE'];
	collectors: CollectorDefinition[];
}
export type Terminate = MatcherBase & {
	action: typeof actionType['TERMINATE'];
}
export type MatcherDefinition = Collect | CollectThenTerminate | Terminate;

export const actionType = {
	COLLECT: 1,
	COLLECT_THEN_TERMINATE: 2,
	TERMINATE: 3,
} as const;

export const conformTo = {
	NUMBER: 1,
	STRING: 2,
	BOOLEAN: 3,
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
export const conformString = (input: unknown): string => {
	if ('string' === typeof input) return input;
	if ('number' === typeof input || 'boolean' === typeof input) return String(input);
	throw new TypeError('Invalid string');
}
export const conformNumber = (input: unknown): number => {
	if ('number' === typeof input) return input;
	if ('boolean' === typeof input) return input ? 1 : 0;
	if ('string' === typeof input) {
		const toNum = Number(input);
		if (!Number.isNaN(toNum)) return toNum;
	}
	throw new TypeError('Invalid number');
};
const conformBoolean = (input: unknown): boolean => {
	if ('boolean' === typeof input) return input;
	if ('string' === typeof input) {
		if ('false' === input) return false;
		if ('true' === input) return true;
	}
	return !!input;
}
const conformers: { [K in keyof SourceTypeMap]: (value: unknown) => SourceTypeMap[K] } = {
	1: conformNumber,
	2: conformString,
	3: conformBoolean,
};


export const makeConformerBuilder = <T extends keyof SourceTypeMap>(expectedType: T) => {
	const conformer = conformers[expectedType];
	return (value: SourceTypeMap[T]|undefined) => {
		let result;
		try {
			result = conformer(value);
		} catch (_) {
			result = undefined;
		}
		return result;
	}
}

const typeResultKey = {
	[conformTo.BOOLEAN]: 'booleanValue',
	[conformTo.NUMBER]: 'numberValue',
	[conformTo.STRING]: 'stringValue',
} as const;
export const makeXPathParserBuilder = (el: Element) => (type: Type) => (path: XPathSource) => {
	const expression = getXPathExpression(path);
	if (!(expression instanceof XPathExpression)) return undefined;
	/*
	 * In the current implementation we use the same integers to represent our
	 * "conform type" (the type we want our result to have) and the "XPath type"
	 * (the type we expect the XPath expression to return). This allows for a
	 * simple conversion, but these values may not always correspond so we
	 * include this mapping to make it clear what we're doing.
	 */
	const xPathType = [undefined,1,2,3][type];
	try {
		const result = expression.evaluate(
			el,
			xPathType,
		);
		if (result.resultType !== xPathType) return undefined;
		return result[typeResultKey[type]];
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

	return definition.sources.every(s => isStringSource(s) || isXPathSource(s)) && definition.type in conformTo;
}

export const isMatcherDefinition = (definition: unknown): definition is MatcherDefinition => {
	if (!objectHasProps(definition, {
		selector: 'string',
		action: 'number',
	})) {
		return false;
	}

	const {action} = definition;

	if (actionType.TERMINATE === action) {
		return true;
	}
	if (actionType.COLLECT === action || actionType.COLLECT_THEN_TERMINATE === action) {
		return objectHasProps(definition, {collectors: 'array'})
			? definition.collectors.every(isCollectorDefinition)
			: false;
	}
	return false;
}

export default makeCollectorBuilder;