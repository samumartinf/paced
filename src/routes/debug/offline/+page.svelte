<script lang="ts">
	import OfflineDebug from '$lib/components/OfflineDebug.svelte';
	import { dev } from '$app/environment';
	import { goto } from '$app/navigation';

	// Only allow access in development mode
	if (!dev) {
		goto('/app/todos');
	}
</script>

<svelte:head>
	<title>Offline Debug - Paced</title>
</svelte:head>

<OfflineDebug /> 