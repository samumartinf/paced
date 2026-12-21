<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import * as m from '$lib/paraglide/messages';

	// The Connect AI page is now the "AI access" section of Settings.
	onMount(() => {
		goto('/app/settings?section=ai', { replaceState: true });
	});
</script>

<svelte:head>
	<title>{m.settings_title()}</title>
</svelte:head>
