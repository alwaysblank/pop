/**
 * Logic for extracting data from the DOM as part of a {@link Rule}.
 *
 * This is the heart of Pop, but implementors and users will generally not
 * interact with it directly. Instead, you interact with it by defining
 * {@link Rule Rules} and passing those to the {@link Pop} instance.
 *
 * @module pop/collector
 */

import {unquote} from './util';
import {makeXPathParserBuilder} from "./xpath";
import {isCollectorDefinition, isStringSource} from "./guards";
import type {CollectedData, Key, Pop, Rule, Source, CollectorDefinition} from "./types";

/**
 * Returns a curried function that inserts data into `data` based on the {@link Key} and {@link Source} of a {@link CollectorDefinition}.
 */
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

export const createCollectorDefinition = (key: Key, ...sources: Source[] ) => {
	const collector = {key, sources};
	if (!isCollectorDefinition(collector)) {
		throw new Error('Invalid collector definition');
	}
	return collector;
}

export default makeCollectorBuilder;