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
	function: Function;
	any: any; // i.e. we just care that the key is set, not what the value type is.
	undefined: undefined; // i.e. it doesn't exist.
}
export type PropertyRule = Record<string, keyof TypeMap>;
export type ObjectType<P extends PropertyRule> = {
	[Property in keyof P]: TypeMap[P[Property]];
}
export type ValueOf<T> = T[keyof T];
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
			case 'function':
				if (typeof v !== 'function') return false;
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
			logger = window.pop_logger?.info || console.log;
			break;
		case 'debug':
			logger = window.pop_logger?.debug || console.debug;
			break;
		case 'warn':
			logger = window.pop_logger?.warn || console.warn;
			break;
		case 'error':
			logger = window.pop_logger?.error || console.error;
			break;
	}
	logger && logger(message, ...args);
}

export const unquote = (string: string) => {
	return string.replace(/^"(.*)"$/, '$1');
}

export const toString = (input: unknown): string => {
	if ('string' === typeof input) return input;
	if ('number' === typeof input || 'boolean' === typeof input) return String(input);
	throw new TypeError('Invalid string');
}
export const toNumber = (input: unknown): number => {
	if ('number' === typeof input) return input;
	if ('boolean' === typeof input) return input ? 1 : 0;
	if ('string' === typeof input) {
		const toNum = Number(input);
		if (!Number.isNaN(toNum)) return toNum;
	}
	throw new TypeError('Invalid number');
};
export const toBoolean = (input: unknown): boolean => {
	if ('boolean' === typeof input) return input;
	if ('string' === typeof input) {
		if ('false' === input) return false;
		if ('true' === input) return true;
	}
	return !!input;
}