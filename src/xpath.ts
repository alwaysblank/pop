/**
 * Logic for creating XPath expressions and parsers.
 *
 * @module pop/xpath
 */

import {logger} from "./util";
import {XPathSource} from "./types";

const expressionCache = new Map<string, XPathExpression>();
const expressionEvaluator = new XPathEvaluator();
/**
 * Create an XPath expression from a string, if possible.
 *
 * @returns An XPath expression, or `undefined` if the string is not a valid XPath expression.
 */
export const createXPathExpression = (pathString: string): undefined | XPathExpression => {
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
 * Return a curried function for parsing data from DOM elements based on an XPath expression.
 */
export const makeXPathParserBuilder = (el: Element) => (path: XPathSource) => {
    const expression = createXPathExpression(path);
    if (!(expression instanceof XPathExpression)) return undefined;
    try {
        const result = expression.evaluate(
            el,
            XPathResult.ANY_TYPE,
        );
        if (1 === result.resultType) {
            return Number.isFinite(result.numberValue) ? result.numberValue : undefined;
        }
        if (2 === result.resultType) {
            return result.stringValue.length ? result.stringValue : undefined;
        }
        if (3 === result.resultType) {
            return result.booleanValue;
        }
        return undefined; // We don't currently support any other types.
    } catch (e) {
        logger('error', 'Failed to evaluate XPath expression', e);
        return undefined;
    }
}