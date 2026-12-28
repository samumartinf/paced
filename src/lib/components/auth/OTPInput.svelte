<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Label } from '$lib/components/ui/label';
	import * as Alert from '$lib/components/ui/alert';
	import * as InputOTP from '$lib/components/ui/input-otp';
	import * as m from '$lib/paraglide/messages';

	let {
		email,
		onVerify,
		onResend,
		isLoading = false,
		error = null,
		resendTimer = 0
	}: {
		email: string;
		onVerify: (otp: string) => Promise<void>;
		onResend: () => Promise<void>;
		isLoading?: boolean;
		error?: string | null;
		resendTimer?: number;
	} = $props();

	let otpValue = $state('');

	// Auto-submit when 6 digits are entered
	$effect(() => {
		if (otpValue.length === 6) {
			handleVerify();
		}
	});

	async function handleVerify() {
		if (otpValue.length === 6) {
			await onVerify(otpValue);
		}
	}

	async function handleResend() {
		// Clear current input
		otpValue = '';
		await onResend();
	}
</script>

<div class="space-y-6">
	<div class="space-y-4">
		<Label class="block text-center text-sm font-medium text-gray-700 dark:text-gray-300">
			{m.auth_enter_code()}
		</Label>

		<div class="flex justify-center">
			<InputOTP.Root
				bind:value={otpValue}
				maxlength={6}
				disabled={isLoading}
				autocomplete="one-time-code"
			>
				{#snippet children({ cells })}
					<InputOTP.Group>
						{#each cells.slice(0, 3) as cell}
							<InputOTP.Slot {cell} />
						{/each}
					</InputOTP.Group>
					<InputOTP.Separator />
					<InputOTP.Group>
						{#each cells.slice(3, 6) as cell}
							<InputOTP.Slot {cell} />
						{/each}
					</InputOTP.Group>
				{/snippet}
			</InputOTP.Root>
		</div>

		{#if error}
			<Alert.Root
				variant="destructive"
				class="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20"
			>
				<Alert.Description class="text-red-800 dark:text-red-200">{error}</Alert.Description>
			</Alert.Root>
		{/if}

		<Button
			onclick={handleVerify}
			class="h-12 w-full rounded-lg bg-gradient-to-r from-purple-500 to-blue-600 font-medium text-white shadow-lg transition-all duration-200 hover:from-purple-600 hover:to-blue-700 hover:shadow-xl disabled:opacity-50"
			disabled={isLoading || otpValue.length < 6}
		>
			{#if isLoading}
				<div class="flex items-center gap-2">
					<div
						class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
					></div>
					{m.auth_verifying()}
				</div>
			{:else}
				{m.auth_verify_sign_in()}
			{/if}
		</Button>

		<div class="text-center">
			<p class="text-sm text-gray-500 dark:text-gray-400">
				{m.auth_no_code()}
				<button
					type="button"
					class="ml-1 font-medium text-purple-600 underline hover:text-purple-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-purple-400 dark:hover:text-purple-300"
					onclick={handleResend}
					disabled={isLoading || resendTimer > 0}
				>
					{resendTimer > 0 ? m.auth_resend_in({ seconds: String(resendTimer) }) : m.auth_resend()}
				</button>
			</p>
		</div>
	</div>
</div>
