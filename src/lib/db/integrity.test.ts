import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pb } from '$lib/pocketbase';

const { mockDb } = vi.hoisted(() => ({
	mockDb: {
		habits: { toArray: vi.fn() },
		tasks: { toArray: vi.fn() },
		projects: { toArray: vi.fn() },
		habitCompletions: { toArray: vi.fn() },
		syncMeta: { get: vi.fn(), put: vi.fn() }
	}
}));

vi.mock('$lib/db/schema', () => ({ db: mockDb }));

const { integrityCheck } = await import('./integrity');

function mockAllTables(
	overrides: Partial<{
		habits: any[];
		tasks: any[];
		projects: any[];
		habit_completions: any[];
	}> = {}
) {
	const defaults = { habits: [], tasks: [], projects: [], habit_completions: [] };
	const data = { ...defaults, ...overrides };
	mockDb.habits.toArray.mockResolvedValue(data.habits);
	mockDb.tasks.toArray.mockResolvedValue(data.tasks);
	mockDb.projects.toArray.mockResolvedValue(data.projects);
	mockDb.habitCompletions.toArray.mockResolvedValue(data.habit_completions);
}

describe('Integrity Checker', () => {
	beforeEach(() => {
		vi.clearAllMocks();

		(pb.collection as any).mockImplementation((_name: string) => ({
			getFullList: vi.fn().mockResolvedValue([])
		}));
	});

	it('returns passed=true when Dexie and PB match', async () => {
		mockAllTables({
			habits: [{ id: 'h1', name: 'Read', userId: 'u1', _synced: true, _updatedAt: 100 }]
		});
		(pb.collection as any).mockImplementation((name: string) => ({
			getFullList: vi
				.fn()
				.mockResolvedValue(name === 'habits' ? [{ id: 'h1', name: 'Read', userId: 'u1' }] : [])
		}));

		const result = await integrityCheck();
		expect(result.passed).toBe(true);
		expect(result.diffs).toHaveLength(0);
	});

	it('detects local_only records', async () => {
		mockAllTables({
			habits: [{ id: 'h1', name: 'Local', userId: 'u1', _synced: false, _updatedAt: 100 }]
		});

		const result = await integrityCheck();
		expect(result.passed).toBe(false);
		expect(result.diffs).toContainEqual(
			expect.objectContaining({ type: 'local_only', table: 'habits', id: 'h1' })
		);
	});

	it('detects remote_only records', async () => {
		mockAllTables();
		(pb.collection as any).mockImplementation((name: string) => ({
			getFullList: vi
				.fn()
				.mockResolvedValue(name === 'habits' ? [{ id: 'r1', name: 'Remote', userId: 'u1' }] : [])
		}));

		const result = await integrityCheck();
		expect(result.passed).toBe(false);
		expect(result.diffs).toContainEqual(
			expect.objectContaining({ type: 'remote_only', table: 'habits', id: 'r1' })
		);
	});

	it('detects mismatched records', async () => {
		mockAllTables({
			habits: [{ id: 'h1', name: 'Local Name', userId: 'u1', _synced: true, _updatedAt: 100 }]
		});
		(pb.collection as any).mockImplementation((name: string) => ({
			getFullList: vi
				.fn()
				.mockResolvedValue(
					name === 'habits' ? [{ id: 'h1', name: 'Remote Name', userId: 'u1' }] : []
				)
		}));

		const result = await integrityCheck();
		expect(result.passed).toBe(false);
		expect(result.diffs).toContainEqual(
			expect.objectContaining({ type: 'mismatch', table: 'habits', id: 'h1' })
		);
	});

	it('returns checkedAt as ISO string', async () => {
		mockAllTables();
		const result = await integrityCheck();
		expect(result.checkedAt).toBeDefined();
		expect(() => new Date(result.checkedAt)).not.toThrow();
	});

	it('ignores _synced and _updatedAt when comparing', async () => {
		mockAllTables({
			habits: [{ id: 'h1', name: 'Same', userId: 'u1', _synced: true, _updatedAt: 100 }]
		});
		(pb.collection as any).mockImplementation((name: string) => ({
			getFullList: vi
				.fn()
				.mockResolvedValue(
					name === 'habits'
						? [{ id: 'h1', name: 'Same', userId: 'u1', updatedAt: '2024-01-15T00:00:00Z' }]
						: []
				)
		}));

		const result = await integrityCheck();
		expect(result.passed).toBe(true);
	});

	it('ignores PB meta fields (created, updated, collectionId, expand)', async () => {
		mockAllTables({
			habits: [{ id: 'h1', name: 'Same', userId: 'u1', _synced: true, _updatedAt: 100 }]
		});
		(pb.collection as any).mockImplementation((name: string) => ({
			getFullList: vi.fn().mockResolvedValue(
				name === 'habits'
					? [
							{
								id: 'h1',
								name: 'Same',
								userId: 'u1',
								created: '2024-01-15T00:00:00Z',
								updated: '2024-01-15T12:00:00Z',
								collectionId: 'abc123',
								collectionName: 'habits'
							}
						]
					: []
			)
		}));

		const result = await integrityCheck();
		expect(result.passed).toBe(true);
	});

	it('handles PB being unreachable gracefully', async () => {
		mockAllTables({
			habits: [{ id: 'h1', name: 'Local', userId: 'u1', _synced: false, _updatedAt: 100 }]
		});
		(pb.collection as any).mockImplementation(() => ({
			getFullList: vi.fn().mockRejectedValue(new Error('Network error'))
		}));

		const result = await integrityCheck();
		expect(result.passed).toBe(false);
		expect(result.diffs).toHaveLength(1);
		expect(result.diffs[0].type).toBe('local_only');
	});
});
