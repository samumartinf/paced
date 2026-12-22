<script lang="ts">
	import { Archive, Plus, Settings } from '@lucide/svelte';
	import TabBar from './TabBar.svelte';
	import { page } from '$app/state';
	import { isAndroid } from '$lib/stores/tauri.svelte';
	import {
		dockActions,
		getDockPlus,
		getDockArchiveVisible,
		getDockArchiveBusy
	} from '$lib/stores/dock.svelte';
	import { prefersReducedMotion } from '$lib/utils/motion';
	import * as m from '$lib/paraglide/messages';

	const TAB_IDS = ['dashboard', 'todos', 'habits'];
	const ORB = 'dock-orb glass-chrome inline-flex items-center justify-center';

	let segment = $derived(page.url.pathname.split('/')[2] ?? 'dashboard');
	let activeIndex = $derived(TAB_IDS.indexOf(segment));
	let settingsActive = $derived(segment === 'settings');
	let plus = $derived(getDockPlus());
	let archiveVisible = $derived(getDockArchiveVisible());
	let archiveBusy = $derived(getDockArchiveBusy());

	// Android (Tauri) needs the extra lift the FAB already used — the WebView
	// does not report the system bar through env(safe-area-inset-bottom).
	const bottomOffset = `calc(${isAndroid() ? '4rem' : '1.5rem'} + env(safe-area-inset-bottom))`;

	/*
	 * The plus orb divides off the dock like a cell budding off the capsule:
	 * it squeezes out of the capsule's right end, thins into a neck as it
	 * stretches away, then snaps free and springs into its slot. On the way
	 * out it is drawn back into the capsule and the membrane closes over it.
	 *
	 * The slot is always present (48px, invisible when empty) so none of the
	 * other dock items move while the orb divides — no layout, transform only.
	 */
	let plusEl = $state<HTMLButtonElement | null>(null);
	let running: Animation[] = [];
	let wasShown = false;
	let firstRun = true;

	function stopAnimations() {
		for (const a of running) a.cancel();
		running = [];
	}

	function capsuleOf(el: HTMLElement) {
		return el.parentElement?.querySelector<HTMLElement>('.tabbar-capsule') ?? null;
	}

	function mitosisIn(el: HTMLElement) {
		if (prefersReducedMotion()) return;
		const icon = el.querySelector('svg');
		if (icon) {
			running.push(
				icon.animate(
					[
						{ transform: 'rotate(-100deg) scale(0.4)', opacity: 0 },
						{ transform: 'rotate(0deg) scale(1)', opacity: 1 }
					],
					{
						duration: 520,
						delay: 150,
						easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
						fill: 'backwards'
					}
				)
			);
		}
		running.push(
			el.animate(
				[
					// a bud forming inside the capsule's right end
					{
						offset: 0,
						transform: 'translateX(-40px) scale(0.5, 0.52)',
						opacity: 0,
						easing: 'cubic-bezier(0.25, 0.6, 0.35, 1)'
					},
					{
						offset: 0.16,
						transform: 'translateX(-35px) scale(0.84, 0.72)',
						opacity: 1,
						easing: 'cubic-bezier(0.4, 0, 0.6, 1)'
					},
					// pushing through the edge, neck stretched thin
					{
						offset: 0.46,
						transform: 'translateX(-11px) scale(1.22, 0.8)',
						opacity: 1,
						easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)'
					},
					// snapped free, overshoots into the slot
					{ offset: 0.7, transform: 'translateX(4.5px) scale(0.9, 1.1)' },
					{ offset: 0.86, transform: 'translateX(-1.5px) scale(1.04, 0.96)' },
					{ offset: 1, transform: 'translateX(0) scale(1, 1)', opacity: 1 }
				],
				{ duration: 640, fill: 'both' }
			)
		);
		const capsule = capsuleOf(el);
		if (capsule) {
			running.push(
				capsule.animate(
					[
						{ transform: 'scaleX(1)' },
						{ offset: 0.22, transform: 'scaleX(1.018)' },
						{ offset: 0.55, transform: 'scaleX(0.992)' },
						{ offset: 0.78, transform: 'scaleX(1.004)' },
						{ transform: 'scaleX(1)' }
					],
					{ duration: 640, easing: 'ease-in-out' }
				)
			);
		}
	}

	function mitosisOut(el: HTMLElement): Animation | null {
		if (prefersReducedMotion()) return null;
		const icon = el.querySelector('svg');
		if (icon) {
			running.push(
				icon.animate(
					[
						{ transform: 'rotate(0deg) scale(1)', opacity: 1 },
						{ transform: 'rotate(-100deg) scale(0.4)', opacity: 0 }
					],
					{ duration: 240, easing: 'cubic-bezier(0.4, 0, 0.9, 1)', fill: 'both' }
				)
			);
		}
		const anim = el.animate(
			[
				{
					offset: 0,
					transform: 'translateX(0) scale(1, 1)',
					opacity: 1,
					easing: 'cubic-bezier(0.45, 0, 0.7, 1)'
				},
				// pulled back into a neck...
				{
					offset: 0.45,
					transform: 'translateX(-17px) scale(1.14, 0.86)',
					opacity: 1,
					easing: 'cubic-bezier(0.5, 0, 0.8, 1)'
				},
				// ...and absorbed
				{ offset: 1, transform: 'translateX(-40px) scale(0.55, 0.6)', opacity: 0 }
			],
			{ duration: 320, fill: 'both' }
		);
		running.push(anim);
		const capsule = capsuleOf(el);
		if (capsule) {
			running.push(
				capsule.animate(
					[
						{ transform: 'scaleX(1)' },
						{ offset: 0.45, transform: 'scaleX(1.012)' },
						{ transform: 'scaleX(1)' }
					],
					{ duration: 340, easing: 'ease-in-out' }
				)
			);
		}
		return anim;
	}

	$effect(() => {
		const on = plus !== null;
		const el = plusEl;
		if (!el) return;
		if (firstRun) {
			firstRun = false;
			wasShown = on;
			if (!on) el.classList.add('is-absent');
			return;
		}
		if (on === wasShown) return;
		wasShown = on;
		stopAnimations();
		if (on) {
			el.classList.remove('is-absent');
			mitosisIn(el);
		} else {
			const anim = mitosisOut(el);
			if (anim) {
				anim.finished.then(
					() => {
						if (!wasShown) {
							el.classList.add('is-absent');
							stopAnimations();
						}
					},
					() => {}
				);
			} else {
				el.classList.add('is-absent');
			}
		}
	});
</script>

<div
	class="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3"
	style="bottom: {bottomOffset};"
>
	<div class="bottom-dock pointer-events-auto">
		<a
			href="/app/settings"
			aria-label={m.settings_title()}
			title={m.settings_title()}
			class="{ORB} {settingsActive ? 'is-active' : ''}"
			aria-current={settingsActive ? 'page' : undefined}
		>
			<Settings class="h-5 w-5" />
		</a>

		<TabBar active={activeIndex} />

		{#if archiveVisible}
			<button
				type="button"
				onclick={() => dockActions.archiveDone()}
				disabled={archiveBusy}
				aria-label={m.kanban_archive()}
				title={m.kanban_archive()}
				class="{ORB} {archiveBusy ? 'opacity-60' : ''} lg:hidden"
			>
				<Archive class="h-5 w-5" />
			</button>
		{/if}

		<!-- Always mounted: the slot never changes width, only its inhabitant does. -->
		<button
			bind:this={plusEl}
			type="button"
			onclick={() => plus?.action()}
			aria-label={plus?.label}
			title={plus?.label}
			inert={!plus}
			aria-hidden={!plus}
			class="{ORB} dock-plus {plus?.hideOnWide ? 'lg:hidden' : ''}"
		>
			<Plus class="h-[22px] w-[22px]" />
		</button>

		{#if plus?.hideOnWide}
			<!-- keeps the capsule centred where the page header owns the action -->
			<span class="dock-orb hidden lg:block" aria-hidden="true"></span>
		{/if}
	</div>
</div>
