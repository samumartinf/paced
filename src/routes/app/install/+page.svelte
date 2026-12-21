<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import {
		Smartphone,
		Monitor,
		Tablet,
		Download,
		CheckCircle,
		Zap,
		WifiOff,
		RefreshCw,
		Apple,
		Play
	} from '@lucide/svelte';
	import Logo from '$lib/components/Logo.svelte';

	let deferredPrompt: any = null;
	let isInstallable = $state(false);
	let isInstalled = $state(false);
	let userAgent = $state('');

	onMount(() => {
		userAgent = navigator.userAgent;

		if (window.matchMedia('(display-mode: standalone)').matches) {
			isInstalled = true;
		}

		window.addEventListener('beforeinstallprompt', (e) => {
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
		if (deferredPrompt) {
			deferredPrompt.prompt();
			const { outcome } = await deferredPrompt.userChoice;
			if (outcome === 'accepted') {
				isInstalled = true;
			}
			deferredPrompt = null;
			isInstallable = false;
		}
	}

	function getPlatform() {
		if (/Android/i.test(userAgent)) return 'android';
		if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
		if (/Macintosh/i.test(userAgent)) return 'macos';
		if (/Windows/i.test(userAgent)) return 'windows';
		return 'unknown';
	}

	const platform = getPlatform();

	const storeLinks = [
		{
			name: 'App Store',
			icon: Apple,
			url: 'https://apps.apple.com/gb/app/paced/id6751472381',
			bg: 'bg-black text-white hover:bg-black/90',
			badge: '/images/apple-store/DownloadAppStore.svg'
		},
		{
			name: 'Google Play',
			icon: Play,
			url: 'https://play.google.com/store/apps/details?id=app.paced.samuelmf&hl=en_GB',
			bg: 'bg-zinc-900 text-white hover:bg-zinc-800',
			badge: '/images/play-store/DownloadPlay.svg'
		}
	];

	const steps = {
		android: [
			{ title: 'Open Chrome or Edge', desc: 'Navigate to paced.app in your browser' },
			{ title: 'Tap the menu', desc: 'Three dots (⋮) in the top-right corner' },
			{ title: 'Install app', desc: 'Tap "Install app" or "Add to Home screen"' },
			{ title: 'Confirm', desc: 'Paced appears on your home screen' }
		],
		ios: [
			{ title: 'Open Safari', desc: 'Navigate to paced.app in Safari' },
			{ title: 'Tap Share', desc: 'Square with arrow up (↗) in the toolbar' },
			{ title: 'Add to Home Screen', desc: 'Scroll and tap this option' },
			{ title: 'Done', desc: 'Rename if you like, then tap Add' }
		],
		macos: [
			{ title: 'Open Safari or Chrome', desc: 'Go to paced.app' },
			{ title: 'Install prompt', desc: 'Safari: "+" in address bar. Chrome: install icon' },
			{ title: 'Click install', desc: 'Confirm the installation' },
			{ title: 'Launch', desc: 'Find Paced in Launchpad or Applications' }
		],
		windows: [
			{ title: 'Open Edge or Chrome', desc: 'Go to paced.app' },
			{ title: 'Install prompt', desc: 'Edge: "+" in address bar. Chrome: install icon' },
			{ title: 'Click install', desc: 'Confirm the installation' },
			{ title: 'Launch', desc: 'Find Paced in your Start Menu' }
		]
	};

	const currentSteps = $derived(steps[platform as keyof typeof steps] || steps.ios);

	const platformIcons: Record<string, typeof Smartphone> = {
		android: Smartphone,
		ios: Tablet,
		macos: Monitor,
		windows: Monitor
	};
	const PlatformIcon = $derived(platformIcons[platform] || Download);
</script>

<svelte:head>
	<title>Get Paced — Install on any device</title>
	<meta
		name="description"
		content="Install Paced as a native app on your device. Available on the App Store, Google Play, or directly from your browser as a PWA."
	/>
</svelte:head>

<div class="h-full overflow-y-auto bg-background">
	<div class="container mx-auto max-w-3xl px-4 py-8 sm:py-12">
		<!-- Header -->
		<div class="mb-10 text-center">
			<div class="mb-4 flex justify-center">
				<Logo size="lg" />
			</div>
			<h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Get Paced on your device</h1>
			<p class="mx-auto mt-3 max-w-lg text-muted-foreground">
				Available as a native app via app stores, or install directly from your browser as a PWA —
				no download required.
			</p>
		</div>

		<!-- App Store buttons -->
		<div class="mb-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
			{#each storeLinks as store}
				<a
					href={store.url}
					target="_blank"
					rel="noopener noreferrer"
					class="transition-opacity hover:opacity-85"
				>
					<img src={store.badge} alt="Download on {store.name}" class="h-[44px] w-auto" />
				</a>
			{/each}
		</div>

		<!-- Browser install CTA -->
		{#if isInstallable && !isInstalled}
			<div class="mb-10 flex justify-center">
				<Button size="lg" onclick={installPWA} class="gap-2 rounded-full px-8">
					<Download class="h-5 w-5" />
					Install PWA directly
				</Button>
			</div>
		{/if}

		{#if isInstalled}
			<div class="mb-10 flex justify-center">
				<div
					class="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
				>
					<CheckCircle class="h-4 w-4" />
					Already installed on this device
				</div>
			</div>
		{/if}

		<!-- Platform-specific install steps -->
		{#if platform !== 'unknown'}
			<div class="mb-10 rounded-xl border bg-card p-6 shadow-sm">
				<div class="mb-5 flex items-center gap-2">
					<div class="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
						<PlatformIcon class="h-4 w-4 text-primary" />
					</div>
					<div>
						<h2 class="font-semibold capitalize">{platform} instructions</h2>
						<p class="text-xs text-muted-foreground">Detected automatically for your device</p>
					</div>
				</div>
				<div class="space-y-4">
					{#each currentSteps as step, i}
						<div class="flex items-start gap-3">
							<div
								class="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground"
							>
								{i + 1}
							</div>
							<div>
								<p class="text-sm font-medium">{step.title}</p>
								<p class="text-sm text-muted-foreground">{step.desc}</p>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/if}

		<Separator class="my-8" />

		<!-- Why PWA section -->
		<div class="mb-8 text-center">
			<h2 class="mb-6 text-2xl font-bold">Why use the PWA?</h2>
			<div class="grid gap-4 sm:grid-cols-3">
				<div class="rounded-xl border bg-card p-5 text-center">
					<div
						class="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10"
					>
						<Zap class="h-5 w-5 text-primary" />
					</div>
					<h3 class="mb-1 text-sm font-semibold">Lightning fast</h3>
					<p class="text-xs text-muted-foreground">Opens instantly, no app store needed</p>
				</div>
				<div class="rounded-xl border bg-card p-5 text-center">
					<div
						class="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10"
					>
						<WifiOff class="h-5 w-5 text-primary" />
					</div>
					<h3 class="mb-1 text-sm font-semibold">Works offline</h3>
					<p class="text-xs text-muted-foreground">Track habits and tasks without internet</p>
				</div>
				<div class="rounded-xl border bg-card p-5 text-center">
					<div
						class="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10"
					>
						<RefreshCw class="h-5 w-5 text-primary" />
					</div>
					<h3 class="mb-1 text-sm font-semibold">Always fresh</h3>
					<p class="text-xs text-muted-foreground">Updates automatically, no manual downloads</p>
				</div>
			</div>
		</div>

		<!-- Other platforms (if user isn't on them) -->
		{#if platform === 'unknown'}
			<div class="mt-8 space-y-4">
				<h2 class="mb-4 text-center text-lg font-semibold">Instructions for all platforms</h2>
				{#each Object.entries(steps) as [key, platformSteps]}
					{@const Icon = platformIcons[key] || Download}
					<div class="rounded-xl border bg-card p-5">
						<h3 class="mb-3 flex items-center gap-2 font-semibold capitalize">
							<Icon class="h-4 w-4 text-muted-foreground" />
							{key}
						</h3>
						<div class="grid gap-2 sm:grid-cols-2">
							{#each platformSteps as step, i}
								<div class="flex items-start gap-2">
									<span
										class="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground"
										>{i + 1}</span
									>
									<div>
										<p class="text-xs font-medium">{step.title}</p>
										<p class="text-xs text-muted-foreground">{step.desc}</p>
									</div>
								</div>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{/if}

		<Separator class="my-8" />

		<!-- Troubleshooting -->
		<div
			class="rounded-xl border border-amber-200 bg-amber-50/50 p-5 dark:border-amber-800 dark:bg-amber-950/20"
		>
			<h3 class="mb-2 font-semibold">Don't see the install option?</h3>
			<ul class="space-y-1 text-sm text-muted-foreground">
				<li>Use a supported browser — Chrome, Edge, or Safari work best</li>
				<li>Refresh the page or visit paced.app directly</li>
				<li>Make sure you're connected to the internet on first visit</li>
			</ul>
		</div>

		<div class="mt-8 text-center">
			<Button variant="outline" onclick={() => (window.location.href = '/app/todos')} class="gap-2">
				← Back to Paced
			</Button>
		</div>
	</div>
</div>
