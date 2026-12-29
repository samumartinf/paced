<script lang="ts">
	import { onMount } from 'svelte';
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import { goto, replaceState } from '$app/navigation';
	import { setMode, userPrefersMode } from 'mode-watcher';
	import {
		User,
		Sparkles,
		Heart,
		LogOut,
		Search,
		Sun,
		Moon,
		Monitor,
		Languages,
		RotateCcw,
		ArrowDownUp,
		GraduationCap,
		Trash2,
		AlertTriangle,
		Check,
		ChevronLeft,
		Shuffle
	} from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { toast } from 'svelte-sonner';
	import * as m from '$lib/paraglide/messages';
	import { getLocale, setLocale, locales } from '$lib/paraglide/runtime';
	import { authActions, getUser } from '$lib/stores/auth-pocketbase.svelte';
	import { pb } from '$lib/pocketbase';
	import DeleteAccountModal from '$lib/components/auth/DeleteAccountModal.svelte';
	import SettingsAiAccess from '$lib/components/settings/SettingsAiAccess.svelte';
	import SettingsSupport from '$lib/components/settings/SettingsSupport.svelte';
	import SettingsDataTransfer from '$lib/components/settings/SettingsDataTransfer.svelte';
	import ServerPicker from '$lib/components/auth/ServerPicker.svelte';
	import SettingsRow from '$lib/components/settings/SettingsRow.svelte';
	import { animateIn, isPhoneViewport, DUR } from '$lib/utils/motion';
	import { isRotateTasksEnabled, setRotateTasksEnabled } from '$lib/utils/rotate-preference';
	import { syncEngine } from '$lib/db/sync-engine';
	import { countUnsyncedChanges } from '$lib/db/local-data';

	type DetailId =
		'profile' | 'appearance' | 'language' | 'today' | 'ai' | 'support' | 'data' | 'transfer';
	type GroupId = 'account' | 'preferences' | 'integrations' | 'data' | 'danger';
	const GROUP_ORDER: GroupId[] = ['account', 'preferences', 'integrations', 'data', 'danger'];

	// Old ?section= values (from the sidebar version) still resolve.
	const SECTION_ALIASES: Record<string, DetailId> = {
		profile: 'profile',
		preferences: 'appearance',
		appearance: 'appearance',
		language: 'language',
		today: 'today',
		ai: 'ai',
		data: 'data',
		transfer: 'transfer',
		export: 'transfer',
		import: 'transfer',
		account: 'profile',
		support: 'support'
	};

	let detail = $state<DetailId | null>(null);
	// 'Change task order daily' — client flag (docs/design/today-view.md §4)
	let rotateTasks = $state(false);
	let query = $state('');
	let isWide = $state(false);
	let showDeleteAccountModal = $state(false);

	// Push/pop motion for the drill-down. Phones slide the detail in from the
	// right and settle the list back in from the left; desktop crossfades.
	let listPaneEl = $state<HTMLDivElement | null>(null);
	let detailContentEl = $state<HTMLDivElement | null>(null);
	let prevDetail: DetailId | null = null;
	const pageEnteredAt = typeof performance !== 'undefined' ? performance.now() : 0;

	$effect(() => {
		const d = detail;
		if (d === prevDetail) return;
		const wasDetail = prevDetail;
		prevDetail = d;
		// Initial selection on mount: the route transition already covers it.
		if (performance.now() - pageEnteredAt < 400) return;

		if (d === null) {
			animateIn(listPaneEl, { x: -10, duration: DUR.base });
		} else if (wasDetail !== null || isPhoneViewport()) {
			animateIn(
				detailContentEl,
				isPhoneViewport() ? { x: 14, duration: DUR.base } : { duration: DUR.base }
			);
		}
	});

	onMount(() => {
		const mq = window.matchMedia('(min-width: 768px)');
		isWide = mq.matches;
		rotateTasks = isRotateTasksEnabled();
		const onChange = (e: MediaQueryListEvent) => (isWide = e.matches);
		mq.addEventListener('change', onChange);

		const initial = page.url.searchParams.get('section');
		if (initial && SECTION_ALIASES[initial]) detail = SECTION_ALIASES[initial];
		if (isWide && !detail) detail = 'profile';

		return () => mq.removeEventListener('change', onChange);
	});

	$effect(() => {
		if (isWide && !detail) detail = 'profile';
	});

	function toggleRotateTasks() {
		rotateTasks = !rotateTasks;
		setRotateTasksEnabled(rotateTasks);
	}

	function openDetail(id: DetailId) {
		detail = id;
		query = '';
		try {
			replaceState(`/app/settings?section=${id}`, {});
		} catch {
			/* prerendered page without router state — ignore */
		}
	}

	function back() {
		detail = null;
		query = '';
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

	// The stored preference ('light' | 'dark' | 'system') — not the effective mode,
	// so the System option shows as selected when it is.
	const currentMode = $derived(userPrefersMode.current);
	const currentThemeLabel = $derived(
		themeOptions.find((t) => t.id === currentMode)?.label ?? m.settings_theme_system()
	);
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
	let showLogoutConfirm = $state(false);
	let logoutPending = $state(0);
	let loggingOut = $state(false);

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
	async function handleLogout(force = false) {
		loggingOut = true;
		try {
			const result = await authActions.logout({ force });
			if (result?.needsConfirmation) {
				logoutPending = result.pending ?? 0;
				showLogoutConfirm = true;
				return;
			}
			goto('/', { replaceState: true });
		} catch (error) {
			console.error('Logout error:', error);
		} finally {
			loggingOut = false;
		}
	}

	async function syncThenLogout() {
		loggingOut = true;
		await syncEngine.sync().catch(() => {});
		const left = await countUnsyncedChanges();
		loggingOut = false;
		if (left === 0) {
			showLogoutConfirm = false;
			await handleLogout(true);
		} else {
			logoutPending = left;
			toast.warning(m.settings_logout_confirm_still_unsynced({ count: left }));
		}
	}

	async function discardAndLogout() {
		showLogoutConfirm = false;
		await handleLogout(true);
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

	// ----- rows -----
	interface Row {
		id: string;
		group: GroupId;
		label: string;
		value?: string;
		icon: Component<{ class?: string }>;
		iconClass: string;
		chevron?: boolean;
		destructive?: boolean;
		action: () => void;
	}

	function groupLabel(id: GroupId): string {
		switch (id) {
			case 'account':
				return m.settings_nav_account();
			case 'preferences':
				return m.settings_nav_preferences();
			case 'integrations':
				return m.settings_group_integrations();
			case 'data':
				return m.settings_group_data();
			case 'danger':
				return '';
		}
	}

	const rows = $derived<Row[]>([
		{
			id: 'profile',
			group: 'account',
			label: m.settings_nav_profile(),
			value: user?.name || user?.email || '',
			icon: User,
			iconClass: 'bg-sky-500 text-white',
			chevron: true,
			action: () => openDetail('profile')
		},
		{
			id: 'walkthrough',
			group: 'account',
			label: m.settings_replay_walkthrough(),
			icon: GraduationCap,
			iconClass: 'bg-purple-500 text-white',
			action: handleReplayWalkthrough
		},
		{
			id: 'logout',
			group: 'danger',
			label: m.settings_logout(),
			icon: LogOut,
			iconClass: 'bg-destructive/10 text-destructive',
			destructive: true,
			action: () => handleLogout()
		},
		{
			id: 'delete',
			group: 'danger',
			label: m.settings_delete_title(),
			icon: Trash2,
			iconClass: 'bg-destructive/10 text-destructive',
			destructive: true,
			action: () => (showDeleteAccountModal = true)
		},
		{
			id: 'appearance',
			group: 'preferences',
			label: m.settings_appearance_title(),
			value: currentThemeLabel,
			icon: Monitor,
			iconClass: 'bg-indigo-500 text-white',
			chevron: true,
			action: () => openDetail('appearance')
		},
		{
			id: 'language',
			group: 'preferences',
			label: m.settings_language(),
			value: getLanguageName(locale),
			icon: Languages,
			iconClass: 'bg-teal-500 text-white',
			chevron: true,
			action: () => openDetail('language')
		},
		{
			id: 'today',
			group: 'preferences',
			label: m.settings_today_title(),
			value: rotateTasks ? m.settings_on() : m.settings_off(),
			icon: Shuffle,
			iconClass: 'bg-orange-500 text-white',
			chevron: true,
			action: () => openDetail('today')
		},
		{
			id: 'ai',
			group: 'integrations',
			label: m.settings_nav_ai(),
			icon: Sparkles,
			iconClass: 'bg-violet-500 text-white',
			chevron: true,
			action: () => openDetail('ai')
		},
		{
			id: 'support',
			group: 'integrations',
			label: m.settings_nav_support(),
			icon: Heart,
			iconClass: 'bg-rose-500 text-white',
			chevron: true,
			action: () => openDetail('support')
		},
		{
			id: 'transfer',
			group: 'data',
			label: m.settings_transfer_title(),
			icon: ArrowDownUp,
			iconClass: 'bg-blue-500 text-white',
			chevron: true,
			action: () => openDetail('transfer')
		},
		{
			id: 'reset',
			group: 'data',
			label: m.settings_data_reset_title(),
			icon: RotateCcw,
			iconClass: 'bg-amber-500 text-white',
			chevron: true,
			action: () => openDetail('data')
		}
	]);

	const filtered = $derived(
		query.trim()
			? rows.filter(
					(r) =>
						r.label.toLowerCase().includes(query.trim().toLowerCase()) ||
						groupLabel(r.group).toLowerCase().includes(query.trim().toLowerCase())
				)
			: rows
	);

	const grouped = $derived(
		GROUP_ORDER.map((g) => ({
			id: g,
			label: groupLabel(g),
			rows: filtered.filter((r) => r.group === g)
		})).filter((g) => g.rows.length > 0)
	);

	const showList = $derived(isWide || detail === null);
	const showDetail = $derived(isWide || detail !== null);
</script>

<svelte:head>
	<title>{m.settings_title()}</title>
</svelte:head>

<div class="flex h-full min-h-0 bg-background">
	<!-- List column (full screen on phones, left panel from md up) -->
	{#if showList}
		<div
			bind:this={listPaneEl}
			class="flex min-h-0 w-full min-w-0 flex-col md:w-80 md:shrink-0 md:border-r md:border-border lg:w-96"
		>
			<div class="shrink-0 px-4 pb-2 pt-3 md:pt-5">
				<div class="relative">
					<Search
						class="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
					/>
					<input
						type="search"
						bind:value={query}
						placeholder={m.settings_search_placeholder()}
						aria-label={m.settings_search_placeholder()}
						class="h-10 w-full rounded-[10px] border-none bg-muted pl-8 pr-3 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/60"
						onkeydown={(e) => {
							if (e.key === 'Enter' && filtered.length === 1) {
								filtered[0].action();
							}
							if (e.key === 'Escape') query = '';
						}}
					/>
				</div>
			</div>

			<div class="min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(7rem+env(safe-area-inset-bottom))]">
				{#each grouped as g (g.id)}
					{#if g.label}
						<p
							class="px-3 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
						>
							{g.label}
						</p>
					{:else}
						<div class="pt-6"></div>
					{/if}
					<div
						class="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
					>
						{#each g.rows as r (r.id)}
							<SettingsRow
								icon={r.icon}
								iconClass={r.iconClass}
								label={r.label}
								value={r.value}
								chevron={r.chevron}
								destructive={r.destructive}
								selected={detail === r.id}
								onclick={r.action}
							/>
						{/each}
					</div>
				{/each}

				{#if grouped.length === 0}
					<p class="px-3 py-8 text-center text-sm text-muted-foreground">
						{m.settings_search_no_results()}
					</p>
				{/if}
			</div>
		</div>
	{/if}

	<!-- Detail column -->
	{#if showDetail && detail}
		<div class="flex min-h-0 min-w-0 flex-1 flex-col">
			<!-- Phone-only back bar -->
			<div class="flex shrink-0 items-center border-b border-border px-2 py-1.5 md:hidden">
				<button
					type="button"
					onclick={back}
					class="flex h-11 items-center gap-0.5 rounded-md pl-1 pr-3 text-[15px] text-primary active:bg-accent"
				>
					<ChevronLeft class="h-5 w-5" />
					{m.settings_title()}
				</button>
			</div>

			<div class="min-h-0 flex-1 overflow-y-auto pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
				<div bind:this={detailContentEl} class="mx-auto w-full max-w-2xl px-4 py-5 md:px-8 md:py-8">
					{#if detail === 'profile'}
						<section>
							<h2 class="text-xl font-bold tracking-tight">{m.settings_profile_title()}</h2>
							<p class="mt-1 text-sm text-muted-foreground">{m.settings_profile_desc()}</p>

							<form
								class="mt-4 rounded-xl border border-border bg-card p-4"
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
								<span
									class="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground"
								>
									{m.settings_email_note()}
								</span>
							</div>
						</section>
					{:else if detail === 'appearance'}
						<section>
							<h2 class="text-xl font-bold tracking-tight">{m.settings_appearance_title()}</h2>
							<p class="mt-1 text-sm text-muted-foreground">{m.settings_theme_desc()}</p>

							<div
								class="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
							>
								{#each themeOptions as t (t.id)}
									<button
										type="button"
										onclick={() => setMode(t.id)}
										aria-pressed={currentMode === t.id}
										class="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors hover:bg-accent/60"
									>
										<span class="flex items-center gap-3">
											<t.icon class="h-4 w-4 text-muted-foreground" />
											<span class="text-[15px]">{t.label}</span>
										</span>
										{#if currentMode === t.id}
											<Check class="h-4 w-4 text-primary" />
										{/if}
									</button>
								{/each}
							</div>
						</section>
					{:else if detail === 'today'}
						<section>
							<h2 class="text-xl font-bold tracking-tight">{m.settings_today_title()}</h2>
							<p class="mt-1 text-sm text-muted-foreground">{m.settings_today_desc()}</p>

							<div
								class="mt-4 flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-4"
							>
								<div class="min-w-0">
									<p class="text-sm font-medium">{m.settings_rotate_tasks_title()}</p>
									<p class="mt-0.5 text-xs text-muted-foreground">
										{m.settings_rotate_tasks_desc()}
									</p>
								</div>
								<button
									type="button"
									role="switch"
									aria-checked={rotateTasks}
									aria-label={m.settings_rotate_tasks_title()}
									onclick={() => toggleRotateTasks()}
									class="relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors {rotateTasks
										? 'bg-primary'
										: 'bg-muted'}"
								>
									<span
										class="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-background shadow transition-transform duration-200 {rotateTasks
											? 'translate-x-5'
											: 'translate-x-0'}"
									></span>
								</button>
							</div>
						</section>
					{:else if detail === 'language'}
						<section>
							<h2 class="text-xl font-bold tracking-tight">{m.settings_language()}</h2>
							<p class="mt-1 text-sm text-muted-foreground">{m.settings_language_desc()}</p>

							<div
								class="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
							>
								{#each locales as code}
									<button
										type="button"
										onclick={() => handleLanguageChange(code)}
										aria-pressed={locale === code}
										class="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors hover:bg-accent/60"
									>
										<span class="text-[15px]">{getLanguageName(code)}</span>
										{#if locale === code}
											<Check class="h-4 w-4 text-primary" />
										{/if}
									</button>
								{/each}
							</div>
						</section>
					{:else if detail === 'ai'}
						<section>
							<h2 class="text-xl font-bold tracking-tight">{m.settings_nav_ai()}</h2>
							<div class="mt-3">
								<SettingsAiAccess />
							</div>
						</section>
					{:else if detail === 'support'}
						<section>
							<h2 class="text-xl font-bold tracking-tight">{m.support_title()}</h2>
							<div class="mt-3">
								<SettingsSupport />
							</div>
						</section>
					{:else if detail === 'data'}
						<section>
							<h2 class="text-xl font-bold tracking-tight">{m.settings_data_reset_title()}</h2>
							<p class="mt-1 text-sm text-muted-foreground">{m.settings_data_desc()}</p>

							<div class="mt-4 rounded-xl border border-border bg-card p-4">
								<h3 class="text-sm font-semibold">{m.settings_server_title()}</h3>
								<p class="mt-1 text-xs text-muted-foreground">{m.settings_server_desc()}</p>
								<div class="mt-3">
									<ServerPicker variant="settings" />
								</div>
							</div>

							<div class="mt-4 rounded-xl border border-border bg-card p-4">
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
									<p class="text-sm text-muted-foreground">{m.settings_data_reset_desc()}</p>
									<Button
										variant="outline"
										class="mt-3 h-11 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
										onclick={() => (showResetConfirm = true)}
									>
										<RotateCcw class="h-4 w-4" />
										{m.settings_data_reset_action()}
									</Button>
								{/if}
							</div>
						</section>
					{:else if detail === 'transfer'}
						<section>
							<h2 class="text-xl font-bold tracking-tight">{m.settings_transfer_title()}</h2>
							<p class="mt-1 text-sm text-muted-foreground">{m.settings_transfer_desc()}</p>
							<div class="mt-4">
								<SettingsDataTransfer />
							</div>
						</section>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>

{#if showLogoutConfirm}
	<div
		class="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
		role="dialog"
		aria-modal="true"
		aria-label={m.settings_logout_confirm_title()}
	>
		<div class="w-full max-w-md rounded-xl bg-background p-5 shadow-xl">
			<h2 class="text-base font-semibold">{m.settings_logout_confirm_title()}</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				{m.settings_logout_confirm_description({ count: logoutPending })}
			</p>
			<div class="mt-4 flex flex-col gap-2">
				<Button class="h-11" disabled={loggingOut} onclick={syncThenLogout}>
					{m.settings_logout_confirm_sync()}
				</Button>
				<Button
					variant="outline"
					class="h-11 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
					disabled={loggingOut}
					onclick={discardAndLogout}
				>
					{m.settings_logout_confirm_discard()}
				</Button>
				<Button
					variant="ghost"
					class="h-11"
					disabled={loggingOut}
					onclick={() => (showLogoutConfirm = false)}
				>
					{m.settings_data_cancel()}
				</Button>
			</div>
		</div>
	</div>
{/if}

<DeleteAccountModal bind:open={showDeleteAccountModal} />
