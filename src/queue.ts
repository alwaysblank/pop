import {logger} from './util';

const makeQueue = <T>(queue: T[], process: (item: T) => void): T[] => {
	let draining = false;

	const drain = () => {
		if (draining) return;
		draining = true;
		try {
			while (queue.length > 0) {
				const item = queue.shift();
				if (item) {
					process(item);
				}
			}
		} catch (e) {
			logger('error', 'Error processing queue', e, queue);
		} finally {
			draining = false;
		}
	};

	drain();

	queue.push = (...items: T[]): number => {
		const length = Array.prototype.push.apply(queue, items);
		drain();
		return length;
	}

	return queue;
}

export default makeQueue;