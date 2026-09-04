<script lang="ts">
	import { Calendar as CalendarPrimitive } from "bits-ui";
	import * as Calendar from "$lib/components/ui/calendar/index.js";
	import { cn } from "$lib/utils.js";
	import { getColorRGB } from "$lib/utils/utils";
	import type { HabitCompletionsRecord as HabitCompletion, HabitsRecord as Habit } from '$lib/types';
	import type { DateValue } from '@internationalized/date';
	import { getLocale } from "$lib/paraglide/runtime";

	let {
		habit,
		completions,
		value = $bindable(),
		placeholder = $bindable(),
		class: className
	}: {
		habit: Habit;
		completions: HabitCompletion[];
		value?: DateValue;
		placeholder?: DateValue;
		class?: string;
	} = $props();


	// Helper function to get completion count for a specific date
	function getCompletionCountForDate(date: DateValue): number {
		if (!completions || !Array.isArray(completions)) return 0;
		
		const dateString = `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
		return completions
			.filter((completion: HabitCompletion) => {
				if (!completion.localDate) return false;
				
				// Use the same approach as the modal to avoid timezone issues
				const completionDate = new Date(completion.localDate);
				const completionDateString = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;
				
				return completionDateString === dateString;
			})
			.reduce((sum, completion: HabitCompletion) => {
				return sum + (completion.completionCount || 1);
			}, 0);
	}

	// Helper function to generate completion dots
	function generateCompletionDots(count: number): number {
		const maxDots = 4; // Maximum number of dots to show
		return Math.min(count, maxDots);
	}


	// Check if a date is selected
	function isDateSelected(date: DateValue): boolean {
		if (!value) return false;
		return date.year === value.year && date.month === value.month && date.day === value.day;
	}
</script>

<CalendarPrimitive.Root
	bind:value
	bind:placeholder
	weekdayFormat="short"
	type="single"
	class={cn("p-3 w-full", className)}
	locale={getLocale()}
>
	{#snippet children({ months, weekdays })}
		<Calendar.Header class="flex items-center justify-between">
			<Calendar.PrevButton class="rounded-full p-2 hover:bg-muted/50 transition-colors" />
			<Calendar.Heading class="text-center font-semibold text-card-foreground" />
			<Calendar.NextButton class="rounded-full p-2 hover:bg-muted/50 transition-colors" />
		</Calendar.Header>
		<Calendar.Months class="mt-4 flex justify-center">
			{#each months as month (month)}
				<Calendar.Grid class="w-full">
					<Calendar.GridHead>
						<Calendar.GridRow class="flex w-full">
							{#each weekdays as weekday (weekday)}
								<Calendar.HeadCell class="flex-1 text-center text-sm font-medium text-muted-foreground">
									{weekday.slice(0, 2)}
								</Calendar.HeadCell>
							{/each}
						</Calendar.GridRow>
					</Calendar.GridHead>
					<Calendar.GridBody>
						{#each month.weeks as weekDates (weekDates)}
							<Calendar.GridRow class="mt-2 w-full">
								{#each weekDates as date (date)}
									<Calendar.Cell {date} month={month.value} class="flex-1">
										{@const completionCount = getCompletionCountForDate(date)}
										{@const dots = generateCompletionDots(completionCount)}
										{@const isSelected = isDateSelected(date)}
										
										<Calendar.Day 
											class="relative hover:bg-muted/50 hover:text-accent-foreground transition-colors w-full h-9 flex items-center justify-center rounded-md {isSelected ? 'bg-transparent' : ''}"
										>
											<!-- Date number -->
											<span class="relative z-10 {isSelected ? 'font-semibold' : ''}">
												{date.day}
											</span>
											
											<!-- Completion dots -->
											{#if completionCount > 0}
												<div class="absolute bottom-0.5 left-1/2 transform -translate-x-1/2 flex gap-0.5 justify-center z-20">
													{#each Array(dots).fill(0) as _, i (i)}
														<span
															class="w-1 h-1 rounded-full shadow-sm"
															style="background-color: {getColorRGB(habit.color)}"
														>
														</span>
													{/each}
													{#if completionCount > 4}
														<span class="text-[6px] leading-none ml-0.5 font-bold" style="color: {getColorRGB(habit.color)}">+</span>
													{/if}
												</div>
											{/if}
											
											<!-- Custom selected state styling -->
											{#if isSelected}
												<div class="absolute inset-0 rounded-md border-2 border-primary/40 bg-primary/10 pointer-events-none z-0"></div>
											{/if}
										</Calendar.Day>
									</Calendar.Cell>
								{/each}
							</Calendar.GridRow>
						{/each}
					</Calendar.GridBody>
				</Calendar.Grid>
			{/each}
		</Calendar.Months>
	{/snippet}
</CalendarPrimitive.Root>