import type { StorybookConfig } from '@storybook/sveltekit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));

const config: StorybookConfig = {
	stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|ts|svelte)'],
	addons: [
		'@storybook/addon-essentials',
		'@storybook/addon-svelte-csf',
		'@chromatic-com/storybook',
		'@storybook/experimental-addon-test'
	],
	framework: {
		name: '@storybook/sveltekit',
		options: {}
	},
	viteFinal: async (config) => {
		// Stories that import the app stores reach `$lib/pocketbase`, which reads
		// `$env/dynamic/public`. Storybook has no SvelteKit server, so point that
		// virtual module at a static stub.
		config.resolve = config.resolve ?? {};
		const alias = config.resolve.alias;
		const entries = Array.isArray(alias)
			? alias
			: Object.entries(alias ?? {}).map(([find, replacement]) => ({ find, replacement }));
		entries.unshift({
			find: /^\$env\/dynamic\/public$/,
			replacement: path.resolve(dirname, 'mocks/env-dynamic-public.ts')
		});
		config.resolve.alias = entries;
		return config;
	}
};
export default config;
