/**
 * Utility functions used across the codebase.
 *
 * @module pop/util
 */
import type {ObjectType, Rule, StringSource, TypeMap, UniqueID} from "./types";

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

/**
 * Strip the leading and trailing `"` from a {@link StringSource}.
 *
 * This will only trim if *both* leading and trailing `"` exist.
 *
 * @param string
 */
export const unquote = (string: string) => {
	return string.replace(/^"(.*)"$/, '$1');
}

/**
 * Returns a UUID.
 *
 * If the context allows it, this will use {@link https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID crypto.randomUUID()}; otherwise it will fall back to a slightly
 * less effective method. This is intended to be a "best effort" for generating a unique ID: Ideally in contexts
 * where a truly unique ID is required (i.e. when creating a {@link Rule}) you pass a UUID on creation to guarantee
 * uniqueness.
 */
export const getUUID = (): UniqueID => {
	try {
		return crypto.randomUUID() as UniqueID;
	} catch (_) {
		return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
			const r = crypto.getRandomValues(new Uint8Array(1))[0];
			const v = c === 'x' ? (r & 0x0f) : ((r & 0x03) | 0x08);
			return v.toString(16);
		}) as UniqueID;
	}
}