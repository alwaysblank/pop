import PopEvent from '../src/event';

describe('PopEvent', () => {
	it('stores the event name, payload, and namespace', () => {
		expect.assertions(3);
		const payload = {value: 'test'};
		const event = new PopEvent('test/event', payload);

		expect(event.type).toBe('test/event');
		expect(event.detail).toBe(payload);
		expect(event.ns).toBe('pop/event');
	});
});
