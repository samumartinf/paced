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
</script>

{#snippet body()}
	<div class="space-y-5">
		<div class="flex items-start gap-3">
			<div
				class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
			>
				<PlatformIcon class="h-5 w-5" />
			</div>
			<div class="min-w-0 flex-1">
				<h2 class="text-lg font-semibold tracking-tight">{m.install_title()}</h2>
				<p class="mt-0.5 text-sm text-muted-foreground">{m.install_subtitle()}</p>
			</div>
		</div>

		<div class="overflow-hidden rounded-xl border border-border bg-card">
			<p
				class="px-4 pb-2 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
			>
				{m.install_steps_title()}
			</p>
			<ol class="divide-y divide-border border-t border-border">
				{#each instructions as step, i (i)}
					<li class="flex items-start gap-3 px-4 py-3">
						<span
							class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground"
						>
							{i + 1}
						</span>
						<div class="min-w-0">
							<p class="text-sm font-medium">{step.title}</p>
							<p class="mt-0.5 text-sm text-muted-foreground">{step.desc}</p>
						</div>
					</li>
				{/each}
			</ol>
		</div>

		<div>
			<p class="mb-2 px-1 text-xs text-muted-foreground">{m.install_stores_title()}</p>
			<div class="flex items-center gap-3">
				{#each storeLinks as store (store.name)}
					<a
						href={store.url}
						target="_blank"
						rel="noopener noreferrer"
						class="transition-opacity hover:opacity-80 active:opacity-70"
					>
						<img src={store.badge} alt={store.name} class="h-10 w-auto" />
					</a>
				{/each}
			</div>
		</div>

		<div class="flex gap-2">
			<Button variant="outline" class="h-11 flex-1" onclick={() => goto('/app/install')}>
				{m.install_full_guide()}
			</Button>
			<Button class="h-11 flex-1" onclick={onClose}>{m.install_done()}</Button>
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
			side="bottom"
			class="max-h-[90dvh] rounded-t-2xl px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3"
		>
			<div class="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full bg-muted"></div>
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
		<Dialog.Content class="max-w-md">
			{@render body()}
		</Dialog.Content>
	</Dialog.Root>
{/if}
