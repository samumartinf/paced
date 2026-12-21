<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import HabitCompletionArc from './HabitCompletionArc.svelte';
	import { Minus, Plus } from '@lucide/svelte';

	const props = $props<{
		label: string;
		value: number;
		min?: number;
		max?: number;
		color?: string;
		onValueChange: (value: number) => void;
	}>();

	const min = $derived(props.min ?? 1);
	const max = $derived(props.max ?? 10);

	function increment() {
		if (props.value < max) {
			props.onValueChange(props.value + 1);
		}
	}

	function decrement() {
		if (props.value > min) {
			props.onValueChange(props.value - 1);
		}
	}

	// Show the arc fully filled to match the input value
	const previewCompletion = $derived(props.value);
</script>

<div class="space-y-2" role="group" aria-label={props.label}>
	<span class="text block font-medium text-card-foreground">{props.label}</span>
	<div class="flex items-center justify-between gap-4">
		<!-- Decrease Button -->
		<Button
			type="button"
			variant="outline"
			size="icon"
			onclick={decrement}
			disabled={props.value <= min}
			class="h-12 w-12 shrink-0"
			aria-label="Decrease goal"
		>
			<Minus class="h-5 w-5" />
		</Button>

		<!-- Arc Visualization Preview -->
		<div class="shrink-0">
			<HabitCompletionArc
				targetCompletions={props.value}
				completions={previewCompletion}
				color={props.color || '#3b82f6'}
			/>
		</div>

		<!-- Increase Button -->
		<Button
			type="button"
			variant="outline"
			size="icon"
			onclick={increment}
			disabled={props.value >= max}
			class="h-12 w-12 shrink-0"
			aria-label="Increase goal"
		>
			<Plus class="h-5 w-5" />
		</Button>
	</div>
</div>
