<script lang="ts">
	import { Download, Upload, AlertTriangle, FileJson } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Dialog from '$lib/components/ui/dialog';
	import { toast } from 'svelte-sonner';
	import * as m from '$lib/paraglide/messages';
	import { habitsActions } from '$lib/stores/habits.svelte';
	import { tasksActions } from '$lib/stores/tasks.svelte';
	import { logger } from '$lib/utils/logger';
	import {
		applyImportPlan,
		exportAll,
		importFileTooLarge,
		readImportFile,
		type ExportOutcome,
		type ImportOutcome,
		type ImportProgress
	} from '$lib/utils/data-transfer';
	import { plannedCounts, type ExportCounts, type ImportPlan } from '$lib/utils/export-import';

	/**
	 * `settings`: the Data & privacy section — Export and Import cards.
	 * `onboarding`: the new-user prompt — a single "import a file" card.
	 * Both share the preview / result dialogs.
	 */
	let {
		variant = 'settings',
		onImported
	}: { variant?: 'settings' | 'onboarding'; onImported?: (outcome: ImportOutcome) => void } =
		$props();

	let fileInput = $state<HTMLInputElement | null>(null);
	let busy = $state<'export' | 'read' | 'apply' | null>(null);
	let lastExport = $state<ExportOutcome | null>(null);

	let pending = $state<ImportPlan | null>(null);
	let pendingFile = $state('');
	let fatalError = $state<string | null>(null);
	let progress = $state<ImportProgress>({ done: 0, total: 0 });
	let outcome = $state<ImportOutcome | null>(null);

	const pendingTotal = $derived(pending ? totalOf(plannedCounts(pending)) : 0);
	const addedTotal = $derived(outcome ? totalOf(outcome.added) : 0);

	function totalOf(counts: ExportCounts): number {
		return counts.projects + counts.habits + counts.habitCompletions + counts.tasks;
	}

	function countsParams(counts: ExportCounts) {
		return {
			projects: counts.projects,
			habits: counts.habits,
			completions: counts.habitCompletions,
			tasks: counts.tasks
		};
	}

	function dateLabel(iso?: string): string {
		if (!iso) return '—';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '—';
		return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
	}

	async function handleExport() {
		if (busy) return;
		busy = 'export';
		try {
			const result = await exportAll();
			if (result === 'cancelled') return;
			lastExport = result;
			toast.success(m.settings_transfer_export_done({ file: result.fileName }));
		} catch (err) {
			logger.error('Export failed', err);
			toast.error(m.settings_transfer_export_failed());
		} finally {
			busy = null;
		}
	}

	function pickFile() {
		if (busy) return;
		fileInput?.click();
	}

	async function handleFilePicked(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		// Allow picking the same file again after cancelling the preview.
		input.value = '';
		if (!file) return;
		busy = 'read';
		try {
			if (importFileTooLarge(file)) {
				fatalError = m.settings_transfer_too_large();
				return;
			}
			const { plan } = await readImportFile(file);
			if (!plan.ok) {
				fatalError =
					plan.error === 'bad_version'
						? m.settings_transfer_invalid_version()
						: plan.error === 'not_json'
							? m.settings_transfer_bad_file()
							: m.settings_transfer_invalid_file();
				return;
			}
			pendingFile = file.name;
			pending = plan;
		} catch (err) {
			logger.error('Import file read failed', err);
			fatalError = m.settings_transfer_bad_file();
		} finally {
			busy = null;
		}
	}

	async function handleConfirmImport() {
		if (!pending || busy) return;
		const plan = pending;
		busy = 'apply';
		progress = { done: 0, total: totalOf(plannedCounts(plan)) };
		try {
			const result = await applyImportPlan(plan, (p) => (progress = p));
			pending = null;
			outcome = result;
			onImported?.(result);
			// Pull the freshly written records into the stores (the Dexie
			// liveQuery also catches them, this covers the PB-read mode).
			await Promise.all([
				habitsActions.fetchAll().catch(() => {}),
				tasksActions.fetchAll().catch(() => {})
			]);
		} catch (err) {
			logger.error('Import failed', err);
			toast.error(m.settings_transfer_import_failed());
		} finally {
			busy = null;
		}
	}

	function closeResult() {
		outcome = null;
	}
</script>

<input
	bind:this={fileInput}
	type="file"
	accept="application/json,.json"
	class="hidden"
	aria-hidden="true"
	tabindex="-1"
	onchange={handleFilePicked}
/>

{#if variant === 'settings'}
	<div class="rounded-xl border border-border bg-card p-4">
		<h3 class="text-sm font-semibold">{m.settings_transfer_export_title()}</h3>
		<p class="mt-1 text-xs text-muted-foreground">{m.settings_transfer_export_desc()}</p>
		{#if lastExport}
			<p class="mt-2 text-xs text-muted-foreground">
				{lastExport.fileName} · {m.settings_transfer_counts(countsParams(lastExport.counts))}
			</p>
		{/if}
		<Button class="mt-3 h-11 gap-2" onclick={handleExport} disabled={busy !== null}>
			<Download class="h-4 w-4" />
			{busy === 'export' ? m.settings_transfer_exporting() : m.settings_transfer_export_action()}
		</Button>
	</div>

	<div class="mt-4 rounded-xl border border-border bg-card p-4">
		<h3 class="text-sm font-semibold">{m.settings_transfer_import_title()}</h3>
		<p class="mt-1 text-xs text-muted-foreground">{m.settings_transfer_import_desc()}</p>
		<Button variant="outline" class="mt-3 h-11 gap-2" onclick={pickFile} disabled={busy !== null}>
			<Upload class="h-4 w-4" />
			{busy === 'read' ? m.settings_transfer_reading() : m.settings_transfer_import_action()}
		</Button>
	</div>
{:else}
	<div class="rounded-xl border border-border bg-card p-4 text-left">
		<div class="flex items-start gap-3">
			<span
				class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
			>
				<FileJson class="h-4 w-4" />
			</span>
			<div class="min-w-0">
				<h3 class="text-sm font-semibold">{m.onboarding_import_title()}</h3>
				<p class="mt-1 text-xs text-muted-foreground">{m.onboarding_import_desc()}</p>
				<Button
					variant="outline"
					class="mt-3 h-10 gap-2"
					onclick={pickFile}
					disabled={busy !== null}
				>
					<Upload class="h-4 w-4" />
					{busy === 'read' ? m.settings_transfer_reading() : m.onboarding_import_action()}
				</Button>
			</div>
		</div>
	</div>
{/if}

<!-- Preview: what will be added -->
<Dialog.Root
	open={pending !== null}
	onOpenChange={(open) => {
		if (!open && busy !== 'apply') pending = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{m.settings_transfer_preview_title()}</Dialog.Title>
			<Dialog.Description>
				{m.settings_transfer_preview_desc({
					file: pendingFile,
					date: dateLabel(pending?.exportedAt)
				})}
			</Dialog.Description>
		</Dialog.Header>
		{#if pending}
			<div class="space-y-3 py-4">
				<div class="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
					{m.settings_transfer_counts(countsParams(plannedCounts(pending)))}
				</div>
				<div
					class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/30"
				>
					<AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
					<p class="text-amber-800 dark:text-amber-200">
						{m.settings_transfer_preview_warning()}
					</p>
				</div>
				{#if pending.skipped.length > 0}
					<p class="text-xs text-muted-foreground">
						{m.settings_transfer_result_skipped_title({ count: pending.skipped.length })}
					</p>
				{/if}
				{#if busy === 'apply'}
					<div class="space-y-1">
						<p class="text-xs text-muted-foreground">
							{m.settings_transfer_importing({ done: progress.done, total: progress.total })}
						</p>
						<div class="h-1.5 overflow-hidden rounded-full bg-muted">
							<div
								class="h-full rounded-full bg-primary transition-all duration-200"
								style="width: {progress.total > 0
									? Math.round((progress.done / progress.total) * 100)
									: 0}%"
							></div>
						</div>
					</div>
				{/if}
			</div>
		{/if}
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (pending = null)} disabled={busy === 'apply'}>
				{m.settings_transfer_cancel()}
			</Button>
			<Button onclick={handleConfirmImport} disabled={busy === 'apply'}>
				{busy === 'apply'
					? m.settings_transfer_importing({ done: progress.done, total: progress.total })
					: m.settings_transfer_preview_confirm({ count: pendingTotal })}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Result -->
<Dialog.Root
	open={outcome !== null}
	onOpenChange={(open) => {
		if (!open) closeResult();
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{m.settings_transfer_result_title()}</Dialog.Title>
			<Dialog.Description>
				{m.settings_transfer_result_added({ count: addedTotal })}
			</Dialog.Description>
		</Dialog.Header>
		{#if outcome}
			<div class="space-y-3 py-4">
				<div class="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
					{m.settings_transfer_counts(countsParams(outcome.added))}
				</div>
				{#if outcome.skipped.length > 0}
					<div class="space-y-1">
						<p class="text-xs font-semibold">
							{m.settings_transfer_result_skipped_title({ count: outcome.skipped.length })}
						</p>
						<ul class="max-h-32 space-y-0.5 overflow-y-auto text-xs text-muted-foreground">
							{#each outcome.skipped as reason}
								<li class="break-words">{reason}</li>
							{/each}
						</ul>
					</div>
				{/if}
				{#if outcome.failed.length > 0}
					<div class="space-y-1">
						<p class="text-xs font-semibold text-destructive">
							{m.settings_transfer_result_failed_title({ count: outcome.failed.length })}
						</p>
						<ul class="max-h-32 space-y-0.5 overflow-y-auto text-xs text-destructive">
							{#each outcome.failed as reason}
								<li class="break-words">{reason}</li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>
		{/if}
		<Dialog.Footer>
			<Button onclick={closeResult}>{m.settings_transfer_result_done()}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Fatal file error -->
<Dialog.Root
	open={fatalError !== null}
	onOpenChange={(open) => {
		if (!open) fatalError = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{m.settings_transfer_import_title()}</Dialog.Title>
			<Dialog.Description>{fatalError ?? ''}</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button onclick={() => (fatalError = null)}>{m.settings_transfer_result_done()}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
