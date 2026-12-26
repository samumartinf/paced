<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Textarea } from '$lib/components/ui/textarea';
	import IconSelector from '$lib/components/IconSelector.svelte';
	import ColorSelector from '$lib/components/color-selector.svelte';
	import HabitGoalInput from './HabitGoalInput.svelte';
	import { HabitsColorOptions, type HabitsRecord as Habit } from '$lib/types';
	import { asIso } from '$lib/types/helpers';
	import * as m from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { scheduleOf, isoWeekday } from '$lib/utils/habit-progress';
	import { Bell, BellOff } from '@lucide/svelte';

	// Props
	const props: {
		habitData?: Habit;
		onSave: (habitData: Habit) => void;
	} = $props();

	// Form state using runes
	let name = $state(props.habitData?.name || '');
	let description = $state(props.habitData?.description || '');
	let selectedIcon = $state(props.habitData?.icon || 'activity');
	let selectedColor = $state<HabitsColorOptions>(props.habitData?.color || HabitsColorOptions.blue);

	// Additional advanced options
	let dailyCompletionGoal = $state(props.habitData?.dailyCompletionGoal || 1);
	let weeklyCompletionGoal = $state(props.habitData?.weeklyCompletionGoal || 5);

	// Schedule (docs/design/habit-schedules.md) — daily / specific days / N× a week / monthly
	type ScheduleMode = 'daily' | 'weekly' | 'weeklyQuota' | 'monthly';
	const scheduleInit = scheduleOf({ id: '', schedule: props.habitData?.schedule ?? null });
	let scheduleMode = $state<ScheduleMode>(scheduleInit.freq);
	let scheduleDays = $state<number[]>(scheduleInit.freq === 'weekly' ? [...scheduleInit.days] : []);
	let scheduleCount = $state<number>(scheduleInit.freq === 'weeklyQuota' ? scheduleInit.count : 3);
	let scheduleDay = $state<number>(scheduleInit.freq === 'monthly' ? scheduleInit.day : 1);
	let scheduleMonths = $state<number[]>(
		scheduleInit.freq === 'monthly' ? [...(scheduleInit.months ?? [])] : []
	);

	const locale = $derived(getLocale() || 'en');
	// 2024-01-01 is a Monday — format weekday names in ISO order from it
	function weekdayName(iso: number, style: 'narrow' | 'long'): string {
		const date = new Date(2024, 0, iso);
		try {
			return new Intl.DateTimeFormat(locale, { weekday: style }).format(date);
		} catch {
			return '';
		}
	}
	function monthName(month: number): string {
		try {
			return new Intl.DateTimeFormat(locale, { month: 'short' }).format(
				new Date(2024, month - 1, 1)
			);
		} catch {
			return String(month);
		}
	}
	function selectScheduleMode(mode: ScheduleMode) {
		scheduleMode = mode;
		if (mode === 'weekly' && scheduleDays.length === 0) {
			scheduleDays = [isoWeekday(new Date())];
		}
	}
	function toggleScheduleDay(iso: number) {
		if (scheduleDays.includes(iso)) {
			if (scheduleDays.length > 1) scheduleDays = scheduleDays.filter((d) => d !== iso);
		} else {
			scheduleDays = [...scheduleDays, iso].sort((a, b) => a - b);
		}
	}
	function toggleMonth(month: number) {
		if (scheduleMonths.includes(month)) {
			scheduleMonths = scheduleMonths.filter((x) => x !== month);
		} else if (scheduleMonths.length === 11) {
			scheduleMonths = []; // picking the 12th month = every month again
		} else {
			scheduleMonths = [...scheduleMonths, month].sort((a, b) => a - b);
		}
	}
	function applyQuarterStarts() {
		scheduleDay = 1;
		scheduleMonths = [1, 4, 7, 10];
	}
	/** Schedule to store; null = daily (the field stays empty for the common case). */
	function buildSchedule(): Record<string, unknown> | null {
		if (scheduleMode === 'weekly') {
			return scheduleDays.length
				? { freq: 'weekly', days: [...scheduleDays].sort((a, b) => a - b) }
				: null;
		}
		if (scheduleMode === 'weeklyQuota') return { freq: 'weeklyQuota', count: scheduleCount };
		if (scheduleMode === 'monthly') {
			const out: Record<string, unknown> = { freq: 'monthly', day: scheduleDay };
			if (scheduleMonths.length > 0 && scheduleMonths.length < 12) {
				out.months = [...scheduleMonths].sort((a, b) => a - b);
			}
			return out;
		}
		return null;
	}
	let reminderHint = $derived(
		scheduleMode === 'weekly'
			? m.habit_schedule_reminder_days()
			: scheduleMode === 'weeklyQuota'
				? m.habit_schedule_reminder_quota()
				: scheduleMode === 'monthly'
					? m.habit_schedule_reminder_monthly()
					: m.habit_form_reminder_every_day()
	);

	// Daily reminder
	let reminderEnabled = $state(props.habitData?.reminderEnabled ?? false);
	let reminderTime = $state(props.habitData?.reminderTime || '09:00');

	// Handle form submission with preventDefault
	function handleFormSubmit(event: Event) {
		event.preventDefault();

		const habitData: Habit = {
			id: props.habitData?.id || '',
			name,
			description,
			icon: selectedIcon,
			color: selectedColor,
			dailyCompletionGoal,
			weeklyCompletionGoal,
			schedule: buildSchedule(),
			archived: props.habitData?.archived || false,
			orderIndex: props.habitData?.orderIndex || 0,
			createdAt: props.habitData?.createdAt ?? asIso(new Date().toISOString()),
			isInverse: props.habitData?.isInverse || false,
			startDate: props.habitData?.startDate ?? new Date().toISOString(),
			endDate: props.habitData?.endDate ?? undefined,
			userId: props.habitData?.userId || '',
			streak: props.habitData?.streak || 0,
			lastCompletedAt: props.habitData?.lastCompletedAt ?? undefined,
			reminderEnabled,
			reminderTime: reminderTime || '09:00',
			reminderTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
			updatedAt: props.habitData?.updatedAt ?? asIso(new Date().toISOString())
		};

		props.onSave(habitData);
	}

	function handleIconSelect(icon: string) {
		selectedIcon = icon;
	}

	// Set title based on whether we're editing or creating
	const isEditing = $derived(!!props.habitData);
</script>

<form id="habit-form" onsubmit={handleFormSubmit} class="space-y-3">
	<div class="space-y-1">
		<label for="name" class="text block font-medium text-card-foreground"
			>{m.habit_form_name_label()}</label
		>
		<Input
			id="name"
			bind:value={name}
			placeholder={m.habit_form_name_placeholder()}
			class="border-input bg-background text-foreground placeholder:text-muted-foreground"
			required
		/>
	</div>
	<div class="space-y-1">
		<p class="text block font-medium text-card-foreground">{m.habit_form_color_label()}</p>
		<ColorSelector bind:selectedColor />
	</div>

	<div class="space-y-2 rounded-lg border border-border p-3">
		<p class="text-sm font-medium text-card-foreground">{m.habit_schedule_label()}</p>
		<div role="radiogroup" aria-label={m.habit_schedule_label()} class="grid grid-cols-2 gap-2">
			<button
				type="button"
				role="radio"
				aria-checked={scheduleMode === 'daily'}
				onclick={() => selectScheduleMode('daily')}
				class="min-h-11 rounded-lg border px-2 text-sm font-medium transition-colors {scheduleMode ===
				'daily'
					? 'border-primary bg-primary/10 text-foreground'
					: 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}"
				>{m.habit_schedule_daily()}</button
			>
			<button
				type="button"
				role="radio"
				aria-checked={scheduleMode === 'weekly'}
				onclick={() => selectScheduleMode('weekly')}
				class="min-h-11 rounded-lg border px-2 text-sm font-medium transition-colors {scheduleMode ===
				'weekly'
					? 'border-primary bg-primary/10 text-foreground'
					: 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}"
				>{m.habit_schedule_days()}</button
			>
			<button
				type="button"
				role="radio"
				aria-checked={scheduleMode === 'weeklyQuota'}
				onclick={() => selectScheduleMode('weeklyQuota')}
				class="min-h-11 rounded-lg border px-2 text-sm font-medium transition-colors {scheduleMode ===
				'weeklyQuota'
					? 'border-primary bg-primary/10 text-foreground'
					: 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}"
				>{m.habit_schedule_quota()}</button
			>
			<button
				type="button"
				role="radio"
				aria-checked={scheduleMode === 'monthly'}
				onclick={() => selectScheduleMode('monthly')}
				class="min-h-11 rounded-lg border px-2 text-sm font-medium transition-colors {scheduleMode ===
				'monthly'
					? 'border-primary bg-primary/10 text-foreground'
					: 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}"
				>{m.habit_schedule_monthly()}</button
			>
		</div>

		{#if scheduleMode === 'weekly'}
			<div class="grid grid-cols-7 gap-1" role="group" aria-label={m.habit_schedule_days()}>
				{#each [1, 2, 3, 4, 5, 6, 7] as iso (iso)}
					<button
						type="button"
						aria-pressed={scheduleDays.includes(iso)}
						aria-label={weekdayName(iso, 'long')}
						onclick={() => toggleScheduleDay(iso)}
						class="flex h-11 items-center justify-center rounded-lg border text-xs font-semibold uppercase transition-colors {scheduleDays.includes(
							iso
						)
							? 'border-primary bg-primary text-primary-foreground'
							: 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}"
					>
						{weekdayName(iso, 'narrow')}
					</button>
				{/each}
			</div>
			<p class="text-xs text-muted-foreground">{m.habit_schedule_days_hint()}</p>
		{:else if scheduleMode === 'weeklyQuota'}
			<HabitGoalInput
				label={m.habit_schedule_quota_hint({ count: scheduleCount })}
				value={scheduleCount}
				min={1}
				max={7}
				color={selectedColor}
				onValueChange={(val) => (scheduleCount = val)}
			/>
		{:else if scheduleMode === 'monthly'}
			<div class="flex items-center gap-2">
				<label for="habit-month-day" class="text-xs text-muted-foreground"
					>{m.habit_schedule_monthly_day_label()}</label
				>
				<select
					id="habit-month-day"
					bind:value={scheduleDay}
					class="h-11 rounded-md border border-border bg-background px-2 text-sm text-foreground"
				>
					{#each Array.from({ length: 31 }, (_, i) => i + 1) as n (n)}
						<option value={n}>{n}</option>
					{/each}
					<option value={-1}>{m.habit_schedule_last_day()}</option>
				</select>
			</div>
			<div class="space-y-1">
				<div class="flex items-center justify-between gap-2">
					<p class="text-xs text-muted-foreground">{m.habit_schedule_months_label()}</p>
					<button
						type="button"
						onclick={applyQuarterStarts}
						class="min-h-8 text-xs font-medium text-primary underline-offset-2 hover:underline"
						>{m.habit_schedule_quarter_starts()}</button
					>
				</div>
				<div
					class="grid grid-cols-6 gap-1"
					role="group"
					aria-label={m.habit_schedule_months_label()}
				>
					{#each Array.from({ length: 12 }, (_, i) => i + 1) as month (month)}
						<button
							type="button"
							aria-pressed={scheduleMonths.includes(month)}
							onclick={() => toggleMonth(month)}
							class="h-11 rounded-lg border text-[11px] font-medium transition-colors {scheduleMonths.includes(
								month
							)
								? 'border-primary bg-primary/10 text-foreground'
								: 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}"
						>
							{monthName(month)}
						</button>
					{/each}
				</div>
				<p class="text-xs text-muted-foreground">
					{scheduleMonths.length === 0 ? m.habit_schedule_all_months() : ''}
				</p>
			</div>
		{/if}
	</div>

	<HabitGoalInput
		label={m.habit_form_daily_goal_label()}
		value={dailyCompletionGoal}
		min={1}
		max={10}
		color={selectedColor}
		onValueChange={(val) => (dailyCompletionGoal = val)}
	/>
	<div class="space-y-2 rounded-lg border border-border p-3">
		<div class="flex min-h-11 items-center justify-between gap-3">
			<div class="flex items-center gap-2">
				{#if reminderEnabled}
					<Bell class="h-4 w-4 text-amber-500" />
				{:else}
					<BellOff class="h-4 w-4 text-muted-foreground" />
				{/if}
				<span class="text-sm font-medium text-card-foreground">{m.habit_form_reminder_label()}</span
				>
			</div>
			<button
				type="button"
				role="switch"
				aria-label={m.habit_form_reminder_label()}
				aria-checked={reminderEnabled}
				onclick={() => (reminderEnabled = !reminderEnabled)}
				class="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none {reminderEnabled
					? 'bg-amber-500'
					: 'bg-muted-foreground/30'}"
			>
				<span
					class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out {reminderEnabled
						? 'translate-x-5'
						: 'translate-x-0'}"
				></span>
			</button>
		</div>
		{#if reminderEnabled}
			<div class="flex items-center gap-2">
				<label for="habit-reminder-time" class="text-xs text-muted-foreground"
					>{m.habit_form_reminder_time_label()}</label
				>
				<input
					id="habit-reminder-time"
					type="time"
					bind:value={reminderTime}
					class="h-11 rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
				/>
				<span class="text-xs text-muted-foreground">{reminderHint}</span>
			</div>
		{/if}
	</div>

	<div class="space-y-1">
		<p class="text block font-medium text-card-foreground">{m.habit_form_icon_label()}</p>
		<IconSelector bind:selectedIcon onSelectIcon={handleIconSelect} />
	</div>

	<div class="pt-3">
		<Button
			variant="default"
			type="submit"
			class="h-10 w-full bg-primary text-base font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
			>{isEditing ? m.habit_form_save_changes() : m.habit_form_create_habit()}</Button
		>
	</div>
</form>
