// Stand-in for SvelteKit's `$env/dynamic/public` inside Storybook, where there is
// no SvelteKit server to provide the virtual module (importing the real one throws
// "Cannot read properties of undefined (reading 'env')" in any story that pulls in
// `$lib/pocketbase`).
export const env: Record<string, string> = {
	PUBLIC_POCKETBASE_URL: 'http://127.0.0.1:8090',
	PUBLIC_MCP_URL: '',
	PUBLIC_DEMO_EMAILS: ''
};
