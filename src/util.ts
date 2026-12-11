/**
 * Utility functions used across the codebase.
 *
 * @module pop/util
 */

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
	for (const key in props) {
		if (!(key in record) && props[key] !== 'undefined') return false;
		const value = record[key];
		const expectedType = props[key];
		if ('any' === expectedType) {
			continue;
		}
		if ('array' === expectedType) {
			if (Array.isArray(value)) {
				continue;
			} else {
				return false;
			}
		}
		if ('object' === expectedType && (typeof value !== 'object' || value === null)) {
			return false;
		}
		if ('function' === expectedType && typeof value !== 'function') {
			return false;
		}
		if (typeof value !== expectedType) return false;
	}
	return true;
};

/**
 * Log a message.
 */
export const logger = (level: 'info'|'debug'|'warn'|'error', message: string, ...args: unknown[] ) => {
	const logger = window.pop_logger?.[level] || console[level === 'info' ? 'log' : level];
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

export const getUUID = () => {
	try {
		return crypto.randomUUID();
	} catch (_) {
		return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
			const r = crypto.getRandomValues(new Uint8Array(1))[0];
			const v = c === 'x' ? (r & 0x0f) : ((r & 0x03) | 0x08);
			return v.toString(16);
		});
	}
}