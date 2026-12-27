<script lang="ts">
	import HabitIcon from './HabitIcon.svelte';
	import QuotaRing from './QuotaRing.svelte';
	import QuotaPill from './QuotaPill.svelte';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import { getColorRGB } from '$lib/utils/utils';
	import { onColorTextRgb } from '$lib/utils/habit-colors';
	import { prefersReducedMotion, vibrate } from '$lib/utils/motion';
	import {
		countCompletionsOnDate,
		dateFromKey,
		dayKeyDiff,
		isDueOn,
		isQuotaHabit,
		quotaProgress,
		stateForUnits,
		toLocalDateKey,
		unitTintAlpha,
		withAlpha,
		type WeekDayState
	} from '$lib/utils/habit-progress';
	import type {
		HabitsRecord as Habit,
		HabitCompletionsRecord as HabitCompletion
	} from '$lib/types';
	import { getLocale } from '$lib/paraglide/runtime';
	import * as m from '$lib/paraglide/messages';

	const props: {
		habits: Habit[];
		completions: Record<string, HabitCompletion[]>;
		/** Seven local `YYYY-MM-DD` keys, oldest first, ending on the selected day */
		days: string[];
		selectedKey: string;
		/** A column header was tapped — select that day */
		onselectday: (key: string) => void;
	} = $props();

	const todayKey = toLocalDateKey(new Date());

	// Optimistic units per habit|day for the tap in flight
	let optimistic = $state<Record<string, number>>({});
	let busy = $state<string | null>(null);

	function unitsFor(habit: Habit, day: string): number {
		const key = `${habit.id}|${day}`;
		return optimistic[key] ?? countCompletionsOnDate(props.completions[habit.id] ?? [], day);
	}

	function stateLabel(state: WeekDayState): string {
		if (state === 'done') return m.habits_state_done();
		if (state === 'partial') return m.habits_state_partial();
		if (state === 'off') return m.habits_state_off();
		return m.habits_state_missed();
	}

	function fmtDate(day: string, options: Intl.DateTimeFormatOptions): string {
		const d = dateFromKey(day);
		if (!d) return day;
		const locale = getLocale() || 'en';
		try {
			return new Intl.DateTimeFormat(locale, options).format(d);
		} catch {
			return new Intl.DateTimeFormat('en-GB', options).format(d);
		}
	}

	function dayNumber(day: string): string {
		return String(dateFromKey(day)?.getDate() ?? '');
	}

	function weekday(day: string): string {
		return fmtDate(day, { weekday: 'short' });
	}

	// Tap a cell: one unit (partial → next segment, done → clear the day)
	async function toggleCell(habit: Habit, day: string) {
		const key = `${habit.id}|${day}`;
		if (busy === key) return;
		const date = dateFromKey(day);
		if (!date) return;

		const goal = Math.max(1, habit.dailyCompletionGoal || 1);
		const count = unitsFor(habit, day);
		const wasDone = count >= goal;

		busy = key;
		vibrate(10);
		optimistic = { ...optimistic, [key]: wasDone ? 0 : Math.min(goal, count + 1) };

		try {
			if (!wasDone) {
				await habitsActions.handleCompletion(habit.id, date);
			} else {
				await habitsActions.deleteDailyCompletions(habit.id, date);
			}
		} catch (err) {
			console.error('Failed to toggle habit cell:', err);
		} finally {
			const next = { ...optimistic };
			delete next[key];
			optimistic = next;
			busy = null;
		}
	}

	// When the window moves (a day is picked), the columns glide in the
	// direction of travel instead of snapping.
	let lastKey = $state('');
	let shift = $state(0);
	let gliding = $state(false);
	let raf = 0;
	// One column: cell track (1.625rem) + gap (0.25rem) on phones
	let columnPx = 30;

	$effect(() => {
		const key = props.days[props.days.length - 1] ?? '';
		if (!key) return;
		if (lastKey && key !== lastKey) {
			const delta = dayKeyDiff(lastKey, key) ?? 0;
			lastKey = key;
			if (delta === 0 || prefersReducedMotion()) {
				shift = 0;
				gliding = false;
				return;
			}
			cancelAnimationFrame(raf);
			gliding = false;
			shift = Math.sign(delta) * Math.min(Math.abs(delta), 3) * columnPx;
			raf = requestAnimationFrame(() => {
				gliding = true;
				shift = 0;
			});
		} else {
			lastKey = key;
		}
	});
</script>

<div class="h-full overflow-hidden">
	<div
		class="scrollbar-hide mx-auto h-full max-w-4xl overflow-y-scroll px-1 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-1 sm:px-4"
	>
		<div class="overflow-hidden">
			<div
				data-week-matrix
				class="will-change-transform"
				style="transform: translateX({shift}px); transition: {gliding
					? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'
					: 'none'}"
			>
				<!-- One card, like the habit cards: the header row and the habit rows
				     share the same grid template so the square cells sit under their day. -->
				<div class="overflow-hidden rounded-2xl border border-border/50 bg-card shadow-sm">
					<!-- Day headers (tap a column to end the window on that day) -->
					<div
						class="grid grid-cols-[minmax(0,1fr)_repeat(7,1.625rem)] items-center gap-x-1 border-b border-border/40 px-3 pb-2 pt-2.5 sm:grid-cols-[minmax(0,1fr)_repeat(7,2rem)] sm:gap-x-2 sm:px-4"
					>
						<span aria-hidden="true"></span>
						{#each props.days as day (day)}
							{@const selected = day === props.selectedKey}
							<button
								type="button"
								onclick={() => props.onselectday(day)}
								aria-pressed={selected}
								aria-label={m.habits_select_day({
									date: fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })
								})}
								class="flex flex-col items-center rounded-lg py-1 leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring {selected
									? 'bg-primary/10 text-foreground'
									: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
							>
								<span class="text-[10px] font-medium uppercase tracking-wide"
									>{weekday(day).slice(0, 2)}</span
								>
								<span
									class="text-[11px] font-semibold tabular-nums {day === todayKey
										? 'text-primary'
										: ''}">{dayNumber(day)}</span
								>
							</button>
						{/each}
					</div>

					<!-- Habit rows: name, then one square per day -->
					{#each props.habits as habit (habit.id)}
						{@const habitRgb = getColorRGB(habit.color)}
						{@const onHabitText = onColorTextRgb(habitRgb)}
						{@const rowGoal = Math.max(1, habit.dailyCompletionGoal || 1)}
						{@const rowDone = unitsFor(habit, props.selectedKey) >= rowGoal}
						{@const rowQuota = isQuotaHabit(habit)
							? quotaProgress(habit, props.completions[habit.id] ?? [], props.selectedKey)
							: null}
						{@const quotaLabel = rowQuota
							? m.habits_quota_aria({ done: rowQuota.done, goal: rowQuota.goal })
							: ''}
						<div
							data-habit-week-row={habit.id}
							class="grid grid-cols-[minmax(0,1fr)_repeat(7,1.625rem)] items-center gap-x-1 border-b border-border/40 px-3 py-2.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_repeat(7,2rem)] sm:gap-x-2 sm:px-4"
						>
							<div class="flex min-w-0 items-center gap-2 pr-2">
								<!-- Tap the icon to log one unit for the selected day -->
								{#if rowQuota}
									<button
										type="button"
										onclick={() => toggleCell(habit, props.selectedKey)}
										aria-label={m.habits_log_day_aria({
											name: habit.name,
											date: fmtDate(props.selectedKey, {
												weekday: 'short',
												day: 'numeric',
												month: 'short'
											})
										})}
										title={quotaLabel}
										class="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all active:scale-90"
									>
										<QuotaRing
											done={rowQuota.done}
											goal={rowQuota.goal}
											color={habitRgb}
											size={28}
											stroke={2.5}
											label={quotaLabel}
										>
											<span
												class="flex h-[21px] w-[21px] items-center justify-center rounded-full {rowQuota.done >=
												rowQuota.goal
													? onHabitText
													: 'bg-muted text-muted-foreground'}"
												style={rowQuota.done >= rowQuota.goal
													? `background-color: ${habitRgb}`
													: ''}
											>
												<HabitIcon icon={habit.icon || 'activity'} size="sm" />
											</span>
										</QuotaRing>
									</button>
								{:else}
									<button
										type="button"
										onclick={() => toggleCell(habit, props.selectedKey)}
										aria-label={m.habits_log_day_aria({
											name: habit.name,
											date: fmtDate(props.selectedKey, {
												weekday: 'short',
												day: 'numeric',
												month: 'short'
											})
										})}
										title={m.habits_log_day_aria({
											name: habit.name,
											date: fmtDate(props.selectedKey, {
												weekday: 'short',
												day: 'numeric',
												month: 'short'
											})
										})}
										class="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-all active:scale-90 {rowDone
											? `${onHabitText} shadow-sm hover:brightness-110`
											: 'bg-muted text-muted-foreground hover:bg-muted-foreground/20 hover:text-foreground'}"
										style={rowDone ? `background-color: ${habitRgb}` : ''}
									>
										<HabitIcon icon={habit.icon || 'activity'} size="sm" />
									</button>
								{/if}
								<span class="truncate text-sm font-medium text-card-foreground">{habit.name}</span>
								{#if rowQuota}
									<QuotaPill
										done={rowQuota.done}
										goal={rowQuota.goal}
										color={habitRgb}
										label={quotaLabel}
									/>
								{/if}
							</div>

							{#each props.days as day (day)}
								{@const goal = Math.max(1, habit.dailyCompletionGoal || 1)}
								{@const units = unitsFor(habit, day)}
								{@const off = !isQuotaHabit(habit) && !isDueOn(habit, day) && units === 0}
								{@const state: WeekDayState = off ? 'off' : stateForUnits(units, goal)}
								<button
									type="button"
									onclick={() => toggleCell(habit, day)}
									aria-pressed={state === 'done'}
									aria-label={m.habits_week_cell_aria({
										name: habit.name,
										date: fmtDate(day, { weekday: 'short', day: 'numeric', month: 'short' }),
										state: stateLabel(state)
									})}
									data-week-cell={`${habit.id}|${day}`}
									data-state={state}
									class="aspect-square w-full rounded-[7px] transition-[scale] duration-150 hover:outline-2 hover:outline-offset-1 hover:outline-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring active:scale-90 {state ===
									'missed'
										? 'bg-zinc-200 dark:bg-zinc-700'
										: state === 'off'
											? 'border border-dashed border-border/70 bg-transparent'
											: ''}"
									style={units > 0
										? `background-color: ${withAlpha(habitRgb, unitTintAlpha(units, goal))}${
												state === 'done'
													? '; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18)'
													: ''
											}`
										: ''}
								></button>
							{/each}
						</div>
					{/each}
				</div>
			</div>
		</div>
	</div>
</div>
