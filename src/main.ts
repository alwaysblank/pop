import Pop from './pop';
import {Rule} from './rules';

declare global {
	interface Window {
		pop: Pop|{queue: Rule[]}
	}
}

window.pop = new Pop(window, window.pop?.queue || []);