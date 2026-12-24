<script lang="ts">
	import { CalendarDays, ChevronDown } from '@lucide/svelte';
	import { Calendar } from '$lib/components/ui/calendar';
	import { CalendarDate, getLocalTimeZone, today, type DateValue } from '@internationalized/date';
	import { dateFromKey, toLocalDateKey } from '$lib/utils/habit-progress';
	import { getLocale } from '$lib/paraglide/runtime';
	import * as m from '$lib/paraglide/messages';

	let {
		selectedKey,
		days,
		showStrip = true,
		onselect
	}: {
		/** Local `YYYY-MM-DD` of the selected day */
		selectedKey: string;
		/** Seven keys, oldest first, ending on `selectedKey` */
		days: string[];
		/** Day view: the 7-day circle strip. Week view: just the date range */
		showStrip?: boolean;
		onselect: (key: string) => void;
	} = $props();

	const todayKey = toLocalDateKey(new Date());
	let isToday = $derived(selectedKey === todayKey);
	let open = $state(false);

	let calValue = $state<CalendarDate>(today(getLocalTimeZone()));
	$effect(() => {
		const d = dateFromKey(selectedKey);
		calValue = d
			? new CalendarDate(d.getFullYear(), d.getMonth() + 1, d.getDate())
			: today(getLocalTimeZone());
	});

	function fmt(key: string, options: Intl.DateTimeFormatOptions): string {
		const d = dateFromKey(key);
		if (!d) return key;
		const locale = getLocale() || 'en';
		try {
			return new Intl.DateTimeFormat(locale, options).format(d);
		} catch {
			return new Intl.DateTimeFormat('en-GB', options).format(d);
		}
	}

	let label = $derived(
		isToday
			? `${m.habits_day_today()} · ${fmt(selectedKey, { weekday: 'short', day: 'numeric', month: 'short' })}`
			: fmt(selectedKey, { weekday: 'short', day: 'numeric', month: 'short' })
	);

	let range = $derived.by(() => {
		if (days.length < 2) return '';
		const short = { day: 'numeric', month: 'short' } as const;
		return `${fmt(days[0], short)} – ${fmt(days[days.length - 1], short)}`;
	});

	function onCalendarChange(value: DateValue | undefined) {
		if (!value) return;
		open = false;
		onselect(
			`${value.year}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`
		);
	}
</script>

<div class="space-y-2">
	<div class="flex items-center justify-between gap-2">
		<button
			type="button"
			onclick={() => (open = !open)}
			aria-expanded={open}
			aria-label={m.habits_day_pick_aria()}
			class="flex min-w-0 items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
		>
			<CalendarDays size={16} class="shrink-0 text-muted-foreground" />
			<span class="truncate">{label}</span>
			<ChevronDown
				size={14}
				class="shrink-0 text-muted-foreground transition-transform {open ? 'rotate-180' : ''}"
			/>
		</button>

		{#if !isToday}
			<button
				type="button"
				onclick={() => onselect(todayKey)}
				class="shrink-0 rounded-full border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
			>
				{m.habits_day_today()}
			</button>
		{/if}

		{#if !showStrip && range}
			<span class="truncate text-xs text-muted-foreground">{range}</span>
		{/if}
	</div>

	{#if showStrip}
		<div class="grid grid-cols-7 gap-1">
			{#each days as day (day)}
				{@const d = dateFromKey(day)}
				{@const selected = day === selectedKey}
				{@const isThisDay = day === todayKey}
				<button
					type="button"
					onclick={() => onselect(day)}
					aria-pressed={selected}
					aria-label={m.habits_select_day({
						date: fmt(day, { weekday: 'long', day: 'numeric', month: 'long' })
					})}
					class="flex flex-col items-center gap-0.5 rounded-xl py-1.5 transition-colors {selected
						? 'bg-primary text-primary-foreground'
						: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
				>
					<span class="text-[10px] font-medium uppercase leading-none tracking-wide"
						>{fmt(day, { weekday: 'short' }).slice(0, 2)}</span
					>
					<span
						class="flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums {isThisDay &&
						!selected
							? 'ring-2 ring-primary/40'
							: ''}">{d?.getDate() ?? ''}</span
					>
				</button>
			{/each}
		</div>
	{/if}

	{#if open}
		<div class="rounded-xl border border-border bg-card p-1 shadow-sm">
			<Calendar
				type="single"
				bind:value={calValue}
				maxValue={today(getLocalTimeZone())}
				onValueChange={onCalendarChange}
				class="p-2"
			/>
		</div>
	{/if}
</div>
