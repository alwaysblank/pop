declare global {
	interface Window {
		pop_logger?: Partial<{
			info: (message: string, ...args: unknown[]) => void;
			debug: (message: string, ...args: unknown[]) => void;
			warn: (message: string, ...args: unknown[]) => void;
			error: (message: string, ...args: unknown[]) => void;
		}>;
	}
}

export type TypeMap = {
	string: string;
	boolean: boolean;
	number: number;
	array: Array<unknown>;
	object: object;
	any: any; // i.e. we just care that the key is set, not what the value type is.
	undefined: undefined; // i.e. it doesn't exist.
}
export type PropertyRule = Record<string, keyof TypeMap>;
export type ObjectType<P extends PropertyRule> = {
	[Property in keyof P]: TypeMap[P[Property]];
}
export type CSSSelector = string;
export type CollectedData = Record<string, string | number | boolean>;

/**
 * Determine if `obj` is an object and has all properties specified in `props`, with the types specified.
 */
export const objectHasProps = <Props extends Record<string, keyof TypeMap
>>(
	obj: unknown,
	props: Props
): obj is ObjectType<Props> => {
	if (typeof obj !== 'object' || obj === null) return false;

	const record = obj as Record<string, unknown>;
	for (const k in props) {
		if (!(k in record) && props[k] !== 'undefined') return false;
		const v = record[k];

		switch (props[k]) {
			case 'any':
				break;
			case 'array':
				if (!Array.isArray(v)) return false;
				break;
			case 'object':
				if (typeof v !== 'object' || v === null) return false;
				break;
			default:
				if (typeof v !== props[k]) return false;
		}
	}
	return true;
};

/**
 * Log a message.
 */
export const logger = (level: 'info'|'debug'|'warn'|'error', message: string, ...args: unknown[] ) => {
	let logger;
	switch (level) {
		case 'info':
			logger = window?.pop_logger?.info || console.log;
			break;
		case 'debug':
			logger = window?.pop_logger?.debug || console.debug;
			break;
		case 'warn':
			logger = window?.pop_logger?.warn || console.warn;
			break;
		case 'error':
			logger = window?.pop_logger?.error || console.error;
			break;
	}
	logger(message, ...args);
}

const selectorFragment = document.createDocumentFragment();
const validSelectorCache = new Set();
const invalidSelectorCache = new Set();

export const isCSSSelector = (selector: unknown): selector is CSSSelector => {
	if (typeof selector !== 'string' || '' === selector.trim()) return false;
	if (invalidSelectorCache.has(selector)) return false;
	if (validSelectorCache.has(selector)) return true;
	try {
		selectorFragment.querySelector(selector);
		validSelectorCache.add(selector);
	} catch {
		invalidSelectorCache.add(selector);
	}

	return isCSSSelector(selector);
};

const expressionCache = new Map<string, XPathExpression>();
const expressionEvaluator = new XPathEvaluator();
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