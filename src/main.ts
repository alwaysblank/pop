import Pop from './pop';
import {Rule} from './rules';

declare global {
	interface Window {
		pop: Pop|{queue: Rule[]}
	}
}

const POP_EVENT_NAME = 'pop/dispatch';

window.pop = new Pop(window, POP_EVENT_NAME, window?.pop?.queue || []);