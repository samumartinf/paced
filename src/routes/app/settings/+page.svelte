<script lang="ts">
	import * as m from '$lib/paraglide/messages';
	import { Bot, ArrowRight, Database, AlertTriangle, Heart, User } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { Button } from '$lib/components/ui/button';
	import { authActions, getUser } from '$lib/stores/auth-pocketbase.svelte';

	let showResetConfirm = $state(false);
	let resetting = $state(false);

	let user = $derived(getUser());
	let nameDraft = $state('');
	let nameDirty = $state(false);
	let savingName = $state(false);

	$effect(() => {
		if (!nameDirty) nameDraft = user?.name ?? '';
	});

	async function saveName() {
		if (savingName) return;
		savingName = true;
		try {
			await authActions.updateDisplayName(nameDraft);
			nameDirty = false;
			toast.success(m.settings_name_saved());
		} catch (err) {
			console.error('Failed to save display name:', err);
			toast.error(m.settings_name_save());
		} finally {
			savingName = false;
		}
	}

	async function resetLocalData() {
		resetting = true;
		try {
			await new Promise<void>((resolve, reject) => {
				const req = indexedDB.deleteDatabase('PacedDB');
				req.onsuccess = () => resolve();
				req.onerror = () => reject(req.error);
				req.onblocked = () => reject(new Error('Database blocked — close other tabs'));
			});
		} catch (e) {
			console.error('Failed to reset local data:', e);
			resetting = false;
			showResetConfirm = false;
			return;
		}
		window.location.reload();
	}
</script>

<svelte:head>
	<title>{m.settings_title()}</title>
</svelte:head>

<div class="h-full overflow-y-auto bg-background">
	<div class="container mx-auto max-w-3xl px-4 py-8 sm:py-12">
		<!-- Header -->
		<div class="mb-8">
			<h1 class="text-3xl font-bold tracking-tight">{m.settings_title()}</h1>
			<p class="mt-2 text-muted-foreground">Manage your account and integrations.</p>
		</div>

		<!-- Settings sections -->
		<div class="space-y-4">
			<!-- Connect AI card -->
			<button
				onclick={() => goto('/app/settings/connect')}
				class="w-full rounded-xl border border-border bg-card p-5 text-left shadow-sm transition-colors hover:bg-accent/50"
			>
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-3">
						<div class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
							<Bot class="h-5 w-5 text-primary" />
						</div>
						<div>
							<h2 class="font-semibold">{m.settings_connect_ai()}</h2>
							<p class="text-sm text-muted-foreground">
								Let your AI assistant help manage your habits and tasks
							</p>
						</div>
					</div>
					<ArrowRight class="h-5 w-5 text-muted-foreground" />
				</div>
			</button>

			<!-- Profile card -->
			<div class="rounded-xl border border-border bg-card p-5 shadow-sm">
				<div class="mb-4 flex items-center gap-3">
					<div class="flex h-10 w-10 items-center justify-center rounded-full bg-sky-500/10">
						<User class="h-5 w-5 text-sky-500" />
					</div>
					<div>
						<h2 class="font-semibold">{m.settings_profile_title()}</h2>
						<p class="text-sm text-muted-foreground">{m.settings_profile_desc()}</p>
					</div>
				</div>
				<form
					class="flex items-center gap-2"
					onsubmit={(e) => {
						e.preventDefault();
						saveName();
					}}
				>
					<input
						type="text"
						autocomplete="name"
						placeholder={m.settings_name_placeholder()}
						bind:value={nameDraft}
						oninput={() => (nameDirty = true)}
						class="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
					/>
					<Button type="submit" class="h-11 shrink-0" disabled={savingName || !nameDirty}>
						{m.settings_name_save()}
					</Button>
				</form>
			</div>

			<!-- Support Paced card -->
			<a
				href="/support"
				class="block rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:bg-accent/50"
			>
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-3">
						<div class="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/10">
							<Heart class="h-5 w-5 text-rose-500" />
						</div>
						<div>
							<h2 class="font-semibold">{m.settings_support_title()}</h2>
							<p class="text-sm text-muted-foreground">{m.settings_support_desc()}</p>
						</div>
					</div>
					<ArrowRight class="h-5 w-5 text-muted-foreground" />
				</div>
			</a>

			<!-- Data section -->
			<div class="rounded-xl border border-border bg-card p-5 shadow-sm">
				<div class="mb-4 flex items-center gap-3">
					<div class="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/10">
						<Database class="h-5 w-5 text-amber-500" />
					</div>
					<div>
						<h2 class="font-semibold">Local Data</h2>
						<p class="text-sm text-muted-foreground">
							Manage your offline data. Your server data is never affected.
						</p>
					</div>
				</div>

				{#if showResetConfirm}
					<div
						class="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30"
					>
						<div class="mb-3 flex items-start gap-2">
							<AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
							<div>
								<p class="font-medium text-amber-900 dark:text-amber-100">Reset all local data?</p>
								<p class="mt-1 text-sm text-amber-700 dark:text-amber-300">
									This deletes your offline database and pulls fresh data from the server. Any
									unsynced changes will be lost.
								</p>
							</div>
						</div>
						<div class="flex gap-2">
							<button
								onclick={resetLocalData}
								disabled={resetting}
								class="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
							>
								{resetting ? 'Resetting...' : 'Yes, reset'}
							</button>
							<button
								onclick={() => (showResetConfirm = false)}
								disabled={resetting}
								class="rounded-md border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
							>
								Cancel
							</button>
						</div>
					</div>
				{:else}
					<button
						onclick={() => (showResetConfirm = true)}
						class="rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						Reset Local Data
					</button>
				{/if}
			</div>
		</div>
	</div>
</div>
