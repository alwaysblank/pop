import createPop from './pop';
import {isPop} from "./guards";

window.pop = isPop(window.pop) ? window.pop : Object.freeze(createPop(window, window.pop?.rules || []));