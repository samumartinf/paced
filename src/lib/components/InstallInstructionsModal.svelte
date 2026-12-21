<script lang="ts">
	import { onMount } from 'svelte';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { Smartphone, Monitor, Tablet, Download } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { getPlatform } from '$lib/utils/pwa-install.js';
	import * as m from '$lib/paraglide/messages';

	let { open = false, onClose }: { open?: boolean; onClose: () => void } = $props();

	let platform = $state('unknown');
	let isMobile = $state(false);

	onMount(() => {
		platform = getPlatform();
		const mq = window.matchMedia('(max-width: 639px)');
		isMobile = mq.matches;
		const handler = (e: MediaQueryListEvent) => (isMobile = e.matches);
		mq.addEventListener('change', handler);
		return () => mq.removeEventListener('change', handler);
	});

	const PlatformIcon = $derived.by(() => {
		switch (platform) {
			case 'android':
				return Smartphone;
			case 'ios':
				return Tablet;
			case 'macos':
			case 'windows':
				return Monitor;
			default:
				return Download;
		}
	});

	const instructions = $derived.by(() => {
		switch (platform) {
			case 'ios':
				return [
					{ title: m.install_step_ios_1_title(), desc: m.install_step_ios_1_desc() },
					{ title: m.install_step_ios_2_title(), desc: m.install_step_ios_2_desc() },
					{ title: m.install_step_ios_3_title(), desc: m.install_step_ios_3_desc() },
					{ title: m.install_step_ios_4_title(), desc: m.install_step_ios_4_desc() }
				];
			case 'macos':
				return [
					{ title: m.install_step_macos_1_title(), desc: m.install_step_macos_1_desc() },
					{ title: m.install_step_macos_2_title(), desc: m.install_step_macos_2_desc() },
					{ title: m.install_step_macos_3_title(), desc: m.install_step_macos_3_desc() },
					{ title: m.install_step_macos_4_title(), desc: m.install_step_macos_4_desc() }
				];
			default:
				return [{ title: m.install_step_default_1_title(), desc: m.install_step_default_1_desc() }];
		}
	});

	const storeLinks = [
		{
			name: 'App Store',
			url: 'https://apps.apple.com/gb/app/paced/id6751472381',
			badge: '/images/apple-store/DownloadAppStore.svg'
		},
		{
			name: 'Google Play',
			url: 'https://play.google.com/store/apps/details?id=app.paced.samuelmf&hl=en_GB',
			badge: '/images/play-store/DownloadPlay.svg'
		}
	];

	function openGuide() {
		onClose();
		goto('/app/install');
	}

	// ----- swipe down to dismiss (bottom sheet only) -----
	let sheetEl = $state<HTMLElement | null>(null);
	let dragging = $state(false);
	let dragY = $state(0);
	let startY = 0;
	let startTime = 0;

	$effect(() => {
		if (!sheetEl) return;
		sheetEl.style.transform = dragY ? `translateY(${dragY}px)` : '';
		sheetEl.style.transition = dragging ? 'none' : '';
	});

	function onDragStart(e: PointerEvent) {
		if (!isMobile) return;
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		dragging = true;
		startY = e.clientY;
		startTime = Date.now();
		dragY = 0;
		(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
	}

	function onDragMove(e: PointerEvent) {
		if (!dragging) return;
		const dy = e.clientY - startY;
		dragY = dy > 0 ? dy : 0;
	}

	function onDragEnd(e: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		const dy = dragY;
		const dt = Math.max(1, Date.now() - startTime);
		const velocity = dy / dt;
		dragY = 0;
		if (dy > 110 || (dy > 30 && velocity > 0.5)) {
			onClose();
		}
		(e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
	}
</script>

{#snippet body()}
	<div class="space-y-4">
		<div
			class="touch-none select-none {isMobile ? 'cursor-grab active:cursor-grabbing' : ''}"
			role="presentation"
			onpointerdown={onDragStart}
			onpointermove={onDragMove}
			onpointerup={onDragEnd}
			onpointercancel={onDragEnd}
		>
			{#if isMobile}
				<div class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted"></div>
			{/if}
			<div class="flex items-center gap-3 pr-10">
				<div
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
				>
					<PlatformIcon class="h-5 w-5" />
				</div>
				<div class="min-w-0">
					<h2 class="text-base font-semibold tracking-tight">{m.install_title()}</h2>
					<p class="text-sm text-muted-foreground">{m.install_subtitle()}</p>
				</div>
			</div>
		</div>

		<ol class="space-y-3">
			{#each instructions as step, i (i)}
				<li class="flex items-start gap-3">
					<span
						class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground"
					>
						{i + 1}
					</span>
					<div class="min-w-0">
						<p class="text-sm font-medium">{step.title}</p>
						<p class="text-sm text-muted-foreground">{step.desc}</p>
					</div>
				</li>
			{/each}
		</ol>

		<div class="flex items-center gap-3">
			<span class="text-xs text-muted-foreground">{m.install_or_store()}</span>
			{#each storeLinks as store (store.name)}
				<a
					href={store.url}
					target="_blank"
					rel="noopener noreferrer"
					class="transition-opacity hover:opacity-80 active:opacity-70"
				>
					<img src={store.badge} alt={store.name} class="h-9 w-auto" />
				</a>
			{/each}
		</div>

		<div class="flex flex-col items-center gap-1 pt-1">
			<Button class="h-11 w-full" onclick={onClose}>{m.install_done()}</Button>
			<button
				type="button"
				class="h-10 px-3 text-sm font-medium text-primary hover:underline"
				onclick={openGuide}
			>
				{m.install_full_guide()}
			</button>
		</div>
	</div>
{/snippet}

{#if isMobile}
	<Sheet.Root
		{open}
		onOpenChange={(o) => {
			if (!o) onClose();
		}}
	>
		<Sheet.Content
			bind:ref={sheetEl}
			side="bottom"
			class="max-h-[90dvh] rounded-t-2xl border-0 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-xl"
		>
			<div class="-mx-1 overflow-y-auto px-1">
				{@render body()}
			</div>
		</Sheet.Content>
	</Sheet.Root>
{:else}
	<Dialog.Root
		{open}
		onOpenChange={(o) => {
			if (!o) onClose();
		}}
	>
		<Dialog.Content class="max-w-sm">
			{@render body()}
		</Dialog.Content>
	</Dialog.Root>
{/if}
