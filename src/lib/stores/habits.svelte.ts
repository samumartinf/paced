import type { HabitsRecord as Habit, HabitCompletionsRecord as HabitCompletion } from '$lib/types';
import { toast } from 'svelte-sonner';
import { pb } from '$lib/pocketbase';
import { getUser } from '$lib/stores/auth-pocketbase.svelte';

let internalHabits = $state<Habit[]>([]);
let internalCompletionsMap = $state<Record<string, HabitCompletion[]>>({});
let internalIsLoading = $state(false);
let internalIsInitialLoading = $state(false);
let internalError = $state<string | null>(null);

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
	return error instanceof TypeError && 
		 (error.message.includes('Failed to fetch') || 
		  error.message.includes('Network request failed') ||
		  error.message.includes('fetch'));
}

// Helper function to show appropriate error message
function handleError(error: any, action: string) {
	if (isOfflineError(error)) {
		toast.error(`Can't ${action} while offline`, {
			description: 'Please check your internet connection and try again.',
			duration: 4000
		});
	} else {
		const message = error instanceof Error ? error.message : 'An unexpected error occurred';
		toast.error(`Failed to ${action}`, {
			description: message,
			duration: 4000
		});
	}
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

			console.log('Fetching habits...');
			// Fetch habits from PocketBase
			const habitsResult = await pb.collection('habits').getList<Habit>(1, 50, {
				filter: `userId = "${user.id}"`,
				sort: '-createdAt'
			});
			const fetchedHabits = habitsResult.items;
			console.log('Fetched habits:', fetchedHabits);

			if (!fetchedHabits || !Array.isArray(fetchedHabits)) {
				throw new Error('Invalid habits response format');
			}

			internalHabits = fetchedHabits;

			// Fetch completions for each habit and build map
			console.log('Fetching completions for each habit...');
			const completionsMap: Record<string, HabitCompletion[]> = {};

			await Promise.all(
				fetchedHabits.map(async (habit) => {
					console.log(`Fetching completions for habit: ${habit.id}`);
					try {
						const completionsResult = await pb.collection('habit_completions').getList(1, 1000, {
							filter: `habitId = "${habit.id}" && userId = "${user.id}"`,
							sort: '-createdAt'
						});
						const habitCompletions = completionsResult.items;
						console.log(`Completions for habit ${habit.id}:`, habitCompletions);
						completionsMap[habit.id] = habitCompletions || [];
					} catch (err) {
						console.error(`Error fetching completions for habit ${habit.id}:`, err);
						completionsMap[habit.id] = [];
					}
				})
			);

			console.log('All completions map:', completionsMap);
			internalCompletionsMap = completionsMap;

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
				"name": habitData.name,
				"description": habitData.description,
				"icon": habitData.icon,
				"color": habitData.color,
				"archived": habitData.archived,
				"orderIndex": habitData.orderIndex,
				"isInverse": habitData.isInverse,
				"dailyCompletionGoal": habitData.dailyCompletionGoal,
				"weeklyCompletionGoal": habitData.weeklyCompletionGoal,
				"startDate": habitData.startDate,
				"endDate": habitData.endDate,
				"streak": habitData.streak,
				"lastCompletedAt": habitData.lastCompletedAt,
				"userId": user.id
			};

			const newHabit = await pb.collection('habits').create<Habit>(createHabitData);

			// Optimistically update UI
			internalHabits = [...internalHabits, newHabit];
			internalCompletionsMap = { ...internalCompletionsMap, [newHabit.id]: [] }; // Add empty completions for new habit
			return newHabit;
		} catch (err) {
			console.error('Failed to create habit:', err);
			handleError(err, 'create habit');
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

			// Update habit in PocketBase
			const habit = await pb.collection('habits').update<Habit>(updatedHabit.id, updatedHabit);
			internalHabits = internalHabits.map((h) => (h.id === habit.id ? habit : h));
			return habit;
		} catch (err) {
			console.error('Failed to update habit:', err);
			handleError(err, 'update habit');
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

			await pb.collection('habits').delete(habitId);

			// Remove habit and its completions
			internalHabits = internalHabits.filter((h) => h.id !== habitId);
			const { [habitId]: _, ...remainingCompletions } = internalCompletionsMap;
			internalCompletionsMap = remainingCompletions;
		} catch (err) {
			console.error('Failed to delete habit:', err);
			handleError(err, 'delete habit');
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

			const habitCompletions = internalCompletionsMap[habitId] || [];

			// Convert both dates to YYYY-MM-DD format for comparison
			const targetDateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
			const completionsToDelete = habitCompletions.filter((c) => {
				if (!c.localDate) return false;
				const completionDate = new Date(c.localDate);
				const completionDateStr = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;
				return completionDateStr === targetDateStr;
			});

			// Delete from backend and update map
			for (const completion of completionsToDelete) {
				try {
					await pb.collection('habit_completions').delete(completion.id);

					// Update the completions map
					internalCompletionsMap = {
						...internalCompletionsMap,
						[habitId]: internalCompletionsMap[habitId].filter((c) => c.id !== completion.id)
					};
				} catch (err) {
					console.error(`Error deleting completion ${completion.id}:`, err);
					handleError(err, 'delete completion');
					return false;
				}
			}
			console.log('Deleted daily completions for habit:', habitId, 'on date:', date);
			return true;
		} catch (err) {
			console.error('Failed to delete daily completions:', err);
			handleError(err, 'delete daily completions');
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

			const habitCompletions = internalCompletionsMap[habitId] || [];
			const todayString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
			const todayCompletions = habitCompletions.filter((c) => {
				if (!c.localDate) return false;
				const completionDate = new Date(c.localDate);
				const completionDateString = `${completionDate.getFullYear()}-${String(completionDate.getMonth() + 1).padStart(2, '0')}-${String(completionDate.getDate()).padStart(2, '0')}`;
				return completionDateString === todayString;
			});

			if (habit.dailyCompletionGoal && todayCompletions.length >= habit.dailyCompletionGoal) {
				// Delete daily completions
				await habitsActions.deleteDailyCompletions(habitId, date);
			}

			// Send the date in YYYY-MM-DD format to match server expectations
			const dateString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
			const completion = await habitsActions.createCompletion(habitId, dateString);

			return completion;
		} catch (err) {
			console.error('Failed to handle completion:', err);
			handleError(err, 'handle completion');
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

			const completionData= {
				"completedAt": date,
				"localDate": date,
				"completionCount": 1,
				"timezoneOffsetInMinutes": 0,
				"habitId": habitId,
				"userId": user.id
			};
			const newCompletion = await pb.collection('habit_completions').create(completionData);

			// Update completions map for the specific habit
			internalCompletionsMap = {
				...internalCompletionsMap,
				[habitId]: [...(internalCompletionsMap[habitId] || []), newCompletion]
			};

			return newCompletion;
		} catch (err) {
			console.error('Failed to create completion:', err);
			handleError(err, 'create completion');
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

			await pb.collection('habit_completions').delete(completionId);

			// Update completions map
			if (internalCompletionsMap[habitId]) {
				internalCompletionsMap = {
					...internalCompletionsMap,
					[habitId]: internalCompletionsMap[habitId].filter((c) => c.id !== completionId)
				};
				console.log(`Updated completions for habit ${habitId}`);
			} else {
				console.warn(`Habit with ID ${habitId} not found in completions map`);
			}
		} catch (err) {
			console.error(`Error deleting completion ${completionId}:`, err);
			handleError(err, 'delete completion');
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
					updatedHabits.map(habit =>
						pb.collection('habits').update(habit.id, {
							orderIndex: habit.orderIndex
						})
					)
				);
			} catch (err) {
				// Rollback on error
				internalHabits = previousHabits;
				throw err;
			}
		} catch (err) {
			console.error('Failed to update habit orders:', err);
			handleError(err, 'reorder habits');
			throw err;
		} finally {
			internalIsLoading = false;
		}
	}
};
