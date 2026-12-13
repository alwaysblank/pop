
export function createBuildSettings(options) {
	return {
		entryPoints: ['src/main.ts'],
		outfile: 'dist/bundle.js',
		bundle: true,
		target: 'es2022',
		...options
	};
}