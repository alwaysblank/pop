import createPop, {isPop, type Pop} from './pop';
import {Rule} from './ruleset';

declare global {
	interface Window {
		pop: Pop|{rules: Rule[]}
	}
}

window.pop = isPop(window.pop) ? window.pop : createPop(window, window.pop?.rules || []);