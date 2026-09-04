<script lang="ts">
	import { fade, scale } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import { AlertTriangle, Trash2, X } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button/index.js';
	import { authActions, getUser, getIsLoading } from '$lib/stores/auth-pocketbase.svelte';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';

	let { open = $bindable(false) } = $props();

	let confirmationText = $state('');
	let isDeleting = $state(false);
	let confirmationInputRef = $state<HTMLInputElement | undefined>(undefined);

	const user = $derived(getUser());
	const isLoading = $derived(getIsLoading());
	const CONFIRMATION_TEXT = 'DELETE MY ACCOUNT';
	const isConfirmed = $derived(confirmationText === CONFIRMATION_TEXT);

	function resetForm() {
		confirmationText = '';
		isDeleting = false;
	}

	function closeModal() {
		open = false;
		resetForm();
	}

	// Handle escape key to close modal
	$effect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key === 'Escape' && open) {
				closeModal();
			}
		}

		if (open) {
			document.addEventListener('keydown', handleKeyDown);
			return () => {
				document.removeEventListener('keydown', handleKeyDown);
			};
		}
	});

	// Handle autofocus when modal opens
	$effect(() => {
		if (open) {
			requestAnimationFrame(() => {
				if (confirmationInputRef) {
					confirmationInputRef.focus();
				}
			});
		}
	});

	async function handleDeleteAccount(e: Event) {
		e.preventDefault();
		if (!isConfirmed || isDeleting) return;

		isDeleting = true;

		try {
			const result = await authActions.deleteAccount();

			if (result.success) {
				closeModal();
				await goto('/', { replaceState: true });
			} else {
				toast.error(result.error || 'Failed to delete account');
			}
		} catch (error) {
			console.error('Delete account error:', error);
			toast.error('An unexpected error occurred');
		} finally {
			isDeleting = false;
		}
	}
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[10vh] sm:items-center sm:pt-4"
		in:fade={{ duration: 200, easing: quintOut }}
		out:fade={{ duration: 150, easing: quintOut }}
	>
		<!-- Backdrop -->
		<div
			class="fixed inset-0 bg-black/50 dark:bg-black/50"
			role="button"
			aria-label="Close modal"
			tabindex="0"
			onclick={closeModal}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					closeModal();
				}
			}}
			in:fade={{ duration: 200, easing: quintOut }}
			out:fade={{ duration: 150, easing: quintOut }}
		></div>

		<!-- Modal -->
		<div
			class="relative w-full max-w-md rounded-xl border border-border bg-card shadow-2xl"
			in:scale={{ duration: 300, easing: quintOut, start: 0.8 }}
			out:scale={{ duration: 200, easing: quintOut, start: 0.8 }}
			style="transform-origin: center bottom;"
		>
			<!-- Form -->
			<form onsubmit={handleDeleteAccount} class="space-y-0">
				<!-- Header -->
				<div class="flex items-start justify-between p-6 pb-4">
					<div class="flex items-center text-destructive">
						<AlertTriangle class="mr-2 h-5 w-5" />
						<h2 class="text-lg font-medium">Delete Account</h2>
					</div>
					<button
						type="button"
						aria-label="Close modal"
						onclick={closeModal}
						class="rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground"
					>
						<X class="h-5 w-5" />
					</button>
				</div>

				<!-- Content -->
				<div class="space-y-4 px-6">
					<p class="text-card-foreground">
						This action cannot be undone. This will permanently delete your account and all of your
						data including:
					</p>

					<div class="rounded-lg border border-destructive/20 bg-destructive/10 p-4">
						<ul class="space-y-1 text-sm text-foreground">
							<li>• All your habits and completion history</li>
							<li>• All your tasks and projects</li>
							<li>• Your account settings and preferences</li>
							<li>• Any other personal data associated with your account</li>
						</ul>
					</div>

					{#if user?.email}
						<div class="text-sm text-muted-foreground">
							<strong>Account:</strong>
							{user.email}
						</div>
					{/if}

					<div class="space-y-2">
						<label for="confirmation" class="text-sm font-medium text-muted-foreground">
							Type <strong class="text-destructive">{CONFIRMATION_TEXT}</strong> to confirm:
						</label>
						<input
							bind:this={confirmationInputRef}
							id="confirmation"
							bind:value={confirmationText}
							placeholder="Type to confirm deletion"
							class="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring"
							disabled={isDeleting || isLoading}
						/>
					</div>
				</div>

				<!-- Footer -->
				<div class="flex flex-col gap-2 border-t border-border px-6 py-4 sm:flex-row">
					<Button
						type="button"
						variant="outline"
						disabled={isDeleting || isLoading}
						onclick={closeModal}
						class="order-2 flex-1 sm:order-1 sm:flex-none"
					>
						Cancel
					</Button>
					<button
						type="submit"
						disabled={!isConfirmed || isDeleting || isLoading}
						class="order-1 flex flex-1 items-center justify-center rounded-lg bg-destructive px-6 py-2 text-sm font-medium text-destructive-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:order-2 sm:flex-none"
					>
						{#if isDeleting}
							<div
								class="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
							></div>
							Deleting...
						{:else}
							<Trash2 class="mr-2 h-4 w-4" />
							Delete Account Permanently
						{/if}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
