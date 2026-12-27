<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Download, Smartphone, Monitor, Tablet } from '@lucide/svelte';
	import {
		initPWAInstall,
		getInstallState,
		installPWA,
		getInstallMessage,
		shouldShowInstallPrompt
	} from '$lib/utils/pwa-install.js';
	import InstallInstructionsModal from './InstallInstructionsModal.svelte';
	import * as m from '$lib/paraglide/messages';
	import { platform } from '@tauri-apps/plugin-os';

	let installState = $state(getInstallState());
	let showButton = $state(false);
	let showModal = $state(false);
	let isTauri = true;
	let currentPlatform = $state<string>('');

	if ('__TAURI_INTERNALS__' in window || '__TAURI__' in window) {
		currentPlatform = platform();
	}

	$effect(() => {
		if (currentPlatform) {
			return;
		}
		initPWAInstall();

		// Initial check
		installState = getInstallState();
		showButton = shouldShowInstallPrompt();

		// Update state periodically
		const interval = setInterval(() => {
			installState = getInstallState();
			showButton = shouldShowInstallPrompt();
		}, 5000);

		return () => clearInterval(interval);
	});

	async function handleInstall() {
		// For platforms that support automatic installation (Android, Windows)
		if (installState.platform === 'android' || installState.platform === 'windows') {
			const success = await installPWA();
			if (success) {
				installState = getInstallState();
				showButton = false;
			}
		} else {
			// For platforms that need manual instructions (iOS, macOS)
			showModal = true;
		}
	}

	function getButtonText() {
		switch (installState.platform) {
			case 'ios':
				return m.pwa_add_to_home();
			case 'macos':
				return m.pwa_install_app();
			default:
				return m.pwa_install_app();
		}
	}

	function getPlatformIcon() {
		switch (installState.platform) {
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

	const PlatformIcon = getPlatformIcon();
</script>

{#if showButton}
	<Button variant="outline" size="sm" onclick={handleInstall} class="gap-2">
		<PlatformIcon class="h-4 w-4" />
		{getButtonText()}
	</Button>
{/if}

<InstallInstructionsModal open={showModal} onClose={() => (showModal = false)} />
