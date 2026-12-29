/**
 * Shared motion helpers — one timing scale for the whole app.
 *
 * Everything here is transform/opacity only and no-ops when the OS asks for
 * reduced motion. Durations mirror the CSS tokens in src/app.css.
 */

export const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

export const DUR = {
	fast: 160,
	base: 300,
	slow: 460
} as const;

export function prefersReducedMotion(): boolean {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isPhoneViewport(): boolean {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
	return window.matchMedia('(max-width: 767px)').matches;
}

export interface FlyRect {
	left: number;
	top: number;
	width: number;
	height: number;
}

/**
 * FLIP for a row that just moved (Today → Done today): animate `el` from the
 * box it used to occupy to where it is now. Transform only, no-op under
 * reduced motion — see docs/design/today-view.md §6.
 */
export function flyFromRect(
	el: Element | null | undefined,
	from: FlyRect | null | undefined
): void {
	if (!el || !from || prefersReducedMotion()) return;
	// Animate after layout so the destination has its real box.
	requestAnimationFrame(() => {
		const to = el.getBoundingClientRect();
		if (!to.width || !to.height || !from.width || !from.height) return;
		const dx = from.left - to.left;
		const dy = from.top - to.top;
		const sx = from.width / to.width;
		const sy = from.height / to.height;
		if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01)
			return;
		el.animate(
			[
				{
					transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
					transformOrigin: 'top left'
				},
				{ transform: 'translate(0, 0) scale(1, 1)', transformOrigin: 'top left' }
			],
			{ duration: DUR.slow, easing: EASE_OUT }
		);
	});
}

export interface AnimateInOptions {
	/** vertical offset in px (positive = rises into place) */
	y?: number;
	/** horizontal offset in px (positive = enters from the right) */
	x?: number;
	duration?: number;
	delay?: number;
}

/**
 * Play a one-shot enter animation on an element with the Web Animations API.
 * No-ops under prefers-reduced-motion so the element is simply there.
 */
export function animateIn(el: Element | null | undefined, opts: AnimateInOptions = {}): void {
	if (!el || prefersReducedMotion()) return;
	const { y = 0, x = 0, duration = DUR.base, delay = 0 } = opts;

	const from: Keyframe = { opacity: 0 };
	const to: Keyframe = { opacity: 1 };

	if (x !== 0 || y !== 0) {
		const parts: string[] = [];
		if (x !== 0) parts.push(`translateX(${x}px)`);
		if (y !== 0) parts.push(`translateY(${y}px)`);
		from.transform = parts.join(' ');
		to.transform = 'none';
	}

	el.animate([from, to], {
		duration,
		delay,
		easing: EASE_OUT,
		fill: 'backwards'
	});
}

/**
 * Best-effort haptic tick. Tauri's plugin is used directly where available
 * (iOS); this is the web/Android fallback and is a no-op where unsupported.
 */
export function vibrate(pattern: number | number[] = 12): void {
	try {
		if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
			navigator.vibrate(pattern);
		}
	} catch {
		/* no-op */
	}
}

/**
 * Zero out a Svelte transition's duration/delay when the user asked for
 * reduced motion (Svelte transitions are JS-driven, so the CSS media query
 * in app.css cannot neutralise them).
 */
export function motion<T extends { duration?: number; delay?: number }>(params: T): T {
	if (!prefersReducedMotion()) return params;
	return { ...params, duration: 0, delay: 0 };
}
