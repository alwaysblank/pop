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

export const ensureLocalXPath = (string: string): undefined | string => {
	if (!string.startsWith('.')) {
		string = `.${string}`;
	}
	const valid = 'undefined' !== typeof getXPathExpression(string);

	return valid ? string : undefined;
}