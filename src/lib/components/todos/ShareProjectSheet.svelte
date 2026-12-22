<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { ProjectsRecord as Project } from '$lib/types';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { toast } from 'svelte-sonner';
	import { UserMinus } from '@lucide/svelte';
	import * as m from '$lib/paraglide/messages';
	import { tasksActions } from '$lib/stores/tasks.svelte';
	import { getUser } from '$lib/stores/auth-pocketbase.svelte';
	import {
		emailLocalPart,
		getCachedName,
		isValidEmail,
		lookupPerson,
		normalizeEmail
	} from '$lib/utils/people';

	let {
		open,
		project,
		onClose
	}: {
		open: boolean;
		project?: Project;
		onClose: () => void;
	} = $props();

	let isMobile = $state(false);
	onMount(() => {
		const mq = window.matchMedia('(max-width: 639px)');
		isMobile = mq.matches;
		const handler = (e: MediaQueryListEvent) => (isMobile = e.matches);
		mq.addEventListener('change', handler);
		return () => mq.removeEventListener('change', handler);
	});

	let emails = $state<string[]>([]);
	let input = $state('');
	let error = $state('');
	let saving = $state(false);
	let names = $state<Record<string, string>>({});
	let feedback = $state<{
		status: 'found' | 'not_found' | 'rate_limited' | 'error';
		email: string;
		name?: string;
	} | null>(null);

	const me = $derived(getUser());
	const isOwner = $derived(!!project && !!me?.id && project.userId === me.id);

	$effect(() => {
		if (!open) return;
		const list = Array.isArray(project?.sharedWith) ? (project!.sharedWith as string[]) : [];
		untrack(() => {
			emails = list.map((e) => normalizeEmail(String(e)));
			input = '';
			error = '';
			feedback = null;
			for (const email of emails) fillName(email);
		});
	});

	function fillName(email: string) {
		const key = normalizeEmail(email);
		const cached = getCachedName(key);
		if (cached !== null) {
			names = { ...names, [key]: cached };
			return;
		}
		void lookupPerson(key).then((res) => {
			if (res.status === 'found') names = { ...names, [key]: res.name };
		});
	}

	function displayName(email: string) {
		const key = normalizeEmail(email);
		const name = names[key];
		return name && name.trim() ? name : emailLocalPart(key);
	}

	function initials(email: string): string {
		const name = names[normalizeEmail(email)]?.trim();
		if (name) {
			return name
				.split(/\s+/)
				.map((part) => part[0])
				.slice(0, 2)
				.join('')
				.toUpperCase();
		}
		return normalizeEmail(email).slice(0, 1).toUpperCase();
	}

	function avatarColor(email: string): string {
		const palette = [
			'bg-rose-500',
			'bg-orange-500',
			'bg-amber-500',
			'bg-lime-600',
			'bg-emerald-600',
			'bg-teal-600',
			'bg-cyan-600',
			'bg-sky-600',
			'bg-indigo-500',
			'bg-violet-500',
			'bg-fuchsia-500',
			'bg-pink-500'
		];
		const key = normalizeEmail(email);
		let hash = 0;
		for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
		return palette[hash % palette.length];
	}

	async function addPerson() {
		if (!project || saving) return;
		error = '';
		const email = normalizeEmail(input);
		if (!isValidEmail(email)) {
			error = m.sharing_invalid_email();
			return;
		}
		if (email === normalizeEmail(me?.email || '')) {
			error = m.sharing_own_email();
			return;
		}
		if (emails.includes(email)) {
			error = m.sharing_already_member();
			return;
		}

		const prev = [...emails];
		emails = [...prev, email];
		input = '';
		feedback = null;

		saving = true;
		try {
			await tasksActions.updateProject({ ...project, sharedWith: emails });
		} catch {
			// the store has already toasted the error
			emails = prev;
			input = email;
			saving = false;
			return;
		}
		saving = false;

		const res = await lookupPerson(email);
		if (res.status === 'found') {
			names = { ...names, [email]: res.name };
			feedback = { status: 'found', email, name: res.name };
			toast.success(m.sharing_added_toast({ name: res.name || emailLocalPart(email) }));
		} else if (res.status === 'not_found') {
			feedback = { status: 'not_found', email };
		} else if (res.status === 'rate_limited') {
			feedback = { status: 'rate_limited', email };
		} else {
			feedback = { status: 'error', email };
		}
	}

	async function removePerson(email: string) {
		if (!project || !isOwner || saving) return;
		const prev = [...emails];
		emails = prev.filter((e) => e !== email);
		feedback = null;
		saving = true;
		try {
			await tasksActions.updateProject({ ...project, sharedWith: emails });
			toast.success(m.sharing_removed_toast());
		} catch {
			emails = prev;
		} finally {
			saving = false;
		}
	}
</script>

{#snippet body()}
	<div class="flex flex-col gap-4">
		<header class="space-y-0.5">
			<h2 class="text-lg font-semibold leading-tight">{m.sharing_title()}</h2>
			{#if project?.name}
				<p class="truncate text-sm text-muted-foreground">{project.name}</p>
			{/if}
		</header>

		<ul class="flex flex-col">
			<li class="flex items-center gap-3 px-1 py-2">
				<span
					class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white {avatarColor(
						me?.email || ''
					)}"
				>
					{initials(me?.email || '')}
				</span>
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-medium">{me?.name || m.sharing_you()}</p>
					{#if me?.name && me?.email}
						<p class="truncate text-xs text-muted-foreground">{me.email}</p>
					{/if}
				</div>
				<span class="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
					{m.sharing_owner()}
				</span>
			</li>

			{#each emails as email (email)}
				<li class="flex items-center gap-3 px-1 py-2">
					<span
						class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white {avatarColor(
							email
						)}"
					>
						{initials(email)}
					</span>
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm font-medium">{displayName(email)}</p>
						<p class="truncate text-xs text-muted-foreground">{email}</p>
					</div>
					{#if isOwner}
						<button
							type="button"
							onclick={() => removePerson(email)}
							disabled={saving}
							aria-label={m.sharing_remove({ email })}
							class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
						>
							<UserMinus class="h-5 w-5" />
						</button>
					{/if}
				</li>
			{/each}
		</ul>

		{#if emails.length === 0}
			<p class="px-1 text-sm text-muted-foreground">{m.sharing_empty()}</p>
		{/if}

		<form
			class="flex items-center gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				addPerson();
			}}
		>
			<input
				type="email"
				inputmode="email"
				enterkeyhint="send"
				autocomplete="email"
				autocapitalize="off"
				autocorrect="off"
				spellcheck="false"
				placeholder={m.sharing_email_placeholder()}
				bind:value={input}
				class="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
			/>
			<Button type="submit" class="h-11 shrink-0" disabled={saving || !input.trim()}>
				{m.sharing_add()}
			</Button>
		</form>

		{#if error}
			<p class="px-1 text-sm text-destructive">{error}</p>
		{/if}

		{#if feedback}
			<p class="px-1 text-sm text-muted-foreground">
				{#if feedback.status === 'found'}
					{m.sharing_feedback_found({ name: feedback.name || emailLocalPart(feedback.email) })}
				{:else if feedback.status === 'not_found'}
					{m.sharing_feedback_not_found()}
				{:else}
					{m.sharing_feedback_unchecked()}
				{/if}
			</p>
		{/if}

		<Button variant="secondary" class="h-11 w-full" onclick={onClose}>{m.sharing_done()}</Button>
	</div>
{/snippet}

{#if isMobile}
	<Sheet.Root
		{open}
		onOpenChange={(o) => {
			if (!o) onClose();
		}}
	>
		<Sheet.Content
			side="bottom"
			class="max-h-[90dvh] rounded-t-2xl border-0 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-xl"
			onOpenAutoFocus={(event) => event.preventDefault()}
		>
			<div class="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full bg-muted"></div>
			<div class="-mx-1 overflow-y-auto px-1">
				{@render body()}
			</div>
		</Sheet.Content>
	</Sheet.Root>
{:else}
	<Dialog.Root
		{open}
		onOpenChange={(o) => {
			if (!o) onClose();
		}}
	>
		<Dialog.Content class="max-w-md" onOpenAutoFocus={(event) => event.preventDefault()}>
			{@render body()}
		</Dialog.Content>
	</Dialog.Root>
{/if}
