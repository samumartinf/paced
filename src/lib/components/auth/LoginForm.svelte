<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { authActions } from '$lib/stores/auth-pocketbase.svelte';
	import { toast } from 'svelte-sonner';
	import { MailIcon, Sparkles, LockIcon } from '@lucide/svelte';
	import * as Alert from '$lib/components/ui/alert';
	import OTPInput from './OTPInput.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import { fly, fade } from 'svelte/transition';
	import * as m from '$lib/paraglide/messages';

	let {
		onLogin
	}: {
		onLogin: (user: any) => void;
	} = $props();

	let email = $state('');
	let password = $state('');
	let isOTPMode = $state(false);
	let isAppleReviewMode = $state(false);
	let otpId = $state<string | undefined>(undefined);
	let otpEmail = $state('');
	let isLoading = $state(false);
	let error = $state<string | null>(null);
	let resendTimer = $state(0);
	let resendInterval: NodeJS.Timeout | null = null;

	async function handleEmailSubmit() {
		if (!email || !email.includes('@')) {
			error = m.auth_email_invalid();
			return;
		}

		isLoading = true;
		error = null;

		try {
			// Check if this is an Apple review email
			if (authActions.isAppleReviewEmail(email)) {
				isAppleReviewMode = true;
				isLoading = false;
				return;
			}

			const result = await authActions.requestOTP(email);
			if (result.success) {
				isOTPMode = true;
				otpId = result.otpId;
				otpEmail = email;
				startResendTimer();
				// Don't show toast here since it's handled in the auth action
			} else {
				error = result.error || m.auth_magic_link_failed();
			}
		} catch (err) {
			error = m.error_unexpected();
			console.error('OTP request error:', err);
		} finally {
			isLoading = false;
		}
	}

	async function handlePasswordSubmit() {
		if (!email || !password) {
			error = m.auth_enter_email_password();
			return;
		}

		isLoading = true;
		error = null;

		try {
			const result = await authActions.login(email, password);
			if (result.success) {
				toast.success(m.auth_welcome_demo());
				onLogin(result.user);
			} else {
				error = result.error || m.auth_invalid_credentials();
			}
		} catch (err) {
			error = m.auth_login_failed();
			console.error('Password login error:', err);
		} finally {
			isLoading = false;
		}
	}

	async function handleOTPVerify(otp: string) {
		if (!otpId) return;

		isLoading = true;
		error = null;

		try {
			const result = await authActions.loginWithOTP(otpId, otp);
			if (result.success) {
				toast.success(m.auth_welcome_back());
				onLogin(result.user);
			} else {
				error = result.error || m.auth_code_incorrect();
			}
		} catch (err) {
			error = m.auth_otp_failed();
			console.error('OTP verification error:', err);
		} finally {
			isLoading = false;
		}
	}

	function startResendTimer() {
		resendTimer = 30; // 30 seconds
		resendInterval = setInterval(() => {
			resendTimer--;
			if (resendTimer <= 0) {
				clearInterval(resendInterval ?? undefined);
				resendInterval = null;
			}
		}, 1000);
	}

	async function handleOTPResend() {
		if (otpEmail && resendTimer <= 0) {
			await handleEmailSubmit();
		}
	}

	function backToEmail() {
		isOTPMode = false;
		isAppleReviewMode = false;
		otpId = undefined;
		otpEmail = '';
		password = '';
		error = null;
		if (resendInterval) {
			clearInterval(resendInterval);
			resendInterval = null;
		}
		resendTimer = 0;
	}
</script>

<div class="mx-auto w-full max-w-md space-y-8">
	{#if isOTPMode}
		<!-- OTP Mode with smooth transition -->
		<div in:fade={{ duration: 400, delay: 350 }} out:fade={{ duration: 300 }} class="space-y-8">
			<!-- Logo and Header for OTP -->
			<div class="space-y-4 text-center">
				<div class="flex justify-center">
					<Logo size="xl" class="drop-shadow-lg" />
				</div>

				<div>
					<h1 class="text-3xl font-bold text-gray-900 dark:text-white">
						{m.auth_check_email_title()}
					</h1>
					<p class="mt-2 text-gray-600 dark:text-gray-400">
						{m.auth_code_sent_to()}<br />
						<span class="font-medium text-gray-900 dark:text-white">{otpEmail}</span>
					</p>
				</div>
			</div>

			<!-- OTP Input -->
			<div class="space-y-6">
				<OTPInput
					email={otpEmail}
					{isLoading}
					{error}
					onVerify={handleOTPVerify}
					onResend={handleOTPResend}
					{resendTimer}
				/>
			</div>

			<Button
				type="button"
				variant="ghost"
				class="w-full text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
				onclick={backToEmail}
				disabled={isLoading}
			>
				← {m.auth_try_different_email()}
			</Button>
		</div>
	{:else if isAppleReviewMode}
		<!-- Apple Review Password Mode -->
		<div in:fade={{ duration: 400, delay: 350 }} out:fade={{ duration: 300 }} class="space-y-8">
			<!-- Logo and Header for Demo -->
			<div class="space-y-4 text-center">
				<div class="flex justify-center">
					<Logo size="xl" class="drop-shadow-lg" />
				</div>

				<div>
					<h1 class="text-3xl font-bold text-gray-900 dark:text-white">
						{m.auth_demo_access_title()}
					</h1>
					<p class="mt-2 text-gray-600 dark:text-gray-400">
						{m.auth_demo_access_welcome()}<br />
						{m.auth_demo_access_enter()}
					</p>
				</div>
			</div>

			<!-- Password Form -->
			<form onsubmit={handlePasswordSubmit} class="space-y-6">
				<div class="space-y-4">
					<!-- Email (readonly) -->
					<div class="space-y-2">
						<Label for="demo-email" class="text-sm font-medium text-gray-700 dark:text-gray-300">
							{m.login_email_label()}
						</Label>
						<div class="group relative">
							<MailIcon class="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
							<Input
								id="demo-email"
								bind:value={email}
								type="email"
								readonly
								disabled={isLoading}
								class="h-12 border-gray-200 bg-gray-100 pl-11 text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
							/>
						</div>
					</div>

					<!-- Password -->
					<div class="space-y-2">
						<Label for="demo-password" class="text-sm font-medium text-gray-700 dark:text-gray-300">
							{m.login_password_label()}
						</Label>
						<div class="group relative">
							<LockIcon
								class="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400 transition-colors duration-200 group-focus-within:text-purple-500"
							/>
							<Input
								id="demo-password"
								bind:value={password}
								type="password"
								placeholder={m.auth_demo_password_placeholder()}
								required
								disabled={isLoading}
								class="h-12 border-gray-200 bg-white pl-11 text-base text-gray-900 placeholder-gray-400 transition-all duration-200 focus:border-purple-500 focus:ring-purple-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-purple-400"
							/>
						</div>
					</div>
				</div>

				{#if error}
					<div in:fly={{ y: -10, duration: 300 }}>
						<Alert.Root
							variant="destructive"
							class="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20"
						>
							<Alert.Description class="text-red-800 dark:text-red-200">{error}</Alert.Description>
						</Alert.Root>
					</div>
				{/if}

				<Button
					type="submit"
					class="h-12 w-full rounded-lg bg-gradient-to-r from-purple-500 to-blue-600 font-medium text-white shadow-lg transition-all duration-200 hover:from-purple-600 hover:to-blue-700 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
					disabled={isLoading || !email || !password}
				>
					{#if isLoading}
						<div class="flex items-center gap-2">
							<div
								class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
							></div>
							{m.auth_signing_in()}
						</div>
					{:else}
						<div class="flex items-center gap-2">
							<LockIcon class="h-4 w-4" />
							{m.auth_sign_in_demo()}
						</div>
					{/if}
				</Button>
			</form>

			<Button
				type="button"
				variant="ghost"
				class="w-full text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
				onclick={backToEmail}
				disabled={isLoading}
			>
				← {m.auth_try_different_email()}
			</Button>
		</div>
	{:else}
		<!-- Email Entry Mode with animations -->
		<div in:fade={{ duration: 400, delay: 350 }} out:fade={{ duration: 200 }} class="space-y-8">
			<!-- Logo and Header -->
			<div class="space-y-4 text-center">
				<div class="flex justify-center">
					<Logo size="xl" class="drop-shadow-lg" />
				</div>

				<div in:fly={{ y: 20, duration: 500, delay: 400 }}>
					<h1 class="text-3xl font-bold">Paced</h1>
					<p class="mt-2 text-gray-600 dark:text-gray-400">
						{m.ready_to_build_habits()}
					</p>
				</div>
			</div>

			<!-- Email Form -->
			<form
				onsubmit={handleEmailSubmit}
				in:fly={{ y: 30, duration: 500, delay: 600 }}
				class="space-y-6"
			>
				<div class="space-y-2">
					<Label for="email" class="text-sm font-medium text-gray-700 dark:text-gray-300">
						{m.auth_your_email_label()}
					</Label>
					<div class="group relative">
						<MailIcon
							class="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400 transition-colors duration-200 group-focus-within:text-purple-500"
						/>
						<Input
							id="email"
							bind:value={email}
							type="email"
							placeholder={m.login_email_placeholder()}
							required
							disabled={isLoading}
							class="h-12 border-gray-200 bg-white pl-11 text-base text-gray-900 placeholder-gray-400 transition-all duration-200 focus:border-purple-500 focus:ring-purple-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-purple-400"
						/>
					</div>
				</div>

				{#if error}
					<div in:fly={{ y: -10, duration: 300 }}>
						<Alert.Root
							variant="destructive"
							class="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20"
						>
							<Alert.Description class="text-red-800 dark:text-red-200">{error}</Alert.Description>
						</Alert.Root>
					</div>
				{/if}

				<Button
					type="submit"
					class="group h-12 w-full rounded-lg bg-gradient-to-r from-purple-500 to-blue-600 font-medium text-white shadow-lg transition-all duration-200 hover:from-purple-600 hover:to-blue-700 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
					disabled={isLoading || !email || !email.includes('@')}
				>
					{#if isLoading}
						<div class="flex items-center gap-2">
							<div
								class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
							></div>
							{m.auth_sending_magic_link()}
						</div>
					{:else}
						<div class="flex items-center gap-2">
							<Sparkles class="h-4 w-4 transition-transform duration-200 group-hover:rotate-12" />
							{m.send_magic_link_button()}
						</div>
					{/if}
				</Button>

				<!-- Fun footer -->
				<div class="text-center">
					<p class="text-sm text-gray-500 dark:text-gray-400">
						{m.no_passwords_just_magic_message()}
					</p>
				</div>
			</form>
		</div>
	{/if}
</div>
