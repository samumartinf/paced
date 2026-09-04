<script lang="ts">
	import { networkStore } from '$lib/stores/network.svelte';
	import { fly } from 'svelte/transition';
	import { Badge } from '$lib/components/ui/badge';
	import { toast } from 'svelte-sonner';
	import { Wifi, WifiOff } from '@lucide/svelte';
	import { syncAllActions, getSyncStats } from '$lib/utils/offline-utils';

	let hasShownOfflineToast = $state(false);
	let hasShownOnlineToast = $state(false);
	let isSync = $state(false);

	// Watch for network status changes
	$effect(() => {
		if (!networkStore.isOnline && !hasShownOfflineToast) {
			// Show offline toast
			toast.error("You're offline", {
				description: "Some features may be limited. No data will be saved.",
				action: {
					label: "Dismiss",
					onClick: () => console.log("Offline toast dismissed")
				},
				duration: 5000 // Show for 5 seconds
			});
			hasShownOfflineToast = true;
		} else if (networkStore.isOnline && networkStore.wasOffline && !hasShownOnlineToast) {
			// Trigger sync when back online
			handleBackOnline();
			hasShownOnlineToast = true;
			// Reset offline toast flag when back online
			hasShownOfflineToast = false;
			// Clear offline status after showing toast
			setTimeout(() => {
				networkStore.clearOfflineStatus();
				hasShownOnlineToast = false;
			}, 1000);
		}
	});

	async function handleBackOnline() {
		const stats = getSyncStats();
		
		if (stats.queuedActions > 0) {
			// Show syncing toast
			toast.loading("Syncing offline changes...", {
				description: `${stats.queuedActions} actions queued`,
				duration: 5000
			});

			isSync = true;
			try {
				const result = await syncAllActions();
				isSync = false;

				if (result.success > 0) {
					toast.success("Back online!", {
						description: `Synced ${result.success} offline changes successfully.`,
						action: {
							label: "Refresh",
							onClick: () => window.location.reload()
						},
						duration: 5000
					});
				} else {
					toast.warning("Back online!", {
						description: "Some changes couldn't be synced. Check your connection.",
						action: {
							label: "Refresh",
							onClick: () => window.location.reload()
						},
						duration: 5000
					});
				}
			} catch (error) {
				isSync = false;
				toast.error("Sync failed", {
					description: "Couldn't sync offline changes. They'll be retried later.",
					action: {
						label: "Refresh",
						onClick: () => window.location.reload()
					},
					duration: 5000
				});
			}
		} else {
			// No actions to sync
			toast.success("Back online!", {
				description: "All features are now available.",
				action: {
					label: "Refresh",
					onClick: () => window.location.reload()
				},
				duration: 5000
			});
		}
	}

	// Reset toast flags when network status changes
	$effect(() => {
		if (networkStore.isOnline) {
			hasShownOfflineToast = false;
		} else {
			hasShownOnlineToast = false;
		}
	});
</script>

<!-- Offline Badge (persistent indicator) -->
{#if !networkStore.isOnline}
	<div class="fixed bottom-4 left-4 z-40" transition:fly={{ y: 20, duration: 300 }}>
		<Badge variant="destructive" class="gap-2 py-2 px-3 shadow-lg">
			<WifiOff class="h-3 w-3" />
			Offline
		</Badge>
	</div>
{:else if isSync}
	<div class="fixed bottom-4 left-4 z-40" transition:fly={{ y: 20, duration: 300 }}>
		<Badge variant="secondary" class="gap-2 py-2 px-3 shadow-lg">
			<Wifi class="h-3 w-3 animate-pulse" />
			Syncing...
		</Badge>
	</div>
{/if} 