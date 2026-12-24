/**
 * Press-and-hold detection shared by the habit surfaces: hold for `ms`
 * (touch or left mouse) or right-click to fire `onLongPress`, and a trailing
 * click after a hold is consumed by `consume()` so it doesn't also toggle.
 */
export function createLongPress(onLongPress: () => void, ms = 500) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	let fired = false;

	return {
		start(event: PointerEvent) {
			// Primary button / touch only (right-click is handled by contextmenu)
			if (event.button > 0) return;
			fired = false;
			clearTimeout(timer);
			timer = setTimeout(() => {
				fired = true;
				onLongPress();
			}, ms);
		},
		cancel() {
			clearTimeout(timer);
			timer = undefined;
		},
		contextmenu(event: MouseEvent) {
			event.preventDefault();
			if (fired) return;
			onLongPress();
		},
		/** True once, when the last press was a hold — swallow the click. */
		consume(): boolean {
			if (!fired) return false;
			fired = false;
			return true;
		}
	};
}
