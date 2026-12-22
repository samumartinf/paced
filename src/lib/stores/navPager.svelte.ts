/**
 * Shared state for the tab pager — the three-pane swipe canvas that lives in
 * routes/app/(tabs)/+layout.svelte.
 *
 * The dock is rendered by the shell above the pager, so it reads `progress`
 * from here to move its pill with the finger (0 = Home, 1 = Tasks, 2 = Habits)
 * and calls `goTo()` when a tab is tapped. While no pager is mounted (settings,
 * install, archived…) progress is null and the dock falls back to the route.
 */

let progress = $state<number | null>(null);
let dragging = $state(false);
let scrollTo: ((index: number) => void) | null = null;

export function getNavProgress(): number | null {
	return progress;
}

export function getNavDragging(): boolean {
	return dragging;
}

export const navPager = {
	register(scrollToIndex: (index: number) => void) {
		scrollTo = scrollToIndex;
	},

	unregister() {
		scrollTo = null;
		progress = null;
		dragging = false;
	},

	setProgress(value: number) {
		progress = value;
	},

	setDragging(value: boolean) {
		dragging = value;
	},

	goTo(index: number) {
		scrollTo?.(index);
	}
};
