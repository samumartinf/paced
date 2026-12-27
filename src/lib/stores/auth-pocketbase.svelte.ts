import { pb } from '$lib/pocketbase';
import type { AuthRecord } from 'pocketbase';
import { toast } from 'svelte-sonner';
import type { UsersRecord as User } from '$lib/types';
import { browser } from '$app/environment';
import { bootstrap } from '$lib/db/bootstrap';
import { syncEngine } from '$lib/db/sync-engine';
import { startRTBridge, stopRTBridge } from '$lib/db/rt-bridge';
import { db } from '$lib/db/schema';
import { generateUsername } from '$lib/utils/username';
import { logger } from '$lib/utils/logger';

// Internal state using Svelte 5 runes
let internalUser = $state<User | null>(null);
let internalIsLoading = $state(true);
let internalIsAuthenticated = $state(false);
let isInitialized = $state(false);
let unsubscribeAuthChange: (() => void) | null = null;

// Getter functions to access state
export function getUser(): User | null {
	return internalUser;
}

export function getIsLoading(): boolean {
	return internalIsLoading;
}

export function getIsAuthenticated(): boolean {
	return internalIsAuthenticated;
}

export function getIsInitialized(): boolean {
	return isInitialized;
}

// Helper function to convert PocketBase record to User type
function convertToUser(record: AuthRecord | null): User | null {
	if (!record) return null;

	return {
		id: record.id,
		email: record.email,
		emailVisibility: record.emailVisibility,
		verified: record.verified,
		tokenKey: record.tokenKey,
		name: (record as any).name || undefined,
		avatar: (record as any).avatar || undefined,
		username: (record as any).username || '',
		password: '', // Not available from auth record for security reasons
		created: (record as any).created || undefined,
		updated: (record as any).updated || undefined,
		onboardingComplete: (record as any).onboardingComplete || false
	};
}

// Actions to update the state and handle server communication
export const authActions = {
	// Initialize auth state
	initAuth: async () => {
		if (!browser) return;

		internalIsLoading = true;

		// Initialize Tauri storage if available

		// Set initial user from Pocketbase auth store
		const user = convertToUser(pb.authStore.record);
		internalUser = user;
		internalIsLoading = false;
		internalIsAuthenticated = pb.authStore.isValid;
		isInitialized = true;

		// Bootstrap Dexie local DB on first launch if authenticated
		if (internalIsAuthenticated) {
			await bootstrap();
			syncEngine.start();
			startRTBridge();
		}

		// Listen for auth changes and sync with storage.
		// initAuth is called from the root layout, the /app layout and the
		// login page; replace the previous handler instead of stacking
		// another one (duplicated bootstrap/sync/RT work per login).
		if (unsubscribeAuthChange) {
			unsubscribeAuthChange();
			unsubscribeAuthChange = null;
		}
		unsubscribeAuthChange = pb.authStore.onChange(async (token, model) => {
			internalUser = convertToUser(model);
			internalIsLoading = false;
			internalIsAuthenticated = !!token;

			if (internalIsAuthenticated) {
				const user = internalUser;
				const meta = await db.syncMeta.get('lastUserId');
				const lastUserId = meta?.value;
				if (lastUserId && lastUserId !== user?.id) {
					await db.delete();
					await db.open();
				}
				await bootstrap();
				syncEngine.start();
				startRTBridge();
			} else {
				syncEngine.stop();
				stopRTBridge();
			}
		});
	},

	// Login function
	login: async (email: string, password: string) => {
		try {
			email = email.toLowerCase();
			internalIsLoading = true;
			const authData = await pb.collection('users').authWithPassword(email, password);

			// Update state
			internalUser = authData.record;
			internalIsAuthenticated = !!authData.record;
			internalIsLoading = false;

			return { success: true, user: internalUser };
		} catch (error) {
			internalIsLoading = false;
			console.error('Login error:', error);
			const errorMessage = error instanceof Error ? error.message : 'Unknown error';
			toast.error(errorMessage);
			return { success: false, error: errorMessage };
		}
	},

	// Register function
	register: async (email: string, password: string, username: string) => {
		try {
			internalIsLoading = true;

			const userData = {
				email,
				password,
				passwordConfirm: password,
				username
			};

			await pb.collection('users').create(userData);

			// Auto-login after registration
			const authData = await pb.collection('users').authWithPassword(email, password);

			// Update state
			internalUser = authData.record;
			internalIsAuthenticated = !!authData.record;
			internalIsLoading = false;

			toast.success('Registration successful');

			return { success: true, user: internalUser };
		} catch (error) {
			internalIsLoading = false;
			console.error('Registration error:', error);
			const errorMessage = error instanceof Error ? error.message : 'Unknown error';
			toast.error(errorMessage);
			return { success: false, error: errorMessage };
		}
	},

	// Update the display name (shown to people you share projects with).
	updateDisplayName: async (name: string) => {
		const user = internalUser;
		if (!user?.id) {
			throw new Error('User not found');
		}
		const trimmed = name.trim().slice(0, 80);
		const record = await pb.collection('users').update(user.id, { name: trimmed });
		internalUser = { ...user, name: (record as any).name || trimmed };
		return internalUser;
	},

	// Logout function
	logout: async () => {
		const currentUserId = internalUser?.id;
		if (currentUserId) {
			await db.syncMeta.put({ key: 'lastUserId', value: currentUserId });
		}
		syncEngine.stop();
		stopRTBridge();

		pb.authStore.clear();

		// Update state
		internalUser = null;
		internalIsAuthenticated = false;
		internalIsLoading = false;

		toast.success('Logged out successfully');
	},

	// Request password reset
	requestPasswordReset: async (email: string) => {
		try {
			await pb.collection('users').requestPasswordReset(email);
			return { success: true };
		} catch (error) {
			console.error('Password reset request error:', error);
			const errorMessage = error instanceof Error ? error.message : 'Unknown error';
			return { success: false, error: errorMessage };
		}
	},

	// Confirm password reset
	confirmPasswordReset: async (token: string, password: string) => {
		try {
			await pb.collection('users').confirmPasswordReset(token, password, password);
			return { success: true };
		} catch (error) {
			console.error('Password reset confirmation error:', error);
			const errorMessage = error instanceof Error ? error.message : 'Unknown error';
			return { success: false, error: errorMessage };
		}
	},

	// Get current user
	getCurrentUser: (): User | null => {
		return internalUser;
	},

	// Check if user is authenticated
	isAuthenticated: (): boolean => {
		return internalIsAuthenticated;
	},

	// Google OAuth login
	loginWithGoogle: async () => {
		try {
			internalIsLoading = true;

			// Start Google OAuth flow
			const authData = await pb.collection('users').authWithOAuth2({
				provider: 'google',
				createData: {
					// Optional: specify additional fields to create if user doesn't exist
					emailVisibility: false
				}
			});

			// Update state
			internalUser = authData.record;
			internalIsAuthenticated = !!authData.record;
			internalIsLoading = false;

			toast.success('Successfully signed in with Google');

			return { success: true, user: internalUser };
		} catch (error) {
			internalIsLoading = false;
			console.error('Google OAuth error:', error);
			const errorMessage = error instanceof Error ? error.message : 'Google sign-in failed';
			toast.error(errorMessage);
			return { success: false, error: errorMessage };
		}
	},

	// Request OTP for email
	requestOTP: async (email: string) => {
		try {
			email = email.toLowerCase();
			let isNewUser = false;

			// Try to create user first (handles both new and existing users)
			try {
				// Generate a secure random password
				const randomPassword = crypto
					.getRandomValues(new Uint8Array(32))
					.reduce((acc, byte) => acc + byte.toString(16).padStart(2, '0'), '');

				await pb.collection('users').create({
					email,
					password: randomPassword,
					passwordConfirm: randomPassword,
					username: generateUsername()
				});

				isNewUser = true;
			} catch (createError: any) {
				logger.debug('User creation result:', createError.response);
				// Check if it's a "user already exists" error based on PocketBase format
				const isUserExistsError =
					createError?.response?.data?.email?.message === 'Value must be unique.' ||
					createError?.response?.data?.email?.code === 'validation_not_unique';

				if (!isUserExistsError) {
					// If it's not a "user exists" error, re-throw
					console.error('Actual user creation error:', createError);
					throw createError;
				}
				// Otherwise, user exists - continue to OTP request
			}

			// Now request OTP (works for both new and existing users)
			const otpRequest = await pb.collection('users').requestOTP(email);

			toast.success(
				isNewUser
					? 'Account created! Verification code sent to your email'
					: 'Verification code sent to your email'
			);

			return {
				success: true,
				otpId: otpRequest.otpId
			};
		} catch (error) {
			console.error('OTP request error:', error);
			const errorMessage =
				error instanceof Error ? error.message : 'Failed to send verification code';
			toast.error(errorMessage);
			return { success: false, error: errorMessage };
		}
	},

	// Authenticate with OTP
	loginWithOTP: async (otpId: string, otp: string) => {
		try {
			internalIsLoading = true;

			const authData = await pb.collection('users').authWithOTP(otpId, otp);

			// Update state
			internalUser = authData.record;
			internalIsAuthenticated = !!authData.record;
			internalIsLoading = false;

			toast.success('Successfully signed in with verification code');

			return { success: true, user: internalUser };
		} catch (error) {
			internalIsLoading = false;
			console.error('OTP authentication error:', error);
			const errorMessage = error instanceof Error ? error.message : 'Invalid verification code';
			toast.error(errorMessage);
			return { success: false, error: errorMessage };
		}
	},

	// Delete user account and all associated data
	deleteAccount: async () => {
		try {
			if (!internalUser?.id) {
				throw new Error('No authenticated user found');
			}

			internalIsLoading = true;

			// Get the current user ID before deletion
			const userId = internalUser.id;

			// Delete all associated data first (PocketBase will handle cascading deletes if configured)
			// If not configured for cascading, we need to delete manually
			try {
				// Delete habit completions
				const completions = await pb.collection('habit_completions').getFullList({
					filter: `userId = "${userId}"`
				});
				for (const completion of completions) {
					await pb.collection('habit_completions').delete(completion.id);
				}

				// Delete habits
				const habits = await pb.collection('habits').getFullList({
					filter: `userId = "${userId}"`
				});
				for (const habit of habits) {
					await pb.collection('habits').delete(habit.id);
				}

				// Delete tasks
				const tasks = await pb.collection('tasks').getFullList({
					filter: `userId = "${userId}"`
				});
				for (const task of tasks) {
					await pb.collection('tasks').delete(task.id);
				}

				// Delete projects
				const projects = await pb.collection('projects').getFullList({
					filter: `userId = "${userId}"`
				});
				for (const project of projects) {
					await pb.collection('projects').delete(project.id);
				}
			} catch (dataError) {
				console.error('Error deleting user data:', dataError);
				// Continue with account deletion even if some data deletion fails
			}

			// Finally delete the user account
			await pb.collection('users').delete(userId);

			// Clear auth state
			pb.authStore.clear();
			internalUser = null;
			internalIsAuthenticated = false;
			internalIsLoading = false;

			toast.success('Account deleted successfully');
			return { success: true };
		} catch (error) {
			internalIsLoading = false;
			console.error('Account deletion error:', error);
			const errorMessage = error instanceof Error ? error.message : 'Failed to delete account';
			toast.error(errorMessage);
			return { success: false, error: errorMessage };
		}
	},

	// Check if email should use demo/password flow
	// Configure via PUBLIC_DEMO_EMAILS (comma-separated) at build time.
	// Leave unset in public builds — the demo flow simply stays disabled.
	// (import.meta.env only sees PUBLIC_* because vite.config.ts sets envPrefix.)
	isAppleReviewEmail: (email: string): boolean => {
		const configured = (import.meta.env.PUBLIC_DEMO_EMAILS as string | undefined)?.trim();
		if (!configured) return false;
		const demoEmails = configured
			.split(',')
			.map((e) => e.trim().toLowerCase())
			.filter(Boolean);
		return demoEmails.includes(email.toLowerCase());
	},

	// Login with demo account (for Apple Review)
	// Credentials are injected at build time via PUBLIC_DEMO_EMAIL / PUBLIC_DEMO_PASSWORD
	// and are never committed to the repository.
	loginWithDemo: async () => {
		try {
			const DEMO_EMAIL = import.meta.env.PUBLIC_DEMO_EMAIL as string | undefined;
			const DEMO_PASSWORD = import.meta.env.PUBLIC_DEMO_PASSWORD as string | undefined;

			if (!DEMO_EMAIL || !DEMO_PASSWORD) {
				toast.error('Demo login is not configured for this build');
				return { success: false, error: 'Demo login is not configured' };
			}

			internalIsLoading = true;
			const authData = await pb.collection('users').authWithPassword(DEMO_EMAIL, DEMO_PASSWORD);

			// Update state
			internalUser = authData.record;
			internalIsAuthenticated = !!authData.record;
			internalIsLoading = false;

			toast.success('Welcome to the demo!');

			return { success: true, user: internalUser };
		} catch (error) {
			internalIsLoading = false;
			console.error('Demo login error:', error);
			const errorMessage = error instanceof Error ? error.message : 'Demo login failed';
			toast.error(errorMessage);
			return { success: false, error: errorMessage };
		}
	}
};
