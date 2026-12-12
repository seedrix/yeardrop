import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// Pure single-page app: every route is served from the fallback page (see src/routes/+layout.ts).
		adapter: adapter({ fallback: 'index.html' })
	}
};

export default config;
