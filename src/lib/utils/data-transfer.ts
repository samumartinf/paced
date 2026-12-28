/**
 * Client-side glue for export/import: collect what the user owns from the
 * local database (via `dataLayer`, so it works with Dexie reads on or off),
 * save the file, and write an import plan back through the normal create
 * path so the sync queue pushes it (docs/design/export-import.md).
 */
import { dataLayer } from '$lib/db/data-layer';
import { getUser } from '$lib/stores/auth-pocketbase.svelte';
import { scheduleHabitReminder, scheduleTaskReminder } from '$lib/utils/notifications';
import type { HabitsRecord as Habit, TasksRecord as Task } from '$lib/types';
import {
	MAX_IMPORT_BYTES,
	buildExport,
	exportFileName,
	planImport,
	plannedCounts,
	serialiseExport,
	type ExportCounts,
	type ExportSource,
	type ImportPlan,
	type ImportRecord
} from '$lib/utils/export-import';

export interface ExportOutcome {
	fileName: string;
	bytes: number;
	counts: ExportCounts;
	savedAs: 'share' | 'download';
}

export type SaveResult = 'share' | 'download' | 'cancelled';

/** Everything the signed-in user owns: their habits, completions, tasks, projects. */
export async function collectExportSource(): Promise<ExportSource> {
	const userId = getUser()?.id;
	if (!userId) throw new Error('Not signed in');

	const [habits, projects, tasks] = await Promise.all([
		dataLayer.getHabits(),
		dataLayer.getProjects(),
		dataLayer.getTasks()
	]);

	// Own records only: a project shared with the user belongs to someone else,
	// and its tasks/completions are theirs to export, not ours.
	const ownHabits = habits.filter((h) => h.userId === userId);
	const ownProjects = projects.filter((p) => p.userId === userId);
	const ownTasks = tasks.filter((t) => t.userId === userId);

	const completions = (
		await Promise.all(ownHabits.map((h) => dataLayer.getCompletions(h.id)))
	).flat();

	return {
		projects: ownProjects,
		habits: ownHabits,
		tasks: ownTasks,
		completions: completions.filter((c) => c.userId === userId)
	};
}

/** Save the JSON with the share sheet where the platform has one. */
export async function saveExportFile(file: File): Promise<SaveResult> {
	const nav =
		typeof navigator !== 'undefined'
			? (navigator as Navigator & { canShare?: (data?: ShareData) => boolean })
			: undefined;
	if (nav?.canShare?.({ files: [file] }) && typeof nav.share === 'function') {
		try {
			await nav.share({ files: [file], title: file.name });
			return 'share';
		} catch (err) {
			if ((err as Error)?.name === 'AbortError') return 'cancelled';
			// Any other share failure: fall through to a plain download.
		}
	}
	const url = URL.createObjectURL(file);
	const a = document.createElement('a');
	a.href = url;
	a.download = file.name;
	a.rel = 'noopener';
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
	return 'download';
}

export async function exportAll(): Promise<ExportOutcome | 'cancelled'> {
	const source = await collectExportSource();
	const exp = buildExport(source);
	const json = serialiseExport(exp);
	const fileName = exportFileName();
	const file = new File([json], fileName, { type: 'application/json' });
	const savedAs = await saveExportFile(file);
	if (savedAs === 'cancelled') return 'cancelled';
	return { fileName, bytes: json.length, counts: exp.counts, savedAs };
}

export function importFileTooLarge(file: File): boolean {
	return file.size > MAX_IMPORT_BYTES;
}

/** Read a picked file and plan the import. Never throws for bad content. */
export async function readImportFile(file: File): Promise<{ plan: ImportPlan; raw: unknown }> {
	let text: string;
	try {
		text = await file.text();
	} catch {
		return { plan: planImport(null), raw: null };
	}
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		const plan = planImport(null);
		return { plan: { ...plan, skipped: [] }, raw: null };
	}
	return { plan: planImport(raw), raw };
}

export interface ImportOutcome {
	added: ExportCounts;
	failed: string[];
	skipped: string[];
}

export interface ImportProgress {
	done: number;
	total: number;
}

/**
 * Add every record in the plan as a new record: new ids, references rewritten,
 * written through `dataLayer.create*` (Dexie + sync queue), reminders
 * re-registered. Returns what was added and what failed.
 */
export async function applyImportPlan(
	plan: ImportPlan,
	onProgress?: (progress: ImportProgress) => void
): Promise<ImportOutcome> {
	const userId = getUser()?.id;
	if (!userId) throw new Error('Not signed in');

	const counts = plannedCounts(plan);
	const total = counts.projects + counts.habits + counts.tasks + counts.habitCompletions;
	let done = 0;
	const tick = () => {
		done += 1;
		onProgress?.({ done, total });
	};

	const failed: string[] = [];
	const added: ExportCounts = { projects: 0, habits: 0, tasks: 0, habitCompletions: 0 };
	const projectIdMap = new Map<string, string>();
	const habitIdMap = new Map<string, string>();
	const habitsToRemind: Habit[] = [];
	const tasksToRemind: Task[] = [];

	const create = async (
		table: 'project' | 'habit' | 'task' | 'completion',
		record: ImportRecord
	): Promise<string | null> => {
		try {
			const { payload } = record;
			if (table === 'project') {
				const created = await dataLayer.createProject({ ...payload, userId });
				projectIdMap.set(record.sourceId, created.id);
				added.projects += 1;
				return created.id;
			}
			if (table === 'habit') {
				const rawProject = payload.projectId;
				const projectId =
					typeof rawProject === 'string' ? (projectIdMap.get(rawProject) ?? null) : null;
				const created = await dataLayer.createHabit({ ...payload, projectId, userId });
				habitIdMap.set(record.sourceId, created.id);
				added.habits += 1;
				if (created.reminderEnabled) habitsToRemind.push(created as unknown as Habit);
				return created.id;
			}
			if (table === 'task') {
				const rawProject = payload.projectId;
				const projectId =
					typeof rawProject === 'string' ? (projectIdMap.get(rawProject) ?? null) : null;
				const created = await dataLayer.createTask({ ...payload, projectId, userId });
				added.tasks += 1;
				if (created.reminderEnabled) tasksToRemind.push(created as unknown as Task);
				return created.id;
			}
			// completion
			const habitId = habitIdMap.get(String(payload.habitId ?? ''));
			if (!habitId) {
				failed.push(`completion ${record.sourceId}: habit was not imported`);
				return null;
			}
			const created = await dataLayer.createCompletion({ ...payload, habitId, userId });
			added.habitCompletions += 1;
			return created.id;
		} catch (err) {
			failed.push(`${table} ${recordLabel(record)}: ${(err as Error)?.message ?? String(err)}`);
			return null;
		} finally {
			tick();
		}
	};

	for (const record of plan.projects) await create('project', record);
	for (const record of plan.habits) await create('habit', record);
	for (const record of plan.tasks) await create('task', record);
	for (const record of plan.completions) await create('completion', record);

	for (const habit of habitsToRemind) {
		await scheduleHabitReminder(habit).catch((err) =>
			console.warn('Import: failed to schedule habit reminder:', err)
		);
	}
	for (const task of tasksToRemind) {
		await scheduleTaskReminder(task).catch((err) =>
			console.warn('Import: failed to schedule task reminder:', err)
		);
	}

	return { added, failed, skipped: [...plan.skipped] };
}

function recordLabel(record: ImportRecord): string {
	const name = record.payload.name ?? record.payload.title ?? record.sourceId;
	return String(name);
}
