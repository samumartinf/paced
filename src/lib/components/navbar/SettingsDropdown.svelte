<script lang="ts">
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import {
		LogOut,
		Settings,
		SunIcon,
		MoonIcon,
		Languages,
		User,
		Trash2,
		GraduationCap,
		Bot
	} from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { toggleMode } from 'mode-watcher';
	import { getLocale, setLocale, locales } from '$lib/paraglide/runtime';
	import * as m from '$lib/paraglide/messages';
	import { authActions, getUser } from '$lib/stores/auth-pocketbase.svelte';
	import { pb } from '$lib/pocketbase';
	import DeleteAccountModal from '$lib/components/auth/DeleteAccountModal.svelte';
	import { getVersion } from '@tauri-apps/api/app';
	import { onMount } from 'svelte';

	let currentUser = $derived(getUser());
	let showDeleteAccountModal = $state(false);
	let appVersion = $state(__APP_VERSION__);

	onMount(async () => {
		try {
			// Only works in Tauri environment, not web
			const version = await getVersion();
			appVersion = version;
		} catch (error) {
			// If Tauri API fails (e.g., running in browser), keep default version
			console.log('Running in web environment, using default version');
		}
	});

	async function handleLogout() {
		try {
			await authActions.logout();

			goto('/', { replaceState: true });
		} catch (error) {
			console.error('Logout error:', error);
		}
	}

	function handleLanguageChange(locale: string) {
		setLocale(locale as any);
	}

	function getLanguageName(locale: string) {
		switch (locale) {
			case 'en':
				return 'English';
			case 'es':
				return 'Español';
			default:
				return locale;
		}
	}

	async function handleReplayWalkthrough() {
		if (!currentUser) return;
		try {
			await pb.collection('users').update(currentUser.id, { onboardingComplete: false });
			goto('/app/onboarding');
		} catch (error) {
			console.error('Failed to reset onboarding:', error);
		}
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" size="icon" class="ml-1 sm:ml-2">
				<Settings class="h-4 w-4" />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content class="w-48 border-none sm:w-56" align="end">
		{#if currentUser?.email}
			<div class="px-2 py-1.5 text-sm text-muted-foreground">
				<div class="flex items-center">
					<User class="mr-2 h-3 w-3" />
					<span class="truncate">{currentUser.email}</span>
				</div>
			</div>
		{/if}
		<div class="px-2 py-1.5 text-xs text-muted-foreground/60">
			v{appVersion}
		</div>
		<DropdownMenu.Separator />
		<DropdownMenu.Group>
			<DropdownMenu.Item onclick={() => goto('/app/settings/connect')} class="flex items-center">
				<Bot class="mr-2 h-4 w-4" />
				{m.settings_connect_ai()}
			</DropdownMenu.Item>
		</DropdownMenu.Group>
		<DropdownMenu.Separator />
		<DropdownMenu.Group>
			<DropdownMenu.Item onclick={toggleMode} class="flex items-center">
				<div class="mr-2 flex h-4 w-4 items-center justify-center">
					<SunIcon class="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
					<MoonIcon
						class="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100"
					/>
				</div>
				{m.settings_toggle_theme()}
				<DropdownMenu.Shortcut>⌘T</DropdownMenu.Shortcut>
			</DropdownMenu.Item>
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger class="flex items-center">
					<Languages class="mr-2 h-4 w-4" />
					{m.settings_language()}
				</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent class="w-20 border-none sm:w-48">
					{#each locales as locale}
						<DropdownMenu.Item
							onclick={() => handleLanguageChange(locale)}
							class="flex items-center {getLocale() === locale ? 'bg-accent' : ''}"
						>
							{getLanguageName(locale)}
							{#if getLocale() === locale}
								<span class="ml-auto">✓</span>
							{/if}
						</DropdownMenu.Item>
					{/each}
				</DropdownMenu.SubContent>
			</DropdownMenu.Sub>
		</DropdownMenu.Group>
		<DropdownMenu.Separator />
		<DropdownMenu.Group>
			<DropdownMenu.Item onclick={handleReplayWalkthrough} class="flex items-center">
				<GraduationCap class="mr-2 h-4 w-4" />
				{m.settings_replay_walkthrough()}
			</DropdownMenu.Item>
		</DropdownMenu.Group>
		<DropdownMenu.Separator />
		<DropdownMenu.Group>
			<DropdownMenu.Item
				onclick={handleLogout}
				class="flex items-center text-red-600 dark:text-red-400"
			>
				<LogOut class="mr-2 h-4 w-4" />
				{m.settings_logout()}
				<DropdownMenu.Shortcut>⌘L</DropdownMenu.Shortcut>
			</DropdownMenu.Item>
		</DropdownMenu.Group>
		<DropdownMenu.Separator />
		<DropdownMenu.Group>
			<DropdownMenu.Item
				onclick={() => (showDeleteAccountModal = true)}
				class="flex items-center text-destructive hover:text-destructive"
			>
				<Trash2 class="mr-2 h-4 w-4" />
				Delete Account
			</DropdownMenu.Item>
		</DropdownMenu.Group>
	</DropdownMenu.Content>
</DropdownMenu.Root>

<DeleteAccountModal bind:open={showDeleteAccountModal} />
