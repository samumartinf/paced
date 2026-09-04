import { describe, it, expect, vi, beforeEach } from 'vitest';
import { habitsActions, getHabits, getCompletions, getIsLoading } from './habits.svelte';
import type { HabitsRecord as Habit, HabitCompletionsRecord as HabitCompletion } from '$lib/types';

// Use vi.hoisted() so mockPB is available when vi.mock factories are hoisted
const { mockPB } = vi.hoisted(() => ({
	mockPB: {
		collection: vi.fn().mockReturnValue({
			getList: vi.fn(),
			create: vi.fn(),
			update: vi.fn(),
			delete: vi.fn()
		}),
		authStore: {
			record: { id: 'test-user-id' }
		}
	}
}));

vi.mock('$lib/pocketbase', () => ({
	pb: mockPB
}));

// Mock toast
vi.mock('svelte-sonner', () => ({
	toast: {
		error: vi.fn(),
		success: vi.fn()
	}
}));

// Mock auth store to return a valid user (needed by fetchAll and createHabit)
vi.mock('$lib/stores/auth-pocketbase.svelte', () => ({
	getUser: () => ({ id: 'test-user-id' }),
	getIsLoading: () => false,
	getIsAuthenticated: () => true
}));

describe('Habits Store', () => {
	const mockHabit: Habit = {
		id: 'habit-1',
		name: 'Test Habit',
		icon: 'Dumbbell',
		color: 'emerald',
		dailyCompletionGoal: 1,
		userId: 'test-user-id',
		createdAt: '2024-12-25 10:00:00.000Z',
		updatedAt: '2024-12-25 10:00:00.000Z'
	};

	const mockHabit2: Habit = {
		id: 'habit-2',
		name: 'Second Habit',
		icon: 'Book',
		color: 'blue',
		dailyCompletionGoal: 1,
		userId: 'test-user-id',
		createdAt: '2024-12-26 10:00:00.000Z',
		updatedAt: '2024-12-26 10:00:00.000Z'
	};

	const mockCompletion: HabitCompletion = {
		id: 'comp-1',
		habitId: 'habit-1',
		userId: 'test-user-id',
		completedAt: '2024-12-25',
		localDate: '2024-12-25',
		completionCount: 1,
		createdAt: '2024-12-25 10:00:00.000Z',
		updatedAt: '2024-12-25 10:00:00.000Z'
	};

	beforeEach(() => {
		vi.clearAllMocks();
		// Restore default mockPB.collection after clearAllMocks
		mockPB.collection.mockReturnValue({
			getList: vi.fn(),
			create: vi.fn(),
			update: vi.fn(),
			delete: vi.fn()
		});
	});

	describe('fetchAll', () => {
		it('fetches habits and completions, populates getHabits() and getCompletions()', async () => {
			const mockHabitsResponse = { items: [mockHabit] };
			const mockCompletionsResponse = { items: [mockCompletion] };

			mockPB.collection.mockImplementation((collectionName: string) => ({
				getList: vi.fn().mockResolvedValue(
					collectionName === 'habits' ? mockHabitsResponse : mockCompletionsResponse
				),
				create: vi.fn(),
				update: vi.fn(),
				delete: vi.fn()
			}));

			const result = await habitsActions.fetchAll();

			expect(result).toEqual({
				habits: [mockHabit],
				completions: { 'habit-1': [mockCompletion] }
			});
			expect(getHabits()).toEqual([mockHabit]);
			expect(getCompletions()).toEqual({ 'habit-1': [mockCompletion] });
		});

		it('handles errors gracefully', async () => {
			const error = new Error('Network error');
			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockRejectedValue(error),
				create: vi.fn(),
				update: vi.fn(),
				delete: vi.fn()
			});

			await expect(habitsActions.fetchAll()).rejects.toThrow('Network error');
		});

		it('sets loading states correctly', async () => {
			let loadingDuringFetch = false;

			mockPB.collection.mockReturnValue({
				getList: vi.fn().mockImplementation(async () => {
					loadingDuringFetch = getIsLoading();
					return { items: [] };
				}),
				create: vi.fn(),
				update: vi.fn(),
				delete: vi.fn()
			});

			await habitsActions.fetchAll();

			expect(loadingDuringFetch).toBe(true);
			expect(getIsLoading()).toBe(false);
		});
	});

	describe('createHabit', () => {
		it('creates habit and adds to internal state', async () => {
			const newHabitData: Habit = {
				...mockHabit,
				id: 'new-habit-id',
				name: 'New Habit'
			};

			mockPB.collection.mockReturnValue({
				create: vi.fn().mockResolvedValue(newHabitData),
				getList: vi.fn(),
				update: vi.fn(),
				delete: vi.fn()
			});

			const result = await habitsActions.createHabit(newHabitData);

			expect(result).toEqual(newHabitData);
			expect(mockPB.collection).toHaveBeenCalledWith('habits');
			expect(mockPB.collection('habits').create).toHaveBeenCalledWith(
				expect.objectContaining({
					name: 'New Habit',
					icon: 'Dumbbell',
					color: 'emerald'
				})
			);
			expect(getHabits()).toContainEqual(newHabitData);
			expect(getCompletions()['new-habit-id']).toEqual([]);
		});

		it('handles errors', async () => {
			const error = new Error('Create failed');
			mockPB.collection.mockReturnValue({
				create: vi.fn().mockRejectedValue(error),
				getList: vi.fn(),
				update: vi.fn(),
				delete: vi.fn()
			});

			await expect(habitsActions.createHabit(mockHabit)).rejects.toThrow('Create failed');
		});
	});

	describe('getHabits() sorting', () => {
		it('sorts: habits with orderIndex come before those without', async () => {
			const habitWithIndex: Habit = { ...mockHabit, id: 'h1', orderIndex: 0 };
			const habitWithoutIndex: Habit = { ...mockHabit2, id: 'h2', orderIndex: undefined };

			// Non-sorted: without-index first
			const habitsResponse = { items: [habitWithoutIndex, habitWithIndex] };

			mockPB.collection.mockImplementation((collectionName: string) => ({
				getList: vi.fn().mockResolvedValue(
					collectionName === 'habits' ? habitsResponse : { items: [] }
				),
				create: vi.fn(),
				update: vi.fn(),
				delete: vi.fn()
			}));

			await habitsActions.fetchAll();

			const sorted = getHabits();
			expect(sorted[0].id).toBe('h1'); // habit with orderIndex comes first
			expect(sorted[1].id).toBe('h2');
		});

		it('sorts by orderIndex ascending', async () => {
			const habit0: Habit = { ...mockHabit, id: 'h0', orderIndex: 2 };
			const habit1: Habit = { ...mockHabit2, id: 'h1', orderIndex: 0 };
			const habit2: Habit = { ...mockHabit, id: 'h2', orderIndex: 1, createdAt: '2024-12-27 10:00:00.000Z' };

			// Unsorted input
			const habitsResponse = { items: [habit0, habit1, habit2] };

			mockPB.collection.mockImplementation((collectionName: string) => ({
				getList: vi.fn().mockResolvedValue(
					collectionName === 'habits' ? habitsResponse : { items: [] }
				),
				create: vi.fn(),
				update: vi.fn(),
				delete: vi.fn()
			}));

			await habitsActions.fetchAll();

			const sorted = getHabits();
			expect(sorted[0].id).toBe('h1'); // orderIndex 0
			expect(sorted[1].id).toBe('h2'); // orderIndex 1
			expect(sorted[2].id).toBe('h0'); // orderIndex 2
		});

		it('sorts habits without orderIndex by createdAt descending', async () => {
			const older: Habit = {
				...mockHabit,
				id: 'older',
				orderIndex: undefined,
				createdAt: '2024-12-20 10:00:00.000Z'
			};
			const newer: Habit = {
				...mockHabit2,
				id: 'newer',
				orderIndex: undefined,
				createdAt: '2024-12-27 10:00:00.000Z'
			};

			const habitsResponse = { items: [older, newer] };

			mockPB.collection.mockImplementation((collectionName: string) => ({
				getList: vi.fn().mockResolvedValue(
					collectionName === 'habits' ? habitsResponse : { items: [] }
				),
				create: vi.fn(),
				update: vi.fn(),
				delete: vi.fn()
			}));

			await habitsActions.fetchAll();

			const sorted = getHabits();
			expect(sorted[0].id).toBe('newer'); // most recent first
			expect(sorted[1].id).toBe('older');
		});
	});
});
