import {Channel, CSSSelector, Key, Rule, StringSource, Trigger, UniqueID, XPathSource} from "../src/types";

export const trigger = (trigger: string) => trigger as Trigger;
export const channel = (channel: string) => channel as Channel;
export const selector = (selector: string) => selector as CSSSelector;
export const sourceString = (string: string) => string as StringSource;
export const sourceXpath = (source: string) => source as XPathSource;
export const key = (key: string) => key as Key;
export const uniqueId = (uniqueId: string) => uniqueId as UniqueID;
export const getPop = () => (window as Window & {
    pop?: {
        rules: { all(): Rule[] };
    };
}).pop;