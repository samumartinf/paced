<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Download, X, Smartphone, Monitor, Tablet, Info } from '@lucide/svelte';

	const {
		variant = 'banner',
		showOnDelay = 5000,
		dismissible = true
	} = $props<{
		variant?: 'banner' | 'modal' | 'toast';
		showOnDelay?: number;
		dismissible?: boolean;
	}>();

	let deferredPrompt: any = null;
	let isInstallable = $state(false);
	let isInstalled = $state(false);
	let showPrompt = $state(false);
	let userAgent = $state('');

	onMount(() => {
		// Detect user agent for platform-specific messaging
		userAgent = navigator.userAgent;

		// Check if PWA is already installed
		if (window.matchMedia('(display-mode: standalone)').matches) {
			isInstalled = true;
			return;
		}

		// Listen for beforeinstallprompt event
		window.addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault();
			deferredPrompt = e;
			isInstallable = true;

			// Show prompt after delay
			setTimeout(() => {
				if (isInstallable && !isInstalled) {
					showPrompt = true;
				}
			}, showOnDelay);
		});

		// Listen for appinstalled event
		window.addEventListener('appinstalled', () => {
			isInstalled = true;
			isInstallable = false;
			showPrompt = false;
			deferredPrompt = null;
		});
	});

	async function installPWA() {
		if (deferredPrompt) {
			deferredPrompt.prompt();
			const { outcome } = await deferredPrompt.userChoice;
			if (outcome === 'accepted') {
				isInstalled = true;
				showPrompt = false;
			}
			deferredPrompt = null;
			isInstallable = false;
		}
	}

	function dismissPrompt() {
		showPrompt = false;
		// Store dismissal in localStorage to avoid showing again for a while
		localStorage.setItem('pwa-prompt-dismissed', Date.now().toString());
	}

	function getPlatform() {
		if (/Android/i.test(userAgent)) return 'android';
		if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
		if (/Macintosh/i.test(userAgent)) return 'macos';
		if (/Windows/i.test(userAgent)) return 'windows';
		return 'unknown';
	}

	function getPlatformIcon() {
		const platform = getPlatform();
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

	function getInstallMessage() {
		const platform = getPlatform();
		switch (platform) {
			case 'android':
				return 'Install Paced on your Android device for a better experience';
			case 'ios':
				return 'Add Paced to your Home Screen for quick access';
			case 'macos':
				return 'Install Paced on your Mac for a native app experience';
			case 'windows':
				return 'Install Paced on your Windows PC for a native app experience';
			default:
				return 'Install Paced for a better experience';
		}
	}

	const PlatformIcon = getPlatformIcon();
	const platform = getPlatform();
</script>

{#if showPrompt && isInstallable && !isInstalled}
	{#if variant === 'banner'}
		<div class="fixed bottom-0 left-0 right-0 z-50 border-t bg-background shadow-lg">
			<div class="container mx-auto px-4 py-4">
				<div class="flex items-center justify-between gap-4">
					<div class="flex items-center gap-3">
						<div class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
							<PlatformIcon class="h-5 w-5 text-primary" />
						</div>
						<div>
							<p class="text-sm font-medium">{getInstallMessage()}</p>
							<p class="text-xs text-muted-foreground">Get faster access and offline support</p>
						</div>
					</div>
					<div class="flex items-center gap-2">
						<Button size="sm" variant="outline" onclick={installPWA}>
							<Download class="mr-1 h-4 w-4" />
							Install
						</Button>
						{#if dismissible}
							<Button size="sm" variant="ghost" onclick={dismissPrompt}>
								<X class="h-4 w-4" />
							</Button>
						{/if}
					</div>
				</div>
			</div>
		</div>
	{:else if variant === 'modal'}
		<div
			class="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
		>
			<Card class="w-full max-w-md">
				<CardHeader>
					<CardTitle class="flex items-center gap-2">
						<PlatformIcon class="h-5 w-5" />
						Install Paced
					</CardTitle>
					<CardDescription>
						{getInstallMessage()}
					</CardDescription>
				</CardHeader>
				<CardContent class="space-y-4">
					<div class="space-y-2">
						<div class="flex items-center gap-2">
							<Badge variant="secondary" class="capitalize">
								{platform}
							</Badge>
							<span class="text-sm text-muted-foreground">Detected platform</span>
						</div>
						<ul class="space-y-1 text-sm text-muted-foreground">
							<li>• Faster access from your home screen</li>
							<li>• Works offline</li>
							<li>• Native app experience</li>
							<li>• Automatic updates</li>
						</ul>
					</div>
					<div class="flex gap-2">
						<Button onclick={installPWA} class="flex-1">
							<Download class="mr-2 h-4 w-4" />
							Install Now
						</Button>
						{#if dismissible}
							<Button variant="outline" onclick={dismissPrompt}>Maybe Later</Button>
						{/if}
					</div>
				</CardContent>
			</Card>
		</div>
	{:else if variant === 'toast'}
		<div class="fixed bottom-4 right-4 z-50">
			<Card class="w-80 shadow-lg">
				<CardContent class="pt-4">
					<div class="flex items-start gap-3">
						<div
							class="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary/10"
						>
							<PlatformIcon class="h-4 w-4 text-primary" />
						</div>
						<div class="min-w-0 flex-1">
							<p class="text-sm font-medium">{getInstallMessage()}</p>
							<div class="mt-2 flex items-center gap-2">
								<Button size="sm" onclick={installPWA}>
									<Download class="mr-1 h-3 w-3" />
									Install
								</Button>
								{#if dismissible}
									<Button size="sm" variant="ghost" onclick={dismissPrompt}>
										<X class="h-3 w-3" />
									</Button>
								{/if}
							</div>
						</div>
					</div>
				</CardContent>
			</Card>
		</div>
	{/if}
{/if}
