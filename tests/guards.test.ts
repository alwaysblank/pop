import {isCollectorDefinition, isCssSelector, isMatcherDefinition, isRule, isRuleset, isStringSource, isXPathSource} from "../src/guards";
import {CollectorDefinition} from "../src/types";
import {key, sourceString, sourceXpath} from "./test-helpers";
import {MatcherAction} from "../src/matcher";
import createRuleset from "../src/ruleset";

const {COLLECT, COLLECT_THEN_TERMINATE, TERMINATE} = MatcherAction;

describe('isCSSSelector', () => {
    it.each([
        ['', false],
        [' ', false],
        ['.', false],
        ['#', false],
        ['#0', false],
        ['#f', true],
        ['#f0', true],
        ['*', true],
        ['article', true],
        ['.file', true],
        ['#file', true],
        ['[data-state]', true],
        ["[data-state='open']", true],
        [".file > select[value='three']", true],
        ['main > article + aside ~ section', true],
        ['h1, h2, h3', true],
        ['li:first-child', true],
        ['input:not([disabled])', true],
        ['file', true],
        ['> div', false],
        ['div >', false],
        ['div +', false],
        ['div,', false],
        ['div#', false],
        ['[', false],
        ['[data-state', false],
        ['[data-state=]', false],
        ['.file..selected', false],
        [':unknown-pseudo', false],
    ])('%s is valid: %s', (selector, isValid) => {
        expect.assertions(1);
        expect(isCssSelector(selector)).toBe(isValid);
    });

    it.each([null, undefined, 0, false, {}, []])('rejects non-string input %p', (selector) => {
        expect.assertions(1);
        expect(isCssSelector(selector)).toBe(false);
    });

    it.each([
        ['.cached-valid', true],
        ['.cached-invalid[', false],
    ])('returns the same result for repeated input %s', (selector, isValid) => {
        expect.assertions(2);
        expect(isCssSelector(selector)).toBe(isValid);
        expect(isCssSelector(selector)).toBe(isValid);
    });
});

describe('source validation', () => {
    it.each(['"text"', '""'])('recognizes a quoted string source: %s', (source) => {
        expect.assertions(1);
        expect(isStringSource(source)).toBe(true);
    });

    it.each(['text', "'text'", '"unfinished'])('rejects a non-literal string source: %s', (source) => {
        expect.assertions(1);
        expect(isStringSource(source)).toBe(false);
    });

    it('recognizes a valid XPath source', () => {
        expect.assertions(1);
        expect(isXPathSource('.//span')).toBe(true);
    });

    it('rejects an invalid XPath source', () => {
        expect.assertions(1);
        expect(isXPathSource('//*[')).toBe(false);
    });

    it('recognizes a valid extractor definition', () => {
        expect.assertions(1);
        const definition: CollectorDefinition = {
            sources: [sourceString('"constant"'), sourceXpath('.//span')],
            key: key('value'),
        };

        expect(isCollectorDefinition(definition)).toBe(true);
    });

    it.each([
        {},
        {sources: ['"constant"']},
        {sources: ['not a source'], key: 'value'},
        {sources: ['"constant"'], key: 1},
        {sources: ['//*['], key: 'value'},
    ])('rejects an invalid extractor definition: %p', (definition) => {
        expect.assertions(1);
        expect(isCollectorDefinition(definition)).toBe(false);
    });
});

describe('matcher validation', () => {
    it.each([
        [{selector: 'button', action: COLLECT, collectors: [{sources: ['"value"'], key: 'value'}]}, true],
        [{selector: 'button', action: COLLECT_THEN_TERMINATE, collectors: []}, true],
        [{selector: 'button', action: TERMINATE}, true],
        [{}, false],
        [{selector: 1, action: TERMINATE}, false],
        [{selector: 'div >', action: TERMINATE}, false],
        [{selector: 'button', action: 1}, false],
        [{selector: 'button', action: COLLECT}, false],
        [{selector: 'button', action: COLLECT, collectors: 'not an array'}, false],
        [{selector: 'button', action: COLLECT, collectors: [{}]}, false],
        [{selector: 'button', action: 999}, false],
    ])('validates matcher definition %p', (definition, expected) => {
        expect.assertions(1);
        expect(isMatcherDefinition(definition)).toBe(expected);
    });
});

describe('ruleset and rule validation', () => {
    it('recognizes a valid ruleset', () => {
        expect.assertions(1);
        expect(isRuleset(createRuleset())).toBe(true);
    });

    it.each([null, {}, {push: () => undefined}])('rejects an invalid ruleset: %p', (ruleset) => {
        expect.assertions(1);
        expect(isRuleset(ruleset)).toBe(false);
    });

    it('recognizes a rule with no matchers', () => {
        expect.assertions(1);
        expect(isRule({id: 'one', trigger: 'click', channel: 'test/channel', matchers: []})).toBe(true);
    });

    it.each([null, {}, {id: 'one', trigger: 'click', channel: 'test/channel', matchers: [{}]}])(
        'rejects an invalid rule: %p',
        (rule) => {
            expect.assertions(1);
            expect(isRule(rule)).toBe(false);
        },
    );
});
