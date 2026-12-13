import {type createMatcherDefinition, MatcherAction} from "./matcher";
import type {createRule, createRuleset} from "./ruleset";
import type {createCollectorDefinition} from "./collector";
import type {objectHasProps} from "./util";

declare global {
    interface Window {
        pop_logger?: Partial<{
            info: (message: string, ...args: unknown[]) => void;
            debug: (message: string, ...args: unknown[]) => void;
            warn: (message: string, ...args: unknown[]) => void;
            error: (message: string, ...args: unknown[]) => void;
        }>;
        pop?: Pop|{rules: Rule[]}
    }
}
export type Brand<K, T> = K & { __brand: T };
/**
 * Identifies a string containing an XPath expression, which will be evaluated against the matched DOM element if its associated {@link CollectorDefinition} matches.
 *
 * This is in contrast to {@link StringSource} strings, which are string literals that are simply returned,
 * not evaluated.
 */
export type XPathSource = Brand<string, 'XPathSource'>;
/**
 * Identifies a string literal sources, which will simply be returned if their associated {@link CollectorDefinition} matches.
 *
 * This is in contrast to {@link XPathSource} strings, which represent an XPath expression, and which will be evaluated
 * against the matched DOM element to determine what to return.
 */
export type StringSource = Brand<string, 'StringSource'>;
/**
 * Describes what should be returned which a {@link MatcherDefinition} matches.
 */
export type Source = StringSource | XPathSource;
/**
 * Key under which data extracted from the DOM will be stored.
 */
export type Key = Brand<string, 'Key'>;
/**
 * Defines how data should be extracted, and what key that data should be stored under.
 *
 * A {@link MatcherDefinition} may include 0 or more of these, which will be evaluated if that matcher matches one or
 * more elements evaluated by a {@link Rule}.
 */
export type CollectorDefinition = {
    sources: Source[];
    key: Key;
}
/**
 * Identifies a CSS selector that will be matched against DOM elements in the event chain when the
 * {@link Rule.trigger trigger} of a {@link Rule} is handled.
 */
export type CSSSelector = Brand<string, 'CSSSelector'>;
/**
 * Object which is used to collect data during the evaluation of a {@link Rule}.
 */
export type CollectedData = Record<string, string | number | boolean>;
/**
 * {@link MatcherDefinition Matcher} which collects data for the current matched DOM element.
 */
export type Collect = {
    action: typeof MatcherAction['COLLECT'];
    selector: CSSSelector;
    collectors: CollectorDefinition[];
}
/**
 * {@link MatcherDefinition Matcher} which collects data for the current matched DOM element, then terminates the event chain so no further elements can match.
 */
export type CollectThenTerminate = {
    action: typeof MatcherAction['COLLECT_THEN_TERMINATE'];
    selector: CSSSelector;
    collectors: CollectorDefinition[];
}
/**
 * {@link MatcherDefinition Matcher} which terminates the event chain so no further DOM elements can match.
 */
export type Terminate = {
    action: typeof MatcherAction['TERMINATE'];
    selector: CSSSelector;
}
/**
 * Defines a set of DOM element definitions which are compared against each element in the event chain, how to extract data from the element(s) if any match, and what key(s) to store that data under.
 */
export type MatcherDefinition = Collect | CollectThenTerminate | Terminate;
/**
 * Event a {@link Rule} will listen for.
 */
export type Trigger = Brand<string, 'Trigger'>;
/**
 * Event a {@link Rule} will dispatch on.
 */
export type Channel = Brand<string, 'Channel'>;
/**
 * Ruleset-unique ID for a given {@link Rule}.
 */
export type UniqueID = Brand<string, 'UniqueID'>;
/**
 * Defines an action to be taken by Pop: What to listen for, and how to harvest
 * data when an event is captured.
 */
export type Rule = {
    /**
     * Unique identifier for this rule. Must be unique within the ruleset.
     */
    id: UniqueID;
    /**
     * Event name (type) that this rule will listen for.
     *
     * While it can listen to any event, generally the logic run by a rule
     * requires that `event.target` be an instance of `HTMLElement`.
     */
    trigger: Trigger;
    /**
     * Event name (type) this rule will dispatch.
     */
    channel: Channel;
    /**
     * Ordered set of {@link MatcherDefinition Matchers}.
     */
    matchers: MatcherDefinition[];
}
/**
 * Map of {@link Rule Rules} indexed by their {@link UniqueID ids}.
 */
export type RuleMap = Map<UniqueID, Rule>;
/**
 * Map indexed by {@link Trigger Triggers} (event names), containing arrays
 * of {@link UniqueID UniqueIDs} that correspond to {@link Rule rules} in the
 * {@link Ruleset} that listen for that event.
 */
export type EventToIDMap = Map<Trigger, Set<UniqueID>>;
/**
 * Called when a {@link Rule} is added or removed from the {@link Ruleset}.
 */
export type RuleActionCallback = (rule: Rule, rules: RuleMap, events: EventToIDMap) => void;
/**
 * Object that maintains a collection of {@link Rule Rules} and provides methods to interact with that list.
 */
export type Ruleset = {
    /**
     * Add one or more {@link Rule rules} to the set.
     *
     * Rules with `id`s that already exist in the set will be ignored: If you
     * need to replace an existing rule, first {@link remove} it.
     */
    push: (...toAdd: Rule[]) => void;

    /**
     * Remove one or more {@link Rule rules} from the set.
     *
     * {@link Rule} object arguments don't need to exist in the set to be
     * removed: This will only extract their `id`s and use those to look up
     * rules in the set.
     */
    remove: (...toRemove: Array<Rule | UniqueID>) => void;

    /**
     * Retrieve a {@link Rule} from the set.
     */
    get: (id: Rule | UniqueID) => Rule | undefined;

    /**
     * Returns an array of all {@link Rule rules} in the set.
     */
    all: () => Rule[];

    /**
     * Remove all {@link Rule rules} from the set.
     *
     * Note that this will call `onDelete` for each rule removed.
     */
    clear: () => void;

    /**
     * Return an array of all {@link Rule rules} that match the given {@link Trigger}.
     *
     * Returns an empty array if no such rules exist, or if there are no known
     * events with that name.
     */
    getForEvent: (event: Trigger) => Rule[];
}
/**
 * `EventTarget` that can receive events that bubble up the DOM.
 */
export type Hub = Window | Document | DocumentFragment | HTMLElement;
/**
 * The primary entry point for Pop when interacting at runtime.
 */
export type Pop = {
    rules: Ruleset,
    rule: {create: typeof createRule },
    matcher: {
        actions: typeof MatcherAction;
        create: typeof createMatcherDefinition;
    },
    collector: {create: typeof createCollectorDefinition}
}
/**
 * Used internally to map strings provided to {@link objectHasProps} to TypeScript types.
 */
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