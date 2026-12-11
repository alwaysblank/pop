import {CSSSelector} from './util';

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