import createPop, {isPop} from './pop';

window.pop = isPop(window.pop) ? window.pop : Object.freeze(createPop(window, window.pop?.rules || []));