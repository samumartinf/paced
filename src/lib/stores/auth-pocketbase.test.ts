import { describe, it, expect, vi, beforeEach } from 'vitest';

const { capturedCallbacks, mockDb, mockSyncEngine, mockBootstrap, mockStartRTBridge, mockStopRTBridge } = vi.hoisted(() => {
	const callbacks: { onChange: ((t: any, m: any) => void) | null } = { onChange: null };
	return {
		capturedCallbacks: callbacks,
		mockDb: {
			syncMeta: { get: vi.fn(), put: vi.fn() },
			delete: vi.fn().mockResolvedValue(undefined),
			open: vi.fn().mockResolvedValue(undefined)
		},
		mockSyncEngine: { start: vi.fn(), stop: vi.fn() },
		mockBootstrap: vi.fn(),
		mockStartRTBridge: vi.fn(),
		mockStopRTBridge: vi.fn()
	};
});

vi.mock('$lib/db/schema', () => ({ db: mockDb }));
vi.mock('$lib/db/sync-engine', () => ({ syncEngine: mockSyncEngine }));
vi.mock('$lib/db/bootstrap', () => ({ bootstrap: mockBootstrap }));
vi.mock('$lib/db/rt-bridge', () => ({ startRTBridge: mockStartRTBridge, stopRTBridge: mockStopRTBridge }));
vi.mock('$lib/pocketbase', () => ({
	pb: {
		authStore: {
			record: null,
			isValid: false,
			onChange: vi.fn((cb: any) => { capturedCallbacks.onChange = cb; }),
			clear: vi.fn(() => {
				if (capturedCallbacks.onChange) capturedCallbacks.onChange(null, null);
			})
		},
		collection: vi.fn()
	}
}));

import { authActions, getIsAuthenticated } from './auth-pocketbase.svelte';
import { pb } from '$lib/pocketbase';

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
		pb.authStore.record = null;
		pb.authStore.isValid = false;
	});

	describe('logout', () => {
		it('stops sync engine and RT bridge, saves lastUserId', async () => {
			pb.authStore.record = makeUser('test-user');
			pb.authStore.isValid = true;

			await authActions.initAuth();
			await authActions.logout();

			expect(mockDb.syncMeta.put).toHaveBeenCalledWith({ key: 'lastUserId', value: 'test-user' });
			expect(mockSyncEngine.stop).toHaveBeenCalled();
			expect(mockStopRTBridge).toHaveBeenCalled();
		});

		it('does not save lastUserId when no user is logged in', async () => {
			await authActions.initAuth();
			await authActions.logout();

			expect(mockDb.syncMeta.put).not.toHaveBeenCalled();
			expect(mockSyncEngine.stop).toHaveBeenCalled();
			expect(mockStopRTBridge).toHaveBeenCalled();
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
