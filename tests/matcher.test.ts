import {CollectorDefinition} from "../src/types";
import {key, selector, sourceString, sourceXpath} from "./test-helpers";
import {createMatcherDefinition, MatcherAction} from "../src/matcher";

const {COLLECT, COLLECT_THEN_TERMINATE, TERMINATE} = MatcherAction;

describe('makeMatcher', () => {
    it('creates each matcher variant and rejects invalid collectors', () => {
        const collectors: CollectorDefinition[] = [{sources: [sourceString('"value"')], key: key('value')}];
        expect(createMatcherDefinition(COLLECT, selector('button'), collectors)).toEqual({action: COLLECT, selector: 'button', collectors});
        expect(createMatcherDefinition(COLLECT_THEN_TERMINATE, selector('button'), collectors)).toEqual({action: COLLECT_THEN_TERMINATE, selector: 'button', collectors});
        expect(createMatcherDefinition(TERMINATE, selector('button'))).toEqual({action: TERMINATE, selector: 'button'});
        expect(() => createMatcherDefinition(COLLECT, selector('button'), [{sources: [sourceXpath('//*[')], key: key('value')}])).toThrow('Invalid matcher definition');
    });
});
