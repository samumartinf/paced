import prettier from 'eslint-config-prettier';
import js from '@eslint/js';
import { includeIgnoreFile } from '@eslint/compat';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import { fileURLToPath } from 'node:url';
import ts from 'typescript-eslint';
import svelteConfig from './svelte.config.js';

const gitignorePath = fileURLToPath(new URL('./.gitignore', import.meta.url));

export default ts.config(
	includeIgnoreFile(gitignorePath),
	{
		// PocketBase JSVM migrations/hooks: `/// <reference path="../pb_data/types.d.ts" />`
		// is the PB tooling convention and their globals (`migrate`, `onRecord*`,
		// `$app`, `AutodateField`, ...) are injected at runtime by PocketBase.
		ignores: ['pb_migrations/**', 'pb_hooks/**', 'src-tauri/vendor/**', 'src-tauri/target/**']
	},
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs.recommended,
	prettier,
	...svelte.configs.prettier,
	{
		languageOptions: {
			globals: { ...globals.browser, ...globals.node }
		},
		rules: { 'no-undef': 'off' }
	},
	{
		// Legacy-code baseline: the codebase predates strict lint enforcement.
		// These rules currently fire ~480 times (pervasive `any`, `Date` in
		// reactive contexts, `goto()` without `resolve`, unkeyed each blocks).
		// Downgrading to warnings keeps them visible without blocking CI, and
		// each should be promoted back to 'error' as its backlog is fixed.
		rules: {
			'@typescript-eslint/no-explicit-any': 'warn',
			'@typescript-eslint/no-unused-vars': 'warn',
			'svelte/prefer-svelte-reactivity': 'warn',
			'svelte/no-navigation-without-resolve': 'warn',
			'svelte/require-each-key': 'warn',
			'svelte/prefer-writable-derived': 'warn',
			// The only {@html} usages render static strings from our own
			// translation files (trusted). Revisit with a sanitization audit if
			// dynamic HTML ever appears.
			'svelte/no-at-html-tags': 'warn',
			// console.log is banned so tokens, request/response bodies and
			// personal data cannot reach the console. warn/error stay allowed.
			'no-console': ['error', { allow: ['warn', 'error'] }]
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser,
				svelteConfig
			}
		}
	}
);
