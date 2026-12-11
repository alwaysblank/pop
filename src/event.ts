/**
 * Base class for Pop events.
 *
 * @module pop/event
 */

class PopEvent<P> extends CustomEvent<P> {
	readonly ns: 'pop/event' = 'pop/event' as const;

	constructor(name: string, payload: P) {
		super(name, {detail: payload});
	}
}

export default PopEvent;