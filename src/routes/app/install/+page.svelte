<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { CheckCircle, Download } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { getPlatform } from '$lib/utils/pwa-install.js';
	import * as m from '$lib/paraglide/messages';

	let deferredPrompt: any = null;
	let isInstallable = $state(false);
	let isInstalled = $state(false);
	let platform = $state<'android' | 'ios' | 'macos' | 'windows' | 'unknown'>('unknown');

	onMount(() => {
		platform = getPlatform();

		if (window.matchMedia('(display-mode: standalone)').matches) {
			isInstalled = true;
		}

		window.addEventListener('beforeinstallprompt', (e: Event) => {
			e.preventDefault();
			deferredPrompt = e;
			isInstallable = true;
		});

		window.addEventListener('appinstalled', () => {
			isInstalled = true;
			isInstallable = false;
			deferredPrompt = null;
		});
	});

	async function installPWA() {
		if (!deferredPrompt) return;
		deferredPrompt.prompt();
		const { outcome } = await deferredPrompt.userChoice;
		if (outcome === 'accepted') isInstalled = true;
		deferredPrompt = null;
		isInstallable = false;
	}

	const steps = $derived({
		android: [
			{ title: m.install_step_android_1_title(), desc: m.install_step_android_1_desc() },
			{ title: m.install_step_android_2_title(), desc: m.install_step_android_2_desc() },
			{ title: m.install_step_android_3_title(), desc: m.install_step_android_3_desc() },
			{ title: m.install_step_android_4_title(), desc: m.install_step_android_4_desc() }
		],
		ios: [
			{ title: m.install_step_ios_1_title(), desc: m.install_step_ios_1_desc() },
			{ title: m.install_step_ios_2_title(), desc: m.install_step_ios_2_desc() },
			{ title: m.install_step_ios_3_title(), desc: m.install_step_ios_3_desc() },
			{ title: m.install_step_ios_4_title(), desc: m.install_step_ios_4_desc() }
		],
		macos: [
			{ title: m.install_step_macos_1_title(), desc: m.install_step_macos_1_desc() },
			{ title: m.install_step_macos_2_title(), desc: m.install_step_macos_2_desc() },
			{ title: m.install_step_macos_3_title(), desc: m.install_step_macos_3_desc() },
			{ title: m.install_step_macos_4_title(), desc: m.install_step_macos_4_desc() }
		],
		windows: [
			{ title: m.install_step_windows_1_title(), desc: m.install_step_windows_1_desc() },
			{ title: m.install_step_windows_2_title(), desc: m.install_step_windows_2_desc() },
			{ title: m.install_step_windows_3_title(), desc: m.install_step_windows_3_desc() },
			{ title: m.install_step_windows_4_title(), desc: m.install_step_windows_4_desc() }
		]
	});

	const currentSteps = $derived(platform !== 'unknown' ? steps[platform] : steps.ios);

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

<svelte:head>
	<title>Install Paced</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="h-full overflow-y-auto bg-background">
	<div
		class="mx-auto w-full max-w-2xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 sm:px-8 sm:pt-10"
	>
		<h1 class="text-xl font-bold tracking-tight">{m.install_title()}</h1>
		<p class="mt-1 text-sm text-muted-foreground">{m.install_page_subtitle()}</p>

		{#if isInstalled}
			<div
				class="mt-4 flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm"
			>
				<CheckCircle class="h-4 w-4 shrink-0 text-emerald-500" />
				{m.install_installed()}
			</div>
		{:else if isInstallable}
			<Button class="mt-4 h-11 w-full sm:w-auto" onclick={installPWA}>
				<Download class="h-4 w-4" />
				{m.install_app_now()}
			</Button>
		{/if}

		<!-- Steps for the detected platform -->
		{#if platform !== 'unknown'}
			<p
				class="px-3 pb-1.5 pt-6 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
			>
				{m.install_steps_title()}
			</p>
			<div class="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
				{#each currentSteps as step, i (i)}
					<div class="flex items-start gap-3 px-4 py-3">
						<span
							class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground"
						>
							{i + 1}
						</span>
						<div class="min-w-0">
							<p class="text-sm font-medium">{step.title}</p>
							<p class="text-sm text-muted-foreground">{step.desc}</p>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			{#each Object.entries(steps) as [key, platformSteps] (key)}
				<p
					class="px-3 pb-1.5 pt-6 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
				>
					{key}
				</p>
				<div class="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
					{#each platformSteps as step, i (i)}
						<div class="flex items-start gap-3 px-4 py-3">
							<span
								class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground"
							>
								{i + 1}
							</span>
							<div class="min-w-0">
								<p class="text-sm font-medium">{step.title}</p>
								<p class="text-sm text-muted-foreground">{step.desc}</p>
							</div>
						</div>
					{/each}
				</div>
			{/each}
		{/if}

		<!-- App stores -->
		<p
			class="px-3 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
		>
			{m.install_stores_title()}
		</p>
		<div class="flex items-center gap-3">
			{#each storeLinks as store (store.name)}
				<a
					href={store.url}
					target="_blank"
					rel="noopener noreferrer"
					class="transition-opacity hover:opacity-80 active:opacity-70"
				>
					<img src={store.badge} alt={store.name} class="h-11 w-auto" />
				</a>
			{/each}
		</div>

		<p class="mt-6 text-sm text-muted-foreground">{m.install_troubleshoot()}</p>

		<button
			type="button"
			class="mt-4 h-10 text-sm font-medium text-primary hover:underline"
			onclick={() => goto('/app/todos')}
		>
			← {m.todos_header_back()}
		</button>
	</div>
</div>
