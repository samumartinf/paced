import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
	capturedCallbacks,
	mockAuthStore,
	mockDb,
	mockSyncEngine,
	mockBootstrap,
	mockStartRTBridge,
	mockStopRTBridge,
	mockLocalData
} = vi.hoisted(() => {
	const callbacks: { onChange: ((t: any, m: any) => void) | null } = { onChange: null };
	// Mutable auth-store stand-in: tests set record/isValid directly without
	// fighting the real PocketBase authStore's readonly typing.
	const authStore = {
		record: null as any,
		isValid: false,
		onChange: vi.fn((cb: any) => {
			callbacks.onChange = cb;
		}),
		clear: vi.fn(() => {
			authStore.record = null;
			authStore.isValid = false;
			if (callbacks.onChange) callbacks.onChange(null, null);
		}),
		save: vi.fn((token: string, record: any) => {
			authStore.record = record;
			authStore.isValid = true;
		})
	};
	return {
		capturedCallbacks: callbacks,
		mockAuthStore: authStore,
		mockDb: {
			syncMeta: { get: vi.fn(), put: vi.fn() },
			delete: vi.fn().mockResolvedValue(undefined),
			open: vi.fn().mockResolvedValue(undefined)
		},
		mockSyncEngine: {
			start: vi.fn(),
			stop: vi.fn(),
			sync: vi.fn().mockResolvedValue(undefined)
		},
		mockBootstrap: vi.fn(),
		mockStartRTBridge: vi.fn(),
		mockStopRTBridge: vi.fn(),
		mockLocalData: {
			countUnsyncedChanges: vi.fn().mockResolvedValue(0),
			clearLocalUserData: vi.fn().mockResolvedValue(undefined)
		}
	};
});

vi.mock('$lib/db/schema', () => ({ db: mockDb }));
vi.mock('$lib/db/sync-engine', () => ({ syncEngine: mockSyncEngine }));
vi.mock('$lib/db/bootstrap', () => ({ bootstrap: mockBootstrap }));
vi.mock('$lib/db/rt-bridge', () => ({
	startRTBridge: mockStartRTBridge,
	stopRTBridge: mockStopRTBridge
}));
vi.mock('$lib/db/local-data', () => ({
	countUnsyncedChanges: mockLocalData.countUnsyncedChanges,
	clearLocalUserData: mockLocalData.clearLocalUserData
}));
vi.mock('$lib/pocketbase', () => ({
	pb: {
		authStore: mockAuthStore,
		collection: vi.fn()
	}
}));

import { authActions, getIsAuthenticated } from './auth-pocketbase.svelte';

const makeUser = (id: string) => ({
	id,
	email: `${id}@test.com`,
	emailVisibility: false,
	verified: false,
	tokenKey: ''
});

describe('auth-pocketbase', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		capturedCallbacks.onChange = null;
		mockAuthStore.record = null;
		mockAuthStore.isValid = false;
	});

	describe('logout', () => {
		it('stops sync, clears local user data and reports success', async () => {
			mockAuthStore.record = makeUser('test-user');
			mockAuthStore.isValid = true;
			mockLocalData.countUnsyncedChanges.mockResolvedValue(0);

			await authActions.initAuth();
			const result = await authActions.logout();

			expect(result).toEqual({ success: true });
			expect(mockSyncEngine.stop).toHaveBeenCalled();
			expect(mockStopRTBridge).toHaveBeenCalled();
			expect(mockLocalData.clearLocalUserData).toHaveBeenCalled();
		});

		it('asks for confirmation instead of discarding unsynced edits', async () => {
			mockAuthStore.record = makeUser('test-user');
			mockAuthStore.isValid = true;
			mockLocalData.countUnsyncedChanges.mockResolvedValue(3);

			await authActions.initAuth();
			const result = await authActions.logout();

			expect(mockSyncEngine.sync).toHaveBeenCalled();
			expect(result).toEqual({ success: false, needsConfirmation: true, pending: 3 });
			expect(mockLocalData.clearLocalUserData).not.toHaveBeenCalled();
			expect(mockAuthStore.clear).not.toHaveBeenCalled();
		});

		it('force: true discards unsynced edits and wipes local data', async () => {
			mockAuthStore.record = makeUser('test-user');
			mockAuthStore.isValid = true;
			mockLocalData.countUnsyncedChanges.mockResolvedValue(3);

			await authActions.initAuth();
			const result = await authActions.logout({ force: true });

			expect(result).toEqual({ success: true });
			expect(mockLocalData.clearLocalUserData).toHaveBeenCalled();
		});
	});

	describe('onChange auth transition', () => {
		it('wipes Dexie and re-bootstraps on login with different user', async () => {
			await authActions.initAuth();

			mockDb.syncMeta.get.mockResolvedValue({ key: 'lastUserId', value: 'user-a' });

			await capturedCallbacks.onChange!('token-b', makeUser('user-b'));

			expect(mockDb.syncMeta.get).toHaveBeenCalledWith('lastUserId');
			expect(mockDb.delete).toHaveBeenCalled();
			expect(mockDb.open).toHaveBeenCalled();
			expect(mockBootstrap).toHaveBeenCalled();
			expect(mockSyncEngine.start).toHaveBeenCalled();
			expect(mockStartRTBridge).toHaveBeenCalled();
		});

		it('skips Dexie wipe on login with same user', async () => {
			await authActions.initAuth();

			mockDb.syncMeta.get.mockResolvedValue({ key: 'lastUserId', value: 'user-a' });

			await capturedCallbacks.onChange!('token-a', makeUser('user-a'));

			expect(mockDb.syncMeta.get).toHaveBeenCalledWith('lastUserId');
			expect(mockDb.delete).not.toHaveBeenCalled();
			expect(mockBootstrap).toHaveBeenCalled();
			expect(mockSyncEngine.start).toHaveBeenCalled();
			expect(mockStartRTBridge).toHaveBeenCalled();
		});

		it('skips Dexie wipe when no previous user stored', async () => {
			await authActions.initAuth();

			mockDb.syncMeta.get.mockResolvedValue(undefined);

			await capturedCallbacks.onChange!('token-a', makeUser('user-a'));

			expect(mockDb.syncMeta.get).toHaveBeenCalledWith('lastUserId');
			expect(mockDb.delete).not.toHaveBeenCalled();
			expect(mockBootstrap).toHaveBeenCalled();
		});

		it('stops sync and RT on logout via onChange', async () => {
			await authActions.initAuth();

			await capturedCallbacks.onChange!(null, null);

			expect(mockSyncEngine.stop).toHaveBeenCalled();
			expect(mockStopRTBridge).toHaveBeenCalled();
		});
	});
});
