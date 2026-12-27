import { impactFeedback } from '@tauri-apps/plugin-haptics';

interface PointerDragOptions {
	onDragStart?: (clientX: number, clientY: number) => void;
	onDragMove?: (clientX: number, clientY: number, deltaX: number, deltaY: number) => void;
	onDragEnd?: (clientX: number, clientY: number) => void;
	threshold?: number; // Minimum distance to start drag (default 10)
	delay?: number; // Touch-only: delay in ms before starting drag (default 300)
}

export class PointerDragHandler {
	private element: HTMLElement;
	private options: PointerDragOptions;
	private isDragging = false;
	private startX = 0;
	private startY = 0;
	private threshold: number;
	private delay: number;

	// Touch-specific state
	private dragStartTimeout: number | null = null;

	// Mouse/pen-specific state
	private isPointerTracking = false;

	// Store bound references so we can remove them in destroy()
	private boundTouchStart: (e: TouchEvent) => void;
	private boundTouchMove: (e: TouchEvent) => void;
	private boundTouchEnd: (e: TouchEvent) => void;
	private boundPointerDown: (e: PointerEvent) => void;
	private boundPointerMove: (e: PointerEvent) => void;
	private boundPointerUp: (e: PointerEvent) => void;

	constructor(element: HTMLElement, options: PointerDragOptions = {}) {
		this.element = element;
		this.options = options;
		this.threshold = options.threshold ?? 10;
		this.delay = options.delay ?? 300;

		// Create bound references once
		this.boundTouchStart = this.handleTouchStart.bind(this);
		this.boundTouchMove = this.handleTouchMove.bind(this);
		this.boundTouchEnd = this.handleTouchEnd.bind(this);
		this.boundPointerDown = this.handlePointerDown.bind(this);
		this.boundPointerMove = this.handlePointerMove.bind(this);
		this.boundPointerUp = this.handlePointerUp.bind(this);

		this.bindEvents();
	}

	private bindEvents() {
		// Touch events for touch input (delay-based, scroll-safe)
		this.element.addEventListener('touchstart', this.boundTouchStart, { passive: true });
		this.element.addEventListener('touchmove', this.boundTouchMove, { passive: false });
		this.element.addEventListener('touchend', this.boundTouchEnd, { passive: true });
		this.element.addEventListener('touchcancel', this.boundTouchEnd, { passive: true });

		// Pointer events for mouse/pen input (immediate threshold-based)
		this.element.addEventListener('pointerdown', this.boundPointerDown);
	}

	// ── Touch handlers (existing logic, preserved for scroll differentiation) ──

	private async handleTouchStart(event: TouchEvent) {
		if (event.touches.length !== 1) return;

		const touch = event.touches[0];
		this.startX = touch.clientX;
		this.startY = touch.clientY;
		this.isDragging = false;

		if (this.dragStartTimeout) {
			clearTimeout(this.dragStartTimeout);
			this.dragStartTimeout = null;
		}

		this.dragStartTimeout = window.setTimeout(async () => {
			this.isDragging = true;
			if ('__TAURI_INTERNALS__' in window || '__TAURI__' in window) {
				await impactFeedback('medium');
			}
			this.options.onDragStart?.(this.startX, this.startY);
		}, this.delay);
	}

	private handleTouchMove(event: TouchEvent) {
		if (event.touches.length !== 1) return;

		const touch = event.touches[0];
		const deltaX = touch.clientX - this.startX;
		const deltaY = touch.clientY - this.startY;
		const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

		// If user moves before delay fires, cancel drag and allow scroll
		if (!this.isDragging && this.dragStartTimeout) {
			if (distance > this.threshold) {
				clearTimeout(this.dragStartTimeout);
				this.dragStartTimeout = null;
				return;
			}
			return;
		}

		if (this.isDragging) {
			event.preventDefault();
			this.options.onDragMove?.(touch.clientX, touch.clientY, deltaX, deltaY);
		}
	}

	private handleTouchEnd(event: TouchEvent) {
		if (this.dragStartTimeout) {
			clearTimeout(this.dragStartTimeout);
			this.dragStartTimeout = null;
		}

		if (this.isDragging) {
			this.suppressNextClick();
			const touch = event.changedTouches[0];
			const clientX = touch?.clientX ?? 0;
			const clientY = touch?.clientY ?? 0;
			setTimeout(() => {
				this.options.onDragEnd?.(clientX, clientY);
			}, 0);
		}

		this.isDragging = false;
		this.startX = 0;
		this.startY = 0;
	}

	// ── Pointer handlers (mouse/pen — immediate threshold, no delay) ──

	private handlePointerDown(event: PointerEvent) {
		// Only handle mouse/pen, not touch (touch is handled by touch events above)
		if (event.pointerType === 'touch') return;
		if (event.button !== 0) return; // Only primary button

		this.startX = event.clientX;
		this.startY = event.clientY;
		this.isPointerTracking = true;
		this.isDragging = false;

		document.addEventListener('pointermove', this.boundPointerMove);
		document.addEventListener('pointerup', this.boundPointerUp);
	}

	private handlePointerMove(event: PointerEvent) {
		if (!this.isPointerTracking) return;

		const deltaX = event.clientX - this.startX;
		const deltaY = event.clientY - this.startY;
		const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

		if (!this.isDragging) {
			if (distance > this.threshold) {
				this.isDragging = true;
				this.options.onDragStart?.(this.startX, this.startY);
			}
			return;
		}

		this.options.onDragMove?.(event.clientX, event.clientY, deltaX, deltaY);
	}

	private handlePointerUp(event: PointerEvent) {
		document.removeEventListener('pointermove', this.boundPointerMove);
		document.removeEventListener('pointerup', this.boundPointerUp);

		if (this.isDragging) {
			this.suppressNextClick();
			this.options.onDragEnd?.(event.clientX, event.clientY);
		}

		this.isPointerTracking = false;
		this.isDragging = false;
		this.startX = 0;
		this.startY = 0;
	}

	// ── Click suppression after drag ──

	private suppressNextClick() {
		const handler = (e: Event) => {
			e.stopPropagation();
			e.preventDefault();
			this.element.removeEventListener('click', handler, true);
		};
		this.element.addEventListener('click', handler, true);
		// Safety: remove after a short window in case click never fires
		setTimeout(() => this.element.removeEventListener('click', handler, true), 300);
	}

	// ── Cleanup ──

	public destroy() {
		if (this.dragStartTimeout) {
			clearTimeout(this.dragStartTimeout);
			this.dragStartTimeout = null;
		}

		// Remove document-level listeners if pointer tracking is active
		document.removeEventListener('pointermove', this.boundPointerMove);
		document.removeEventListener('pointerup', this.boundPointerUp);

		// Remove element-level listeners using stored references
		this.element.removeEventListener('touchstart', this.boundTouchStart);
		this.element.removeEventListener('touchmove', this.boundTouchMove);
		this.element.removeEventListener('touchend', this.boundTouchEnd);
		this.element.removeEventListener('touchcancel', this.boundTouchEnd);
		this.element.removeEventListener('pointerdown', this.boundPointerDown);
	}
}

// Keep TouchDragHandler as alias for backwards compatibility during migration
export { PointerDragHandler as TouchDragHandler };

// Utility function to get element at a point
export function getElementAtPoint(clientX: number, clientY: number): Element | null {
	return document.elementFromPoint(clientX, clientY);
}

// Utility function to find drop target element
export function findDropTarget(element: Element | null, selector: string): Element | null {
	while (element && element !== document.body) {
		if (element.matches(selector)) {
			return element;
		}
		element = element.parentElement;
	}
	return null;
}
