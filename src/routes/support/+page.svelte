<script lang="ts">
	import SettingsSupport from '$lib/components/settings/SettingsSupport.svelte';
	import * as m from '$lib/paraglide/messages';
</script>

<svelte:head>
	<title>{m.support_title()} - Paced</title>
	<meta name="description" content={m.support_intro()} />
</svelte:head>

<div class="mx-auto w-full max-w-2xl px-4 py-8 sm:px-8 sm:py-10">
	<h1 class="text-xl font-bold tracking-tight">{m.support_title()}</h1>
	<div class="mt-4">
		<SettingsSupport />
	</div>
	<a
		href="/"
		class="mt-6 inline-flex h-10 items-center text-sm font-medium text-primary hover:underline"
	>
		{m.support_back_home()}
	</a>
</div>
