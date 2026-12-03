describe( 'setup', () => {
	it('should do thing', () => {
		const items = new Map([
			// id, dependencies
			['1', []],
			['2', ['3']],
			['3', []],
		]);
		const ordered: string[] = [];
		items.forEach((deps, id) => {
			if (ordered.includes(id)) {
				// Already in
				return;
			}
			deps.forEach(dep => {
				if ( ordered.includes(dep)) {
					// Already enqueued in the right order.
					return;
				}
				ordered.push(dep);
			});
			ordered.push(id);
		});
		expect(ordered).toStrictEqual(['1', '3', '2'])
	})
} );