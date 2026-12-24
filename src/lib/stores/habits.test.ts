import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockDataLayer, mockDb, mockLiveQuery } = vi.hoisted(() => ({
	mockDataLayer: {
		getHabits: vi.fn(),
		getCompletions: vi.fn(),
		createHabit: vi.fn(),
		updateHabit: vi.fn(),
		deleteHabit: vi.fn(),
		completeHabit: vi.fn(),
		deleteDailyCompletions: vi.fn(),
		deleteCompletion: vi.fn()
	},
	mockDb: {
		habits: { toArray: vi.fn().mockResolvedValue([]) },
		habitCompletions: { toArray: vi.fn().mockResolvedValue([]) }
	},
	mockLiveQuery: vi.fn(() => ({
		subscribe: vi.fn()
	}))
}));

vi.mock('$lib/db/data-layer', () => ({ dataLayer: mockDataLayer }));
vi.mock('$lib/db/schema', () => ({ db: mockDb }));
vi.mock('dexie', () => ({ liveQuery: mockLiveQuery }));

vi.mock('$lib/stores/auth-pocketbase.svelte', () => ({
	getUser: () => ({ id: 'test-user-id', email: 'test@test.com' })
}));

import {
	habitsActions,
	getHabits,
	getCompletions,
	getIsLoading,
	getHabitCompletions
} from './habits.svelte';

const TODAY = new Date();
const TODAY_STR = `${TODAY.getFullYear()}-${String(TODAY.getMonth() + 1).padStart(2, '0')}-${String(TODAY.getDate()).padStart(2, '0')}`;

describe('Habits Store', () => {
	const mockHabit = {
		id: 'habit-1',
		name: 'Test Habit',
		icon: '🧘',
		color: 'blue',
		dailyCompletionGoal: 1,
		weeklyCompletionGoal: 5,
		description: 'A test habit',
		isInverse: false,
		archived: false,
		userId: 'test-user-id',
		createdAt: '2024-01-01 10:00:00.000Z',
		updatedAt: '2024-01-01 10:00:00.000Z'
	};

	const mockCompletion = {
		id: 'comp-1',
		habitId: 'habit-1',
		userId: 'test-user-id',
		localDate: TODAY_STR,
		count: 1,
		createdAt: TODAY.toISOString()
	};

	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('fetchAll', () => {
		it('fetches habits and builds completions map', async () => {
			mockDataLayer.getHabits.mockResolvedValue([mockHabit]);
			mockDataLayer.getCompletions.mockResolvedValue([mockCompletion]);

			const result = await habitsActions.fetchAll();

			expect(mockDataLayer.getHabits).toHaveBeenCalledOnce();
			expect(mockDataLayer.getCompletions).toHaveBeenCalledWith('habit-1');
			expect(result.habits).toHaveLength(1);
			expect(result.completions['habit-1']).toBeDefined();
			expect(getHabits()).toHaveLength(1);
			expect(getHabitCompletions('habit-1')).toHaveLength(1);
		});

		it('handles fetch errors gracefully', async () => {
			mockDataLayer.getHabits.mockRejectedValue(new Error('Dexie error'));

			await expect(habitsActions.fetchAll()).rejects.toThrow('Dexie error');
		});

		it('sets loading state correctly', async () => {
			let loadingDuringFetch = false;
			mockDataLayer.getHabits.mockImplementation(async () => {
				loadingDuringFetch = getIsLoading();
				return [];
			});
			mockDataLayer.getCompletions.mockResolvedValue([]);

			await habitsActions.fetchAll();

			expect(loadingDuringFetch).toBe(true);
			expect(getIsLoading()).toBe(false);
		});
	});

	describe('createHabit', () => {
		it('calls dataLayer.createHabit and updates state', async () => {
			const newHabit = { ...mockHabit, id: 'new-id' };
			mockDataLayer.createHabit.mockResolvedValue(newHabit);

			const result = await habitsActions.createHabit({ name: 'New Habit' } as any);

			expect(mockDataLayer.createHabit).toHaveBeenCalled();
			expect(result).toEqual(newHabit);
			expect(getHabits()).toContainEqual(newHabit);
		});

		it('handles create error', async () => {
			mockDataLayer.createHabit.mockRejectedValue(new Error('Create failed'));

			await expect(habitsActions.createHabit({ name: 'Fail' } as any)).rejects.toThrow(
				'Create failed'
			);
		});
	});

	describe('handleCompletion', () => {
		it('calls completeHabit via data layer when goal not reached', async () => {
			mockDataLayer.getCompletions.mockResolvedValue([]);
			mockDataLayer.completeHabit.mockResolvedValue({ ...mockCompletion, _synced: true });
			mockDataLayer.getHabits.mockResolvedValue([mockHabit]);

			await habitsActions.fetchAll();
			const result = await habitsActions.handleCompletion('habit-1', TODAY);

			expect(mockDataLayer.completeHabit).toHaveBeenCalledWith(
				'habit-1',
				TODAY_STR,
				'test-user-id'
			);
			expect(result).toBeDefined();
		});

		it('deletes all completions when goal is reached (undo)', async () => {
			const habitWithGoal = { ...mockHabit, dailyCompletionGoal: 2 };
			const completions = [{ ...mockCompletion }, { ...mockCompletion, id: 'comp-2' }];
			mockDataLayer.getCompletions.mockResolvedValue(completions);
			mockDataLayer.getHabits.mockResolvedValue([habitWithGoal]);
			mockDataLayer.deleteDailyCompletions.mockResolvedValue(undefined);

			await habitsActions.fetchAll();
			const result = await habitsActions.handleCompletion('habit-1', TODAY);

			expect(mockDataLayer.deleteDailyCompletions).toHaveBeenCalledWith('habit-1', TODAY_STR);
			expect(mockDataLayer.completeHabit).not.toHaveBeenCalled();
			expect(result).toBeUndefined();
		});

		it('counts units when a single record holds several completions (Dexie `count`)', async () => {
			// Local store records are one-per-day with an incremented `count`, not N records.
			const habitWithGoal = { ...mockHabit, dailyCompletionGoal: 4 };
			const completions = [{ ...mockCompletion, count: 3 }];
			mockDataLayer.getCompletions.mockResolvedValue(completions);
			mockDataLayer.getHabits.mockResolvedValue([habitWithGoal]);
			mockDataLayer.completeHabit.mockResolvedValue({ ...mockCompletion, count: 4, _synced: true });

			await habitsActions.fetchAll();
			await habitsActions.handleCompletion('habit-1', TODAY);

			expect(mockDataLayer.completeHabit).toHaveBeenCalledWith(
				'habit-1',
				TODAY_STR,
				'test-user-id'
			);
			expect(mockDataLayer.deleteDailyCompletions).not.toHaveBeenCalled();
		});

		it('un-completes the day once a multi-goal record reaches the goal', async () => {
			const habitWithGoal = { ...mockHabit, dailyCompletionGoal: 4 };
			const completions = [{ ...mockCompletion, count: 4 }];
			mockDataLayer.getCompletions.mockResolvedValue(completions);
			mockDataLayer.getHabits.mockResolvedValue([habitWithGoal]);
			mockDataLayer.deleteDailyCompletions.mockResolvedValue(undefined);

			await habitsActions.fetchAll();
			const result = await habitsActions.handleCompletion('habit-1', TODAY);

			expect(mockDataLayer.deleteDailyCompletions).toHaveBeenCalledWith('habit-1', TODAY_STR);
			expect(mockDataLayer.completeHabit).not.toHaveBeenCalled();
			expect(result).toBeUndefined();
			expect(getHabitCompletions('habit-1')).toHaveLength(0);
		});
	});

	describe('deleteHabit', () => {
		it('calls dataLayer.deleteHabit and removes from state', async () => {
			mockDataLayer.getHabits.mockResolvedValue([mockHabit]);
			mockDataLayer.getCompletions.mockResolvedValue([]);
			mockDataLayer.deleteHabit.mockResolvedValue(undefined);

			await habitsActions.fetchAll();
			expect(getHabits()).toHaveLength(1);

			await habitsActions.deleteHabit('habit-1');

			expect(mockDataLayer.deleteHabit).toHaveBeenCalledWith('habit-1');
			expect(getHabits()).toHaveLength(0);
		});
	});
});
