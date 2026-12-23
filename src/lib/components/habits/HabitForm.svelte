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
				<span class="text-xs text-muted-foreground">{m.habit_form_reminder_every_day()}</span>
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
