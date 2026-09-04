import { mdsvex } from 'mdsvex';
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const config = {
	preprocess: [vitePreprocess(), mdsvex()],
	kit: {
		adapter: adapter(),
		alias: {
			$components: './src/components',
			$lib: './src/lib',
			$hooks: './src/hooks',
			$routes: './src/routes',
			$types: './src/types',
			$utils: './src/utils'
		}
	},
	extensions: ['.svelte', '.svx'],
	optimizeDeps: {
		exclude: ['layerchart']
	},
};

export default config;
