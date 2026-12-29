import { systemPrefersMode, userPrefersMode } from 'mode-watcher';

/**
 * Make the DOM match the theme mode again.
 *
 * mode-watcher applies `html.dark` and `html.style.colorScheme` from a derived
 * value, so it only re-applies them when its inputs change. Anything that
 * removes the `dark` class behind its back — historically svelte-ux's
 * `SpringValue`, which built its own theme store reading the legacy `theme`
 * key — or a system colour-scheme change the WebView never delivered while
 * the app was backgrounded leaves a split state: `color-scheme: dark` (white
 * default text) on the light CSS variables (white background). Re-applying
 * both from the same source of truth on resume makes that self-healing.
 */
export function resyncTheme(): void {
	if (typeof document === 'undefined') return;
	const pref = userPrefersMode.current;
	if (pref === 'system') systemPrefersMode.query();
	const dark = (pref === 'system' ? systemPrefersMode.current : pref) === 'dark';
	document.documentElement.classList.toggle('dark', dark);
	document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}
