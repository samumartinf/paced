<script lang="ts">
	import { onMount, createEventDispatcher } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import {
		Smartphone,
		Monitor,
		Tablet,
		Download,
		X,
		Apple,
		Play,
		ArrowRight
	} from '@lucide/svelte';
	import { getPlatform } from '$lib/utils/pwa-install.js';

	const dispatch = createEventDispatcher();

	const { isOpen = $bindable(false) } = $props<{
		isOpen?: boolean;
	}>();

	let platform = $state('unknown');

	onMount(() => {
		platform = getPlatform();
	});

	function closeModal() {
		dispatch('close');
	}

	function getPlatformIcon() {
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
	}

	function getInstructions() {
		switch (platform) {
			case 'ios':
				return [
					{ title: 'Open Safari', desc: 'Go to paced.app' },
					{ title: 'Tap Share', desc: 'Square with arrow up (↗) in the toolbar' },
					{ title: 'Add to Home Screen', desc: 'Scroll and tap this option' },
					{ title: 'Tap Add', desc: 'Paced appears on your home screen' }
				];
			case 'macos':
				return [
					{ title: 'Open Safari or Chrome', desc: 'Go to paced.app' },
					{ title: 'Install prompt', desc: 'Safari: "+" in address bar. Chrome: install icon' },
					{ title: 'Click install', desc: 'Confirm the installation' },
					{ title: 'Launch', desc: 'Find Paced in Launchpad or Applications' }
				];
			default:
				return [
					{ title: 'Visit the install page', desc: 'Go to /app/install for full instructions' }
				];
		}
	}

	const PlatformIcon = getPlatformIcon();
	const instructions = getInstructions();

	const storeLinks = [
		{
			name: 'App Store',
			icon: Apple,
			url: 'https://apps.apple.com/gb/app/paced/id6751472381',
			badge: '/images/apple-store/DownloadAppStore.svg'
		},
		{
			name: 'Google Play',
			icon: Play,
			url: 'https://play.google.com/store/apps/details?id=app.paced.samuelmf&hl=en_GB',
			badge: '/images/play-store/DownloadPlay.svg'
		}
	];
</script>

{#if isOpen}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
	>
		<div class="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border bg-card shadow-lg">
			<!-- Header -->
			<div class="flex items-start justify-between p-5 pb-3">
				<div>
					<h2 class="flex items-center gap-2 text-lg font-semibold">
						<PlatformIcon class="h-5 w-5" />
						Install Paced
					</h2>
					<p class="mt-0.5 text-sm text-muted-foreground">
						For your {platform} device
					</p>
				</div>
				<Button variant="ghost" size="icon" onclick={closeModal} class="h-8 w-8">
					<X class="h-4 w-4" />
				</Button>
			</div>

			<!-- Steps -->
			<div class="space-y-3 px-5 py-3">
				{#each instructions as step, i}
					<div class="flex items-start gap-3">
						<div
							class="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground"
						>
							{i + 1}
						</div>
						<div>
							<p class="text-sm font-medium">{step.title}</p>
							<p class="text-xs text-muted-foreground">{step.desc}</p>
						</div>
					</div>
				{/each}
			</div>

			<!-- Store links -->
			<div class="border-t px-5 py-3">
				<p class="mb-3 text-xs text-muted-foreground">Also available on:</p>
				<div class="flex gap-3">
					{#each storeLinks as store}
						<a
							href={store.url}
							target="_blank"
							rel="noopener noreferrer"
							class="transition-opacity hover:opacity-80"
						>
							<img src={store.badge} alt="Download on {store.name}" class="h-[36px] w-auto" />
						</a>
					{/each}
				</div>
			</div>

			<!-- Footer -->
			<div class="flex gap-2 border-t p-5 pt-3">
				<Button
					onclick={() => (window.location.href = '/app/install')}
					variant="outline"
					class="flex-1 gap-1 text-sm"
				>
					Full guide
					<ArrowRight class="h-3 w-3" />
				</Button>
				<Button onclick={closeModal} class="flex-1 text-sm">Got it</Button>
			</div>
		</div>
	</div>
{/if}
