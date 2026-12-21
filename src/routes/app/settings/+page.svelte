<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto, replaceState } from '$app/navigation';
	import { mode, setMode } from 'mode-watcher';
	import {
		User,
		SlidersHorizontal,
		Sparkles,
		Heart,
		Database,
		LogOut,
		Search,
		Sun,
		Moon,
		Monitor,
		RotateCcw,
		GraduationCap,
		Trash2,
		AlertTriangle
	} from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { toast } from 'svelte-sonner';
	import * as m from '$lib/paraglide/messages';
	import { getLocale, setLocale, locales } from '$lib/paraglide/runtime';
	import { authActions, getUser } from '$lib/stores/auth-pocketbase.svelte';
	import { pb } from '$lib/pocketbase';
	import DeleteAccountModal from '$lib/components/auth/DeleteAccountModal.svelte';
	import SettingsAiAccess from '$lib/components/settings/SettingsAiAccess.svelte';

	type SectionId = 'profile' | 'preferences' | 'ai' | 'support' | 'data' | 'account';
	const SECTION_IDS: SectionId[] = ['profile', 'preferences', 'ai', 'support', 'data', 'account'];

	let section = $state<SectionId>('profile');
	let query = $state('');
	let showDeleteAccountModal = $state(false);

	const sections = $derived([
		{ id: 'profile' as const, label: m.settings_nav_profile(), icon: User },
		{ id: 'preferences' as const, label: m.settings_nav_preferences(), icon: SlidersHorizontal },
		{ id: 'ai' as const, label: m.settings_nav_ai(), icon: Sparkles },
		{ id: 'support' as const, label: m.settings_nav_support(), icon: Heart },
		{ id: 'data' as const, label: m.settings_nav_data(), icon: Database },
		{ id: 'account' as const, label: m.settings_nav_account(), icon: LogOut }
	]);

	const results = $derived(
		query.trim()
			? sections.filter((s) => s.label.toLowerCase().includes(query.trim().toLowerCase()))
			: []
	);

	onMount(() => {
		const initial = page.url.searchParams.get('section');
		if (initial && (SECTION_IDS as string[]).includes(initial)) section = initial as SectionId;
	});

	function select(id: SectionId) {
		section = id;
		query = '';
		try {
			replaceState(`/app/settings?section=${id}`, {});
		} catch {
			/* prerendered page without router state — ignore */
		}
	}

	// ----- profile -----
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

	// ----- preferences -----
	const themeOptions = $derived([
		{ id: 'light' as const, label: m.settings_theme_light(), icon: Sun },
		{ id: 'dark' as const, label: m.settings_theme_dark(), icon: Moon },
		{ id: 'system' as const, label: m.settings_theme_system(), icon: Monitor }
	]);

	const currentMode = $derived(mode.current);
	const locale = $derived(getLocale());

	function handleLanguageChange(value: string) {
		setLocale(value as (typeof locales)[number]);
	}

	function getLanguageName(code: string) {
		switch (code) {
			case 'en':
				return 'English';
			case 'es':
				return 'Español';
			default:
				return code;
		}
	}

	// ----- data -----
	let showResetConfirm = $state(false);
	let resetting = $state(false);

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

	// ----- account -----
	async function handleLogout() {
		try {
			await authActions.logout();
			goto('/', { replaceState: true });
		} catch (error) {
			console.error('Logout error:', error);
		}
	}

	async function handleReplayWalkthrough() {
		if (!user) return;
		try {
			await pb.collection('users').update(user.id, { onboardingComplete: false });
			goto('/app/onboarding');
		} catch (error) {
			console.error('Failed to reset onboarding:', error);
		}
	}
</script>

<svelte:head>
	<title>{m.settings_title()}</title>
</svelte:head>

<div class="flex h-full min-h-0 flex-col bg-background sm:flex-row">
	<!-- Section nav: horizontal strip on phones, sidebar from sm up -->
	<nav
		class="flex shrink-0 gap-1 overflow-x-auto border-b border-border p-2 sm:w-56 sm:flex-col sm:overflow-y-auto sm:border-b-0 sm:border-r sm:p-3"
		aria-label={m.settings_title()}
	>
		<p
			class="hidden px-2.5 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:block"
		>
			{m.settings_title()}
		</p>
		{#each sections as s (s.id)}
			<button
				type="button"
				onclick={() => select(s.id)}
				aria-current={section === s.id ? 'page' : undefined}
				class="flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm transition-colors sm:min-h-0 sm:w-full sm:py-2 {section ===
				s.id
					? 'bg-muted font-medium text-foreground'
					: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
			>
				<s.icon class="h-4 w-4 shrink-0" />
				{s.label}
			</button>
		{/each}
		<p class="mt-auto hidden px-2.5 pt-4 text-xs text-muted-foreground sm:block">
			v{__APP_VERSION__}
		</p>
	</nav>

	<main class="min-h-0 flex-1 overflow-y-auto">
		<div class="mx-auto w-full max-w-2xl px-4 py-6 sm:px-8 sm:py-10">
			<!-- Search -->
			<div class="relative mb-6">
				<Search
					class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
				/>
				<input
					type="search"
					bind:value={query}
					placeholder={m.settings_search_placeholder()}
					aria-label={m.settings_search_placeholder()}
					class="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-base outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
					onkeydown={(e) => {
						if (e.key === 'Enter' && results.length) select(results[0].id);
						if (e.key === 'Escape') query = '';
					}}
				/>
				{#if query.trim()}
					<div
						class="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-border bg-popover shadow-md"
					>
						{#if results.length === 0}
							<p class="px-3 py-2.5 text-sm text-muted-foreground">
								{m.settings_search_no_results()}
							</p>
						{:else}
							{#each results as r (r.id)}
								<button
									type="button"
									onclick={() => select(r.id)}
									class="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-muted"
								>
									<r.icon class="h-4 w-4 text-muted-foreground" />
									{r.label}
								</button>
							{/each}
						{/if}
					</div>
				{/if}
			</div>

			{#if section === 'profile'}
				<section>
					<h2 class="text-lg font-semibold tracking-tight">{m.settings_profile_title()}</h2>
					<p class="mt-1 text-sm text-muted-foreground">{m.settings_profile_desc()}</p>

					<form
						class="mt-5 rounded-xl border border-border bg-card p-4"
						onsubmit={(e) => {
							e.preventDefault();
							saveName();
						}}
					>
						<label
							for="display-name"
							class="mb-1.5 block text-xs font-medium text-muted-foreground"
						>
							{m.settings_name_label()}
						</label>
						<div class="flex items-center gap-2">
							<input
								id="display-name"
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
						</div>
						<p class="mt-2 text-xs text-muted-foreground">{m.settings_profile_hint()}</p>
					</form>

					<div
						class="mt-3 flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4"
					>
						<div class="min-w-0">
							<p class="text-sm font-medium">{m.settings_email_label()}</p>
							<p class="truncate text-sm text-muted-foreground">{user?.email ?? ''}</p>
						</div>
						<span class="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
							{m.settings_email_note()}
						</span>
					</div>
				</section>
			{:else if section === 'preferences'}
				<section>
					<h2 class="text-lg font-semibold tracking-tight">{m.settings_nav_preferences()}</h2>
					<p class="mt-1 text-sm text-muted-foreground">{m.settings_preferences_desc()}</p>

					<div
						class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
					>
						<div>
							<p class="text-sm font-medium">{m.settings_theme_title()}</p>
							<p class="text-sm text-muted-foreground">{m.settings_theme_desc()}</p>
						</div>
						<div
							role="group"
							aria-label={m.settings_theme_title()}
							class="inline-flex rounded-lg border border-border bg-muted p-0.5"
						>
							{#each themeOptions as t (t.id)}
								<button
									type="button"
									onclick={() => setMode(t.id)}
									aria-pressed={currentMode === t.id}
									class="flex h-10 items-center gap-1.5 rounded-md px-3 text-sm transition-colors {currentMode ===
									t.id
										? 'bg-background font-medium text-foreground shadow-sm'
										: 'text-muted-foreground hover:text-foreground'}"
								>
									<t.icon class="h-4 w-4" />
									{t.label}
								</button>
							{/each}
						</div>
					</div>

					<div
						class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
					>
						<div>
							<p class="text-sm font-medium">{m.settings_language()}</p>
							<p class="text-sm text-muted-foreground">{m.settings_language_desc()}</p>
						</div>
						<select
							value={locale}
							aria-label={m.settings_language()}
							onchange={(e) => handleLanguageChange(e.currentTarget.value)}
							class="h-11 rounded-lg border border-input bg-background px-3 text-base outline-none focus:ring-1 focus:ring-ring"
						>
							{#each locales as code}
								<option value={code}>{getLanguageName(code)}</option>
							{/each}
						</select>
					</div>
				</section>
			{:else if section === 'ai'}
				<section>
					<h2 class="text-lg font-semibold tracking-tight">{m.settings_nav_ai()}</h2>
					<div class="mt-4">
						<SettingsAiAccess />
					</div>
				</section>
			{:else if section === 'support'}
				<section>
					<h2 class="text-lg font-semibold tracking-tight">{m.settings_support_title()}</h2>
					<p class="mt-1 text-sm text-muted-foreground">{m.settings_support_desc()}</p>

					<div class="mt-5 flex items-center gap-3 rounded-xl border border-border bg-card p-4">
						<div
							class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500/10"
						>
							<Heart class="h-5 w-5 text-rose-500" />
						</div>
						<p class="text-sm text-muted-foreground">{m.settings_support_plans()}</p>
					</div>

					<Button href="/support" class="mt-3 h-11 w-full sm:w-auto">
						{m.settings_support_cta()}
					</Button>
				</section>
			{:else if section === 'data'}
				<section>
					<h2 class="text-lg font-semibold tracking-tight">{m.settings_nav_data()}</h2>
					<p class="mt-1 text-sm text-muted-foreground">{m.settings_data_desc()}</p>

					<div class="mt-5 rounded-xl border border-border bg-card p-4">
						{#if showResetConfirm}
							<div
								class="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30"
							>
								<div class="mb-3 flex items-start gap-2">
									<AlertTriangle
										class="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
									/>
									<div>
										<p class="font-medium text-amber-900 dark:text-amber-100">
											{m.settings_data_reset_confirm_title()}
										</p>
										<p class="mt-1 text-sm text-amber-700 dark:text-amber-300">
											{m.settings_data_reset_confirm_desc()}
										</p>
									</div>
								</div>
								<div class="flex gap-2">
									<button
										onclick={resetLocalData}
										disabled={resetting}
										class="h-11 flex-1 rounded-lg bg-amber-600 px-4 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50 sm:flex-none"
									>
										{resetting
											? m.settings_data_resetting()
											: m.settings_data_reset_confirm_action()}
									</button>
									<button
										onclick={() => (showResetConfirm = false)}
										disabled={resetting}
										class="h-11 flex-1 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-accent disabled:opacity-50 sm:flex-none"
									>
										{m.settings_data_cancel()}
									</button>
								</div>
							</div>
						{:else}
							<div class="flex flex-wrap items-center justify-between gap-3">
								<div class="min-w-0 flex-1">
									<p class="text-sm font-medium">{m.settings_data_reset_title()}</p>
									<p class="text-sm text-muted-foreground">{m.settings_data_reset_desc()}</p>
								</div>
								<Button
									variant="outline"
									class="h-11 shrink-0"
									onclick={() => (showResetConfirm = true)}
								>
									<RotateCcw class="h-4 w-4" />
									{m.settings_data_reset_action()}
								</Button>
							</div>
						{/if}
					</div>
				</section>
			{:else if section === 'account'}
				<section>
					<h2 class="text-lg font-semibold tracking-tight">{m.settings_nav_account()}</h2>
					<p class="mt-1 text-sm text-muted-foreground">{m.settings_account_desc()}</p>

					<div class="mt-5 overflow-hidden rounded-xl border border-border bg-card">
						<div class="flex items-center justify-between gap-4 border-b border-border p-4">
							<div class="flex min-w-0 items-center gap-3">
								<GraduationCap class="h-5 w-5 shrink-0 text-muted-foreground" />
								<div class="min-w-0">
									<p class="text-sm font-medium">{m.settings_replay_walkthrough()}</p>
									<p class="text-sm text-muted-foreground">{m.settings_walkthrough_desc()}</p>
								</div>
							</div>
							<Button variant="outline" class="h-11 shrink-0" onclick={handleReplayWalkthrough}>
								{m.settings_walkthrough_action()}
							</Button>
						</div>

						<div class="flex items-center justify-between gap-4 border-b border-border p-4">
							<div class="flex min-w-0 items-center gap-3">
								<LogOut class="h-5 w-5 shrink-0 text-muted-foreground" />
								<div class="min-w-0">
									<p class="text-sm font-medium">{m.settings_logout()}</p>
									<p class="text-sm text-muted-foreground">{m.settings_logout_desc()}</p>
								</div>
							</div>
							<Button variant="outline" class="h-11 shrink-0" onclick={handleLogout}>
								{m.settings_logout()}
							</Button>
						</div>

						<div class="flex items-center justify-between gap-4 p-4">
							<div class="flex min-w-0 items-center gap-3">
								<Trash2 class="h-5 w-5 shrink-0 text-destructive" />
								<div class="min-w-0">
									<p class="text-sm font-medium text-destructive">{m.settings_delete_title()}</p>
									<p class="text-sm text-muted-foreground">{m.settings_delete_desc()}</p>
								</div>
							</div>
							<Button
								variant="outline"
								class="h-11 shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
								onclick={() => (showDeleteAccountModal = true)}
							>
								{m.settings_delete_action()}
							</Button>
						</div>
					</div>
				</section>
			{/if}
		</div>
	</main>
</div>

<DeleteAccountModal bind:open={showDeleteAccountModal} />
