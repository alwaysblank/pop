import makeQueue from '../src/queue';

describe('makeQueue', () => {
	it('returns the original queue', () => {
		expect.assertions(2);
		const initialQueue = [1];

		const newQueue = makeQueue(initialQueue, jest.fn());
		expect(newQueue).toBe(initialQueue);
		expect(newQueue.length).toBe(0);
	});

	it('skips falsy queue items', () => {
		expect.assertions(2);
		const process = jest.fn();
		const queue = makeQueue([0], process);

		expect(process).not.toHaveBeenCalled();
		expect(queue).toHaveLength(0);
	});

	it('processes items when they are pushed', () => {
		expect.assertions(2);
		const process = jest.fn();
		const queue = makeQueue<number>([], process);

		queue.push(1);

		expect(process).toHaveBeenCalledWith(1);
		expect(queue).toHaveLength(0);
	});

	it('processes pushed items in order', () => {
		expect.assertions(1);
		const processed: number[] = [];
		const queue = makeQueue<number>([], item => processed.push(item));

		queue.push(1, 2, 3);

		expect(processed).toEqual([1, 2, 3]);
	});

	it('processes preloaded items before newly pushed items', () => {
		expect.assertions(3);
		const processed: number[] = [];
		const queue = makeQueue([1, 2], item => processed.push(item));

		expect(processed).toEqual([1, 2]);

		queue.push(3);

		expect(processed).toEqual([1, 2, 3]);
		expect(queue).toHaveLength(0);
	});

	it('returns the updated queue length from push', () => {
		expect.assertions(1);
		const queue = makeQueue<number>([], jest.fn());

		expect(queue.push(1, 2)).toBe(2);
	});

	it('processes items added during a drain after the current item', () => {
		expect.assertions(2);
		const processed: number[] = [];
		let queue: number[];
		queue = makeQueue<number>([], item => {
			processed.push(item);
			if (item === 1) queue.push(2);
		});

		queue.push(1);

		expect(processed).toEqual([1, 2]);
		expect(queue).toHaveLength(0);
	});

	it('logs a processing error and continues when another item is pushed', () => {
		expect.assertions(5);
		const error = new Error('processing failed');
		const processed: number[] = [];
		const process = jest.fn((item: number) => {
			if (item === 1) throw error;
			processed.push(item);
		});
		const queue = makeQueue([1, 2], process);

		queue.push(3);

		expect(console.error).toHaveBeenCalledTimes(1);
		const loggedQueue = (console.error as jest.Mock).mock.calls[0][2];
		expect(loggedQueue).toBe(queue);
		expect([...queue].length).toBe(0);

		queue.push(4);

		expect(processed).toEqual([2, 3, 4]);
		expect(queue).toHaveLength(0);
	});
});