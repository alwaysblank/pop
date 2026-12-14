/**
 * Logic for creating matcher definitions.
 *
 * @module pop/matcher
 */

import {isMatcherDefinition} from "./guards";
import {Collect, CollectorDefinition, CollectThenTerminate, CSSSelector, MatcherDefinition, Terminate} from "./types";

export const MatcherAction = {
    COLLECT: 1,
    COLLECT_THEN_TERMINATE: 2,
    TERMINATE: 3,
} as const;

export function createMatcherDefinition<A extends Collect['action'] | CollectThenTerminate['action']>(
    action: A, selector: CSSSelector, collectors: CollectorDefinition[],
): Extract<MatcherDefinition, { action: A }>;
export function createMatcherDefinition(action: Terminate['action'], selector: CSSSelector): Terminate;
export function createMatcherDefinition(action: MatcherDefinition['action'], selector: CSSSelector, collectors?: CollectorDefinition[]) {
    let matcher;
    if (action === MatcherAction.TERMINATE) {
        matcher = {action, selector};
    } else {
        matcher = {action, selector, collectors};
    }
    if (!isMatcherDefinition(matcher)) {
        throw new Error('Invalid matcher definition');
    }
    return matcher;
}