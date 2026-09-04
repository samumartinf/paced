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
			case 'android': return Smartphone;
			case 'ios': return Tablet;
			case 'macos':
			case 'windows': return Monitor;
			default: return Download;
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
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
		<div class="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border bg-card shadow-lg">
			<!-- Header -->
			<div class="flex items-start justify-between p-5 pb-3">
				<div>
					<h2 class="text-lg font-semibold flex items-center gap-2">
						<PlatformIcon class="w-5 h-5" />
						Install Paced
					</h2>
					<p class="text-sm text-muted-foreground mt-0.5">
						For your {platform} device
					</p>
				</div>
				<Button variant="ghost" size="icon" onclick={closeModal} class="h-8 w-8">
					<X class="w-4 h-4" />
				</Button>
			</div>

			<!-- Steps -->
			<div class="px-5 py-3 space-y-3">
				{#each instructions as step, i}
					<div class="flex items-start gap-3">
						<div class="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
							{i + 1}
						</div>
						<div>
							<p class="font-medium text-sm">{step.title}</p>
							<p class="text-xs text-muted-foreground">{step.desc}</p>
						</div>
					</div>
				{/each}
			</div>

			<!-- Store links -->
			<div class="px-5 py-3 border-t">
				<p class="text-xs text-muted-foreground mb-3">Also available on:</p>
				<div class="flex gap-3">
					{#each storeLinks as store}
						<a
							href={store.url}
							target="_blank"
							rel="noopener noreferrer"
							class="transition-opacity hover:opacity-80"
						>
							<img
								src={store.badge}
								alt="Download on {store.name}"
								class="h-[36px] w-auto"
							/>
						</a>
					{/each}
				</div>
			</div>

			<!-- Footer -->
			<div class="flex gap-2 p-5 pt-3 border-t">
				<Button onclick={() => window.location.href = '/app/install'} variant="outline" class="flex-1 gap-1 text-sm">
					Full guide
					<ArrowRight class="w-3 h-3" />
				</Button>
				<Button onclick={closeModal} class="flex-1 text-sm">
					Got it
				</Button>
			</div>
		</div>
	</div>
{/if}
