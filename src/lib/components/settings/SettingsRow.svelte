<script lang="ts">
	import type { Component } from 'svelte';
	import { ChevronRight } from '@lucide/svelte';

	let {
		icon: Icon,
		iconClass = 'bg-muted text-muted-foreground',
		label,
		value = '',
		chevron = false,
		destructive = false,
		selected = false,
		onclick
	}: {
		icon?: Component<{ class?: string }>;
		iconClass?: string;
		label: string;
		value?: string;
		chevron?: boolean;
		destructive?: boolean;
		selected?: boolean;
		onclick?: () => void;
	} = $props();
</script>

<button
	type="button"
	{onclick}
	class="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-accent/60 active:bg-accent {selected
		? 'bg-accent'
		: ''}"
>
	{#if Icon}
		<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] {iconClass}">
			<Icon class="h-4 w-4" />
		</span>
	{/if}
	<span class="min-w-0 flex-1 truncate text-[15px] {destructive ? 'text-destructive' : ''}">
		{label}
	</span>
	{#if value}
		<span class="max-w-[45%] shrink-0 truncate text-[15px] text-muted-foreground">{value}</span>
	{/if}
	{#if chevron}
		<ChevronRight class="h-4 w-4 shrink-0 text-muted-foreground/60" />
	{/if}
</button>
