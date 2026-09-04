import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { pb } from '$lib/pocketbase';

const { mockDb } = vi.hoisted(() => ({
	mockDb: {
		habits: { put: vi.fn(), update: vi.fn(), delete: vi.fn(), get: vi.fn() },
		tasks: { put: vi.fn(), update: vi.fn(), delete: vi.fn(), get: vi.fn() },
		projects: { put: vi.fn(), update: vi.fn(), delete: vi.fn(), get: vi.fn() },
		habitCompletions: { put: vi.fn(), update: vi.fn(), delete: vi.fn(), get: vi.fn() }
	}
}));

vi.mock('$lib/db/schema', () => ({ db: mockDb }));

const { startRTBridge, stopRTBridge } = await import('./rt-bridge');

describe('RT Bridge', () => {
	const callbacks: Record<string, (data: { action: string; record: any }) => void> = {};
	const unsubscribeFns: Record<string, () => void> = {};

	beforeEach(() => {
		vi.clearAllMocks();
		Object.keys(callbacks).forEach((k) => delete callbacks[k]);
		Object.keys(unsubscribeFns).forEach((k) => delete unsubscribeFns[k]);

		(pb.collection as any).mockImplementation((name: string) => ({
			subscribe: vi.fn(
				(_eventType: string, cb: (data: { action: string; record: any }) => void) => {
					callbacks[name] = cb;
					const unsub = vi.fn();
					unsubscribeFns[name] = unsub;
					return Promise.resolve(unsub);
				}
			)
		}));
	});

	afterEach(() => {
		stopRTBridge();
	});

	it('subscribes to all 4 collections', async () => {
		await startRTBridge();
		expect(pb.collection).toHaveBeenCalledWith('habits');
		expect(pb.collection).toHaveBeenCalledWith('tasks');
		expect(pb.collection).toHaveBeenCalledWith('projects');
		expect(pb.collection).toHaveBeenCalledWith('habit_completions');
	});

	it('calls put on create event', async () => {
		await startRTBridge();
		const record = { id: 'h1', name: 'Test Habit', userId: 'u1' };
		await callbacks['habits']({ action: 'create', record });
		expect(mockDb.habits.put).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'h1', name: 'Test Habit', _synced: true })
		);
	});

	it('calls put on update event (LWW applies remote)', async () => {
		await startRTBridge();
		const record = { id: 'h1', name: 'Updated Habit', updatedAt: '2024-06-01T00:00:00.000Z' };
		await callbacks['habits']({ action: 'update', record });
		expect(mockDb.habits.put).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'h1', name: 'Updated Habit', _synced: true })
		);
	});

	it('calls delete on delete event', async () => {
		await startRTBridge();
		const record = { id: 'h1' };
		await callbacks['habits']({ action: 'delete', record });
		expect(mockDb.habits.delete).toHaveBeenCalledWith('h1');
	});

	it('maps habit_completions to habitCompletions Dexie table', async () => {
		await startRTBridge();
		const record = { id: 'c1', habitId: 'h1', localDate: '2024-01-15' };
		await callbacks['habit_completions']({ action: 'create', record });
		expect(mockDb.habitCompletions.put).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'c1', _synced: true })
		);
	});

	it('sets _synced and _updatedAt on incoming records', async () => {
		const now = 1700000000000;
		vi.setSystemTime(now);
		await startRTBridge();
		const record = { id: 't1', title: 'Task', updatedAt: new Date(now).toISOString() };
		await callbacks['tasks']({ action: 'create', record });
		expect(mockDb.tasks.put).toHaveBeenCalledWith(
			expect.objectContaining({ id: 't1', _synced: true, _updatedAt: now })
		);
		vi.useRealTimers();
	});

	it('stopRTBridge unsubscribes all subscriptions', async () => {
		await startRTBridge();
		stopRTBridge();
		Object.values(unsubscribeFns).forEach((unsub) => {
			expect(unsub).toHaveBeenCalled();
		});
	});

	it('handles all 4 tables for create events', async () => {
		await startRTBridge();
		const tables = ['habits', 'tasks', 'projects', 'habit_completions'] as const;
		for (const table of tables) {
			await callbacks[table]({
				action: 'create',
				record: { id: `${table}-1`, updatedAt: '2024-06-01T00:00:00.000Z' }
			});
		}
		expect(mockDb.habits.put).toHaveBeenCalled();
		expect(mockDb.tasks.put).toHaveBeenCalled();
		expect(mockDb.projects.put).toHaveBeenCalled();
		expect(mockDb.habitCompletions.put).toHaveBeenCalled();
	});

	describe('LWW guard', () => {
		it('does not overwrite dirty local record on create event', async () => {
			await startRTBridge();
			mockDb.habits.get.mockResolvedValue({ id: 'h1', _synced: false, _updatedAt: 5000 });
			const record = {
				id: 'h1',
				name: 'Remote',
				userId: 'u1',
				updatedAt: '2024-06-01T00:00:00.000Z'
			};
			await callbacks['habits']({ action: 'create', record });
			expect(mockDb.habits.put).not.toHaveBeenCalled();
		});

		it('does not overwrite dirty local record on update event', async () => {
			await startRTBridge();
			mockDb.habits.get.mockResolvedValue({ id: 'h1', _synced: false, _updatedAt: 5000 });
			const record = {
				id: 'h1',
				name: 'Remote',
				userId: 'u1',
				updatedAt: '2024-06-01T00:00:00.000Z'
			};
			await callbacks['habits']({ action: 'update', record });
			expect(mockDb.habits.put).not.toHaveBeenCalled();
		});
	});
});
