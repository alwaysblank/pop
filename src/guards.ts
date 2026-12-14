/**
 * Functions to determine if a value is a particular type.
 *
 * @module pop/guards
 */

import {objectHasProps} from "./util";
import {MatcherAction} from "./matcher";
import {createXPathExpression} from "./xpath";
import type {
    CollectorDefinition,
    CSSSelector,
    MatcherDefinition,
    Pop,
    Rule,
    Ruleset,
    StringSource,
    XPathSource
} from "./types";

const selectorFragment = document.createDocumentFragment();
/**
 * Is `selector` a {@link CSSSelector}?
 */
export const isCssSelector = (selector: unknown): selector is CSSSelector => {
    if (typeof selector !== 'string' || selector.trim().length === 0) return false;

    try {
        selectorFragment.querySelector(selector);
        return true;
    } catch {
        return false;
    }
};
/**
 * Is `source` a {@link StringSource}?
 */
export const isStringSource = (source: unknown): source is StringSource => {
    return 'string' === typeof source && source.startsWith('"') && source.endsWith('"');

};
/**
 * Is `source` a {@link XPathSource}?
 */
export const isXPathSource = (source: unknown): source is XPathSource => {
    return 'string' === typeof source && typeof createXPathExpression(source) !== 'undefined';
}
/**
 * Is `definition` a {@link CollectorDefinition}?
 */
export const isCollectorDefinition = (definition: unknown): definition is CollectorDefinition => {
    if (!objectHasProps(definition, {
        sources: 'array',
        key: 'string',
    })) {
        return false;
    }

    return definition.sources.every(s => isStringSource(s) || isXPathSource(s));
}
/**
 * Is `definition` a {@link MatcherDefinition}?
 */
export const isMatcherDefinition = (definition: unknown): definition is MatcherDefinition => {
    if (!objectHasProps(definition, {
        selector: 'string',
        action: 'number',
    })) {
        return false;
    }

    const {action} = definition;

    if (!isCssSelector(definition.selector)) {
        return false;
    }

    if (MatcherAction.TERMINATE === action) {
        return true;
    }
    if (MatcherAction.COLLECT === action || MatcherAction.COLLECT_THEN_TERMINATE === action) {
        return objectHasProps(definition, {collectors: 'array'})
            && definition.collectors.every(isCollectorDefinition);
    }
    return false;
}
/**
 * Is `ruleset` a {@link Ruleset}?
 */
export const isRuleset = (ruleset: unknown): ruleset is Ruleset => {
    return objectHasProps(ruleset, {
        push: 'function',
        remove: 'function',
        get: 'function',
        all: 'function',
        clear: 'function',
        getForEvent: 'function',
    });
}
/**
 * Is `rule` a {@link Rule}?
 */
export const isRule = (rule: unknown): rule is Rule => {
    if (!objectHasProps(rule, {
        id: 'string',
        trigger: 'string',
        channel: 'string',
        matchers: 'array',
    })) {
        return false;
    }

    return rule.matchers.every(isMatcherDefinition);
}
/**
 * Determine whether a value is a {@link Pop} instance.
 */
export const isPop = (pop: unknown): pop is Pop => {
    return objectHasProps(pop, {
        rules: 'object',
    }) && isRuleset(pop.rules);
}