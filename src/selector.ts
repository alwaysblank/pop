import {CSSSelector} from './util';

const selectorFragment = document.createDocumentFragment();
export const isCssSelector = (selector: unknown): selector is CSSSelector => {
	if (typeof selector !== 'string' || selector.trim().length === 0) return false;

	try {
		selectorFragment.querySelector(selector);
		return true;
	} catch {
		return false;
	}
};