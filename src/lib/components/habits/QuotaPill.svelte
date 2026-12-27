<script lang="ts">
	import { onColorTextRgb } from '$lib/utils/habit-colors';
	/** `n/N` pill beside a weekly-quota habit's name — neutral, solid habit colour when met. */
	let {
		done,
		goal,
		color,
		label = '',
		class: klass = ''
	}: {
		done: number;
		goal: number;
		/** habit colour as `rgb(...)` */
		color: string;
		/** accessible label, e.g. "2 of 3 this week" */
		label?: string;
		class?: string;
	} = $props();

	const met = $derived(done >= goal);
	const onText = $derived(onColorTextRgb(color));
</script>

<span
	class="inline-flex h-[18px] shrink-0 items-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums {met
		? onText
		: 'bg-muted text-muted-foreground'} {klass}"
	style={met ? `background-color: ${color}` : ''}
	aria-label={label}
	title={label}>{done}/{goal}</span
>
