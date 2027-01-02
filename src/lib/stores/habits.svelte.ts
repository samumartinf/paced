import type { HabitsRecord as Habit, HabitCompletionsRecord as HabitCompletion } from '$lib/types';
import { toast } from 'svelte-sonner';
import { pb } from '$lib/pocketbase';
import { getUser } from '$lib/stores/auth-pocketbase.svelte';
import { dataLayer } from '$lib/db/data-layer';
import { liveQuery } from 'dexie';
import { db } from '$lib/db/schema';
import {
	scheduleAllHabitReminders,
	scheduleHabitReminder,
	cancelHabitReminder
} from '$lib/utils/notifications';
import {
	completionDateKey,
	countCompletionsOnDate,
	toLocalDateKey
} from '$lib/utils/habit-progress';
import { logger } from '$lib/utils/logger';
import * as m from '$lib/paraglide/messages';

let internalHabits = $state<Habit[]>([]);
let internalCompletionsMap = $state<Record<string, HabitCompletion[]>>({});
let internalIsLoading = $state(false);
let internalIsInitialLoading = $state(false);
let internalError = $state<string | null>(null);

// Subscribe to Dexie liveQuery for reactive UI updates when Dexie changes
// (from RT bridge, pullChanges, or local writes)
if (typeof indexedDB !== 'undefined') {
	liveQuery(() => db.habits.toArray()).subscribe({
		next: (habits) => {
			const uid = getUser()?.id;
			internalHabits = uid ? (habits as unknown as Habit[]).filter((h) => h.userId === uid) : [];
		},
		error: (err) => console.error('liveQuery error (habits):', err)
	});
	liveQuery(() => db.habitCompletions.toArray()).subscribe({
		next: (completions) => {
			const uid = getUser()?.id;
			const filtered = uid
				? (completions as unknown as HabitCompletion[]).filter((c) => c.userId === uid)
				: [];
			const map: Record<string, HabitCompletion[]> = {};
			for (const c of filtered) {
				const hc = c as unknown as HabitCompletion;
				const hid = hc.habitId;
				if (!hid) continue;
				if (!map[hid]) map[hid] = [];
				map[hid].push(hc);
			}
			internalCompletionsMap = map;
		},
		error: (err) => console.error('liveQuery error (completions):', err)
	});
}

// Create state for habits and completions
export function getHabits() {
	// Sort habits by orderIndex (ascending), then by createdAt (descending) for habits without orderIndex
	return [...internalHabits].sort((a, b) => {
		// If both have orderIndex, sort by orderIndex
		if (a.orderIndex !== undefined && b.orderIndex !== undefined) {
			return a.orderIndex - b.orderIndex;
		}
		// If only a has orderIndex, a comes first
		if (a.orderIndex !== undefined) return -1;
		// If only b has orderIndex, b comes first
		if (b.orderIndex !== undefined) return 1;
		// If neither has orderIndex, sort by createdAt (most recent first)
		return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
	});
}

export function getCompletions(): Record<string, HabitCompletion[]> {
	return internalCompletionsMap;
}

export function getHabitCompletions(habitId: string): HabitCompletion[] {
	return getCompletions()[habitId] || [];
}

export function getIsLoading() {
	return internalIsLoading;
}

export function getIsInitialLoading() {
	return internalIsInitialLoading;
}

export function getError() {
	return internalError;
}

// Helper function to check if error is due to being offline
function isOfflineError(error: any): boolean {
	return (
		error instanceof TypeError &&
		(error.message.includes('Failed to fetch') ||
			error.message.includes('Network request failed') ||
			error.message.includes('fetch'))
	);
}

// Helper function to show appropriate error message
function handleError(error: any, action: string) {
	if (isOfflineError(error)) {
		toast.error(m.offline_toast_title(), {
			description: m.offline_toast_description(),
			duration: 4000
		});
	} else {
		const message = error instanceof Error ? error.message : m.error_unexpected();
		toast.error(m.error_failed_action({ action }), {
			description: message,
			duration: 4000
		});
	}
}

/**
 * Put a completion record into the map by id.
 *
 * `completeHabit` increments an existing habit+day row (one record per day whose
 * `count` grows) instead of creating a new one, so the record it returns shares
 * its id with the stale snapshot already in the map. Appending it would count
 * the day twice (a row going 3 -> 4 would read as 7); replace by id instead.
 */
function upsertCompletion(habitId: string, completion: HabitCompletion): HabitCompletion[] {
	const list = internalCompletionsMap[habitId] || [];
	const index = list.findIndex((c) => c.id === completion.id);
	const next =
		index >= 0 ? list.map((c, i) => (i === index ? completion : c)) : [...list, completion];
	internalCompletionsMap = { ...internalCompletionsMap, [habitId]: next };
	return next;
}

// Actions to update the state and handle server communication
export const habitsActions = {
	// Fetch all habits and their completions
	fetchAll: async () => {
		try {
			internalIsLoading = true;
			internalIsInitialLoading = true;
			internalError = null;
			const user = getUser();
			if (!user?.id) {
				throw new Error('User not found');
			}

			logger.debug('Fetching habits from Dexie...');
			const fetchedHabits = await dataLayer.getHabits();
			logger.debug('Fetched habits:', fetchedHabits);

			if (!fetchedHabits || !Array.isArray(fetchedHabits)) {
				throw new Error('Invalid habits response format');
			}

			internalHabits = fetchedHabits as unknown as Habit[];

			// Fetch completions for each habit and build map
			logger.debug('Fetching completions for each habit...');
			const completionsMap: Record<string, HabitCompletion[]> = {};

			await Promise.all(
				fetchedHabits.map(async (habit) => {
					logger.debug(`Fetching completions for habit: ${habit.id}`);
					try {
						const habitCompletions = await dataLayer.getCompletions(habit.id);
						logger.debug(`Completions for habit ${habit.id}:`, habitCompletions);
						completionsMap[habit.id] = (habitCompletions || []) as unknown as HabitCompletion[];
					} catch (err) {
						console.error(`Error fetching completions for habit ${habit.id}:`, err);
						completionsMap[habit.id] = [];
					}
				})
			);

			logger.debug('All completions map:', completionsMap);
			internalCompletionsMap = completionsMap;

			// Keep the OS reminders in step with the habit list (daily reminders).
			void scheduleAllHabitReminders(internalHabits, completionsMap).catch((err) =>
				console.warn('Failed to schedule habit reminders:', err)
			);

			return { habits: fetchedHabits, completions: completionsMap };
		} catch (err) {
			console.error('Error in fetchAll:', err);
			const errorMessage = err instanceof Error ? err.message : 'Failed to fetch habits';
			internalError = errorMessage;
			throw err;
		} finally {
			internalIsLoading = false;
			internalIsInitialLoading = false;
		}
	},

	// Create a new habit
	createHabit: async (habitData: Habit) => {
		try {
			internalIsLoading = true;
			internalError = null;

			const user = getUser();
			if (!user?.id) {
				throw new Error('User not found');
			}
			const createHabitData = {
				name: habitData.name,
				description: habitData.description,
				icon: habitData.icon,
				color: habitData.color,
				archived: habitData.archived,
				orderIndex: habitData.orderIndex,
				isInverse: habitData.isInverse,
				dailyCompletionGoal: habitData.dailyCompletionGoal,
				weeklyCompletionGoal: habitData.weeklyCompletionGoal,
				schedule: habitData.schedule ?? null,
				startDate: habitData.startDate,
				endDate: habitData.endDate,
				streak: habitData.streak,
				lastCompletedAt: habitData.lastCompletedAt,
				reminderEnabled: habitData.reminderEnabled ?? false,
				reminderTime: habitData.reminderTime,
				reminderTimezone: habitData.reminderTimezone,
				userId: user.id
			};

			const newHabit = await dataLayer.createHabit(createHabitData);

			// Optimistically update UI
			internalHabits = [...internalHabits, newHabit as unknown as Habit];
			internalCompletionsMap = { ...internalCompletionsMap, [newHabit.id]: [] }; // Add empty completions for new habit

			void scheduleHabitReminder(newHabit as unknown as Habit).catch((err) =>
				console.warn('Failed to schedule habit reminder:', err)
			);
			return newHabit;
		} catch (err) {
			console.error('Failed to create habit:', err);
			handleError(err, m.error_action_create_habit());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Update an existing habit
	updateHabit: async (updatedHabit: Habit) => {
		try {
			internalIsLoading = true;
			internalError = null;

			const habit = await dataLayer.updateHabit(
				updatedHabit.id,
				updatedHabit as unknown as Record<string, unknown>
			);
			internalHabits = internalHabits.map((h) =>
				h.id === habit.id ? (habit as unknown as Habit) : h
			);

			void scheduleHabitReminder(
				habit as unknown as Habit,
				internalCompletionsMap[habit.id] || []
			).catch((err) => console.warn('Failed to schedule habit reminder:', err));
			return habit;
		} catch (err) {
			console.error('Failed to update habit:', err);
			handleError(err, m.error_action_update_habit());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Delete a habit
	deleteHabit: async (habitId: string) => {
		try {
			internalIsLoading = true;
			internalError = null;

			await dataLayer.deleteHabit(habitId);

			// Remove habit and its completions
			internalHabits = internalHabits.filter((h) => h.id !== habitId);
			const { [habitId]: _, ...remainingCompletions } = internalCompletionsMap;
			internalCompletionsMap = remainingCompletions;

			void cancelHabitReminder(habitId).catch((err) =>
				console.warn('Failed to cancel habit reminder:', err)
			);
		} catch (err) {
			console.error('Failed to delete habit:', err);
			handleError(err, m.error_action_delete_habit());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Delete daily completions
	deleteDailyCompletions: async (habitId: string, date: Date) => {
		try {
			internalIsLoading = true;
			internalError = null;

			const targetDateStr = toLocalDateKey(date);

			await dataLayer.deleteDailyCompletions(habitId, targetDateStr);

			// Update the completions map
			const habitCompletions = internalCompletionsMap[habitId] || [];
			internalCompletionsMap = {
				...internalCompletionsMap,
				[habitId]: habitCompletions.filter((c) => completionDateKey(c) !== targetDateStr)
			};
			const deletedHabit = internalHabits.find((h) => h.id === habitId);
			if (deletedHabit) {
				void scheduleHabitReminder(deletedHabit, internalCompletionsMap[habitId] || []).catch(
					(err) => console.warn('Failed to re-arm habit reminder:', err)
				);
			}
			return true;
		} catch (err) {
			console.error('Failed to delete daily completions:', err);
			handleError(err, m.error_action_delete_daily_completions());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Handle completion
	handleCompletion: async (habitId: string, date: Date) => {
		try {
			internalIsLoading = true;
			internalError = null;

			const habit = internalHabits.find((h) => h.id === habitId);
			if (!habit) {
				throw new Error('Habit not found');
			}

			const user = getUser();
			if (!user?.id) {
				throw new Error('User not found');
			}

			const habitCompletions = internalCompletionsMap[habitId] || [];
			const dateString = toLocalDateKey(date);
			// A day's progress is the sum of its completion units — a multi-goal habit
			// keeps one record per day and increments `count`, so counting records
			// (or reading only `completionCount`) never reaches the goal.
			const dayCount = countCompletionsOnDate(habitCompletions, dateString);

			if (habit.dailyCompletionGoal && dayCount >= habit.dailyCompletionGoal) {
				await dataLayer.deleteDailyCompletions(habitId, dateString);
				// Update completions map after deletion
				internalCompletionsMap = {
					...internalCompletionsMap,
					[habitId]: (internalCompletionsMap[habitId] || []).filter(
						(c) => completionDateKey(c) !== dateString
					)
				};
				void scheduleHabitReminder(habit, internalCompletionsMap[habitId]).catch((err) =>
					console.warn('Failed to re-arm habit reminder:', err)
				);
				return; // Un-did the completion — nothing more to do
			}

			const completion = await dataLayer.completeHabit(habitId, dateString, user.id);

			// Update completions map — replace existing record (multi-completion increments count on same record)
			const updatedCompletions = upsertCompletion(
				habitId,
				completion as unknown as HabitCompletion
			);

			// A weekly-quota habit stops reminding for the rest of the week once met
			void scheduleHabitReminder(habit, updatedCompletions).catch((err) =>
				console.warn('Failed to re-arm habit reminder:', err)
			);

			return completion;
		} catch (err) {
			console.error('Failed to handle completion:', err);
			handleError(err, m.error_action_handle_completion());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Create a new completion
	createCompletion: async (habitId: string, date: string) => {
		try {
			internalIsLoading = true;
			internalError = null;

			const user = getUser();
			if (!user?.id) {
				throw new Error('User not found');
			}

			const completion = await dataLayer.completeHabit(habitId, date, user.id);

			// Update completions map for the specific habit — by id: completeHabit
			// increments the day's existing row (count 3 -> 4) rather than adding
			// a second one, so appending the returned record would count the day
			// twice (the modal showed "6 of 4" after the third tap).
			upsertCompletion(habitId, completion as unknown as HabitCompletion);

			return completion;
		} catch (err) {
			console.error('Failed to create completion:', err);
			handleError(err, m.error_action_create_completion());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Delete a completion
	deleteCompletion: async (habitId: string, completionId: string) => {
		try {
			internalIsLoading = true;
			internalError = null;

			await dataLayer.deleteCompletion(completionId);

			// Update completions map
			if (internalCompletionsMap[habitId]) {
				internalCompletionsMap = {
					...internalCompletionsMap,
					[habitId]: internalCompletionsMap[habitId].filter((c) => c.id !== completionId)
				};
				logger.debug(`Updated completions for habit ${habitId}`);
			} else {
				console.warn(`Habit with ID ${habitId} not found in completions map`);
			}
		} catch (err) {
			console.error(`Error deleting completion ${completionId}:`, err);
			handleError(err, m.error_action_delete_completion());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	},

	// Update multiple habits' order indices
	updateHabitOrders: async (updatedHabits: Habit[]) => {
		try {
			internalIsLoading = true;
			internalError = null;

			// Optimistically update the UI
			const previousHabits = [...internalHabits];
			internalHabits = updatedHabits;

			// Update each habit in the database
			try {
				await Promise.all(
					updatedHabits.map((habit) =>
						dataLayer.updateHabit(habit.id, { orderIndex: habit.orderIndex })
					)
				);
			} catch (err) {
				// Rollback on error
				internalHabits = previousHabits;
				throw err;
			}
		} catch (err) {
			console.error('Failed to update habit orders:', err);
			handleError(err, m.error_action_reorder_habits());
			throw err;
		} finally {
			internalIsLoading = false;
		}
	}
};
