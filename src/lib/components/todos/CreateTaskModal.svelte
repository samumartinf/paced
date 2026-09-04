<script lang="ts">
	import type { TasksRecord as Task, ProjectsRecord as Project } from '$lib/types';
	import type { Editor } from '@tiptap/core';
	import * as Popover from '$lib/components/ui/popover';
	import { Calendar } from '$lib/components/ui/calendar';
	import { getProjects } from '$lib/stores/tasks.svelte';
	import { getPriorityIcon, getPriorityColor } from '$lib/utils/utils';
	import { type DateValue, getLocalTimeZone, today, fromDate } from '@internationalized/date';
	import { getLocale } from '$lib/paraglide/runtime';
	import { X, Trash2, Plus, Layers, Bell, BellOff, Type } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { fade, scale, slide } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import { modalsActions } from '$lib/stores/modals.svelte';
	import { toPocketBaseDate, getTextColorClass } from '$lib/utils/utils';
	import {
		HabitsColorOptions,
		TasksPriorityOptions,
		TasksStatusOptions,
		TasksReminderTypeOptions
	} from '$lib/types';
	import { requestNotificationPermission } from '$lib/utils/notifications';
	import { toast } from 'svelte-sonner';
	import * as m from '$lib/paraglide/messages';
	import { getUser } from '$lib/stores/auth-pocketbase.svelte';
	import TaskDescription from './TaskDescription.svelte';
	import EditorToolbar from './EditorToolbar.svelte';

	// Priorities
	function getPriorities(): Array<{ value: Task['priority']; label: string }> {
		return [
			{ value: TasksPriorityOptions.urgent, label: m.todos_priority_urgent() },
			{ value: TasksPriorityOptions.high, label: m.todos_priority_high() },
			{ value: TasksPriorityOptions.medium, label: m.todos_priority_medium() },
			{ value: TasksPriorityOptions.low, label: m.todos_priority_low() },
		];
	}

	let priorities = $derived(getPriorities());

	const availableProjects = $derived(getProjects());

	let {
		open,
		onClose,
		task = undefined,
		onCreateTask,
		onUpdateTask,
		onDeleteTask,
		projects,
		defaultProjectId = undefined,
		defaultPriority = undefined
	}: {
		open: boolean;
		onClose: () => void;
		task?: Task; // Optional - if provided, we're editing; if not, we're creating
		onCreateTask?: (task: Task) => void;
		onUpdateTask?: (taskId: string, updatedTask: Task) => void;
		onDeleteTask?: (taskId: string) => void;
		projects: Project[];
		defaultProjectId?: string;
		defaultPriority?: Task['priority'];
	} = $props();

	// Determine if we're editing or creating
	const isEditing = $derived(!!task);

	// Initialize form state based on whether we're editing or creating
	let title = $state('');
	let description = $state('');
	let status = $state<Task['status']>(TasksStatusOptions.todo);
	let priority = $state<Task['priority']>(TasksPriorityOptions.medium);
	let projectId = $state<string>();
	let labels = $state<string[]>([]);
	// Size deprecated - kept in schema but removed from UI
	let size = $state<Task['size']>();
	let dueDate = $state<DateValue>();
	let reminderEnabled = $state(false);
	let reminderDateTime = $state('');
	let reminderType = $state<Task['reminderType']>();
	let reminderTime = $state('09:00');
	let reminderDayOffset = $state<'same_day' | 'day_before' | 'week_before'>('same_day');

	// State for dropdowns
	let showPriorityDropdown = $state(false);
	let showCalendar = $state(false);
	let showProjectDropdown = $state(false);
	let showDeleteConfirm = $state(false);

	// Reference to the title textarea for programmatic focus
	let titleTextareaRef: HTMLTextAreaElement | undefined;
	let descriptionTextareaRef: HTMLTextAreaElement | undefined;

	// TipTap editor instance for toolbar
	let descriptionEditor = $state<Editor | null>(null);

	// Toolbar visibility toggle
	let showToolbar = $state(false);

	// Reset or populate form when task changes
	$effect(() => {
		if (task) {
			// Editing mode - populate with existing task data
			title = task.title || '';
			description = task.description || '';
			status = task.status || 'todo';
			priority = task.priority || 'medium';
			projectId = task.projectId || undefined;
			labels = task.labels ? [...task.labels] : [];
			dueDate = task.dueDate ? fromDate(new Date(task.dueDate), getLocalTimeZone()) : undefined;
			size = task.size;
			reminderEnabled = task.reminderEnabled || false;
			reminderDateTime = task.reminderDateTime || '';
			reminderType = task.reminderType || undefined;

			// Reverse-engineer reminderTime and reminderDayOffset from stored values
			if (task.reminderEnabled && task.reminderDateTime && task.dueDate) {
				const reminderDate = new Date(task.reminderDateTime);
				const dueDateObj = new Date(task.dueDate);

				reminderTime = `${String(reminderDate.getHours()).padStart(2, '0')}:${String(reminderDate.getMinutes()).padStart(2, '0')}`;

				const daysDiff = Math.round(
					(dueDateObj.getTime() - reminderDate.getTime()) / (1000 * 60 * 60 * 24)
				);
				if (daysDiff >= 7) {
					reminderDayOffset = 'week_before';
				} else if (daysDiff >= 1) {
					reminderDayOffset = 'day_before';
				} else {
					reminderDayOffset = 'same_day';
				}
			} else {
				reminderTime = '09:00';
				reminderDayOffset = 'same_day';
			}
		} else {
			// Creating mode - use filter defaults if available, otherwise reset to defaults
			title = '';
			description = '';
			status = TasksStatusOptions.todo;
			priority = TasksPriorityOptions.medium;
			size = undefined;
			projectId = defaultProjectId || undefined;
			labels = [];
			dueDate = undefined;
			reminderEnabled = false;
			reminderDateTime = '';
			reminderType = undefined;
			reminderTime = '09:00';
			reminderDayOffset = 'same_day';
		}
	});

	// Handle autofocus when modal opens and resize textarea for existing content
	$effect(() => {
		if (open) {
			// Use requestAnimationFrame to ensure the element is rendered
			requestAnimationFrame(() => {
				if (titleTextareaRef) {
					titleTextareaRef.focus();
					// Resize textarea to fit existing content
					titleTextareaRef.style.height = 'auto';
					titleTextareaRef.style.height = Math.min(titleTextareaRef.scrollHeight, 120) + 'px';
				}
				if (descriptionTextareaRef) {
					// Resize description textarea to fit existing content
					descriptionTextareaRef.style.height = 'auto';
					descriptionTextareaRef.style.height =
						Math.min(descriptionTextareaRef.scrollHeight, 300) + 'px';
				}
			});
		}
	});

	// Handle escape key to close modal
	$effect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key === 'Escape' && open) {
				closeAllDropdowns();
				onClose();
			}
		}

		if (open) {
			document.addEventListener('keydown', handleKeyDown);
			return () => {
				document.removeEventListener('keydown', handleKeyDown);
			};
		}
	});

	// Compute reminderDateTime reactively from dueDate + reminderTime + reminderDayOffset
	$effect(() => {
		if (reminderEnabled && dueDate) {
			const due = dueDate.toDate(getLocalTimeZone());
			const [hours, minutes] = reminderTime.split(':').map(Number);

			if (reminderDayOffset === 'day_before') {
				due.setDate(due.getDate() - 1);
			} else if (reminderDayOffset === 'week_before') {
				due.setDate(due.getDate() - 7);
			}

			due.setHours(hours, minutes, 0, 0);
			reminderDateTime = due.toISOString();
			reminderType = TasksReminderTypeOptions.custom;
		}
	});

	function handleSubmit(e: Event) {
		e.preventDefault();
		if (!title.trim()) return;

		// reminderDateTime is already computed reactively by the $effect
		const effectiveReminderDateTime = reminderDateTime;

		const newTask: Task = {
			id: '0',
			title: title.trim(),
			description: description.trim(),
			status,
			priority,
			projectId: projectId || undefined,
			size,
			createdAt: toPocketBaseDate(),
			updatedAt: toPocketBaseDate(),
			dueDate: dueDate ? toPocketBaseDate(dueDate.toDate(getLocalTimeZone())) : undefined,
			userId: getUser()?.id || '',
			reminderEnabled,
			reminderDateTime: reminderEnabled ? effectiveReminderDateTime : undefined,
			reminderType: reminderEnabled ? reminderType : undefined
		};

		if (isEditing && task && onUpdateTask) {
			// Update existing task - store will handle undefined to null conversion
			const updatedTask: Task = {
				...task,
				title: title.trim(),
				description: description.trim(),
				status,
				priority: priority,
				size: size || undefined,
				projectId: projectId || undefined,
				dueDate: dueDate ? toPocketBaseDate(dueDate.toDate(getLocalTimeZone())) : undefined,
				updatedAt: toPocketBaseDate(),
				reminderEnabled,
				reminderDateTime: reminderEnabled ? effectiveReminderDateTime : undefined,
				reminderType: reminderEnabled ? reminderType : undefined
			};
			onUpdateTask(task.id, updatedTask);
		} else if (!isEditing && onCreateTask && task && onUpdateTask) {
			// Create new task
			onUpdateTask(task.id, {
				...task,
				title: title.trim(),
				description: description.trim(),
				status,
				priority: priority ?? null,
				size: size,
				projectId: projectId,
				dueDate: dueDate ? toPocketBaseDate(dueDate.toDate(getLocalTimeZone())) : undefined,
				updatedAt: toPocketBaseDate(),
				reminderEnabled,
				reminderDateTime: reminderEnabled ? effectiveReminderDateTime : undefined,
				reminderType: reminderEnabled ? reminderType : undefined
			});
		} else if (!isEditing && onCreateTask) {
			// Create new task
			onCreateTask(newTask);
		}

		closeAllDropdowns();

		// Reset form - use filter defaults if available for creating new tasks
		title = '';
		description = '';
		status = TasksStatusOptions.todo;
		priority = !isEditing
			? defaultPriority || TasksPriorityOptions.medium
			: TasksPriorityOptions.medium;
		projectId = !isEditing ? defaultProjectId || undefined : undefined;
		labels = [];
		dueDate = undefined;
		size = undefined;
		reminderEnabled = false;
		reminderDateTime = '';
		reminderType = undefined;
		reminderTime = '09:00';
		reminderDayOffset = 'same_day';
		onClose();
	}

	function formatDate(date: DateValue | undefined): string {
		if (!date) return '';

		const jsDate = date.toDate(getLocalTimeZone());
		const todayDate = new Date();
		const tomorrow = new Date(todayDate);
		tomorrow.setDate(tomorrow.getDate() + 1);

		// Check if it's today
		if (jsDate.toDateString() === todayDate.toDateString()) {
			return m.task_modal_today();
		}

		// Check if it's tomorrow
		if (jsDate.toDateString() === tomorrow.toDateString()) {
			return m.task_modal_tomorrow();
		}

		// Check if it's this year
		if (jsDate.getFullYear() === todayDate.getFullYear()) {
			return jsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
		}

		// Different year
		return jsDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
	}

	function handleDateSelect(selectedDate: DateValue | undefined) {
		dueDate = selectedDate;
	}

	function removeLabel(labelToRemove: string) {
		labels = labels.filter((label) => label !== labelToRemove);
	}

	function closeAllDropdowns() {
		showPriorityDropdown = false;
		showProjectDropdown = false;
		showCalendar = false;
		showDeleteConfirm = false;
	}

	async function handleReminderToggle() {
		if (!reminderEnabled) {
			// Enabling reminder - request permission first
			const granted = await requestNotificationPermission();
			if (!granted) {
				toast.error(m.task_notification_permission_denied());
				return;
			}
			reminderEnabled = true;
			reminderType = TasksReminderTypeOptions.custom;
			reminderDayOffset = 'same_day';
			reminderTime = '09:00';
		} else {
			reminderEnabled = false;
			reminderDateTime = '';
			reminderType = undefined;
		}
	}

	function handleDelete() {
		if (task && onDeleteTask) {
			onDeleteTask(task.id);
			closeAllDropdowns();
			onClose();
		}
	}

	function confirmDelete() {
		showDeleteConfirm = true;
		// Close other dropdowns
		showPriorityDropdown = false;
		showProjectDropdown = false;
		showCalendar = false;
	}
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center p-4"
		in:fade={{ duration: 200, easing: quintOut }}
		out:fade={{ duration: 150, easing: quintOut }}
	>
		<!-- Backdrop -->
		<div
			class="fixed inset-0 bg-black/50 dark:bg-black/50"
			role="button"
			aria-label="Close modal"
			tabindex="0"
			onclick={() => {
				closeAllDropdowns();
				onClose();
			}}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					closeAllDropdowns();
					onClose();
				}
			}}
			in:fade={{ duration: 200, easing: quintOut }}
			out:fade={{ duration: 150, easing: quintOut }}
		></div>

		<!-- Modal -->
		<div
			class="relative my-8 flex max-h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
			in:scale={{ duration: 300, easing: quintOut, start: 0.8 }}
			out:scale={{ duration: 200, easing: quintOut, start: 0.8 }}
			style="transform-origin: center center;"
		>
			<!-- Form -->
			<form onsubmit={handleSubmit} class="flex h-full flex-col">
				<!-- 1. FIXED: Title Header -->
				<div class="flex flex-shrink-0 items-start justify-between px-6 pt-4">
					<div class="flex-1">
						<textarea
							bind:this={titleTextareaRef}
							bind:value={title}
							placeholder={isEditing
								? m.task_modal_title_placeholder()
								: m.task_modal_create_title()}
							class="max-h-[120px] min-h-[28px] w-full resize-none border-0 bg-transparent text-lg font-medium leading-tight text-card-foreground outline-none placeholder:text-muted-foreground"
							rows="1"
							required
							oninput={(e) => {
								// Auto-resize the textarea
								const target = e.target as HTMLTextAreaElement;
								target.style.height = 'auto';
								target.style.height = Math.min(target.scrollHeight, 120) + 'px';
							}}
						></textarea>
					</div>
					<button
						type="button"
						aria-label="Close modal"
						onclick={() => {
							closeAllDropdowns();
							onClose();
						}}
						class="ml-4 rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground"
					>
						<X class="h-5 w-5" />
					</button>
				</div>

				<!-- 2. Desktop Toolbar - Expandable Round Button -->
				<div class="hidden flex-shrink-0 items-center gap-2 px-5 pb-2 md:flex">
					<button
						type="button"
						onclick={() => (showToolbar = !showToolbar)}
						class="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:bg-zinc-900 {showToolbar
							? 'bg-muted text-foreground'
							: ''}"
						aria-label="Toggle format toolbar"
					>
						<Type class="h-4 w-4" />
					</button>
					{#if showToolbar}
						<div class="flex items-center gap-1" transition:slide={{ duration: 200, axis: 'x' }}>
							<EditorToolbar editor={descriptionEditor} />
						</div>
					{/if}
				</div>

				<!-- 3. Mobile Toolbar - Expandable Round Button (appears above keyboard on iOS) -->
				<div class="flex-shrink-0 px-4 pb-2 md:hidden">
					<div class="flex items-center gap-2">
						<button
							type="button"
							onclick={() => (showToolbar = !showToolbar)}
							class="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:bg-zinc-900 {showToolbar
								? 'bg-muted text-foreground'
								: ''}"
							aria-label="Toggle format toolbar"
						>
							<Type class="h-3 w-3" />
						</button>
						{#if showToolbar}
							<!-- <div class="flex-1 overflow-x-auto scrollbar-hide" transition:slide={{ duration: 400, axis: 'x' }}> -->
							<div class="flex items-center gap-1" transition:slide={{ duration: 200, axis: 'x' }}>
								<EditorToolbar editor={descriptionEditor} />
							</div>
						{/if}
					</div>
				</div>

				<!-- 4. SCROLLABLE: Description ONLY -->
				<div class="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
					<TaskDescription
						bind:description
						bind:editor={descriptionEditor}
						placeholder={m.task_modal_notes_placeholder()}
						onUpdate={(newDescription) => {
							description = newDescription;
						}}
					/>
				</div>

				<!-- 5. FIXED: Selected Items Display - Tags/Chips -->
				{#if dueDate || labels.length > 0 || priority !== 'medium' || projectId || reminderEnabled}
					<div class="flex flex-shrink-0 flex-wrap gap-2 px-6 pb-2">
						{#if dueDate}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs text-foreground"
							>
								<svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
									></path>
								</svg>
								{formatDate(dueDate)}
								<button
									aria-label="Remove due date"
									type="button"
									onclick={() => (dueDate = undefined)}
									class="ml-1 hover:text-muted-foreground"
								>
									<svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M6 18L18 6M6 6l12 12"
										></path>
									</svg>
								</button>
							</span>
						{/if}

						{#if priority !== 'medium'}
							{@const Icon = getPriorityIcon(priority)}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs text-foreground"
							>
								<Icon class="h-3 w-3 {getPriorityColor(priority)}" />
								{priorities.find((p) => p.value === priority)?.label}
								<button
									aria-label="Remove priority"
									type="button"
									onclick={() => (priority = TasksPriorityOptions.medium)}
									class="ml-1 hover:text-muted-foreground"
								>
									<svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M6 18L18 6M6 6l12 12"
										></path>
									</svg>
								</button>
							</span>
						{/if}

						{#if projectId}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs text-foreground"
							>
								<Layers
									class="h-3 w-3 {getTextColorClass(
										(availableProjects.find((p) => p.id === projectId)
											?.color as HabitsColorOptions) || HabitsColorOptions.gray
									)}"
								/>
								{availableProjects.find((p) => p.id === projectId)?.name}
								<button
									aria-label="Remove project"
									type="button"
									onclick={() => (projectId = undefined)}
									class="ml-1 hover:text-muted-foreground"
								>
									<X class="h-3 w-3" />
								</button>
							</span>
						{/if}

						{#if reminderEnabled}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs text-foreground"
							>
								<Bell class="h-3 w-3 text-amber-500" />
								{#if reminderDateTime}
									<span class="text-muted-foreground">
										{new Date(reminderDateTime).toLocaleString([], {
											month: 'short',
											day: 'numeric',
											hour: '2-digit',
											minute: '2-digit'
										})}
									</span>
								{:else}
									{m.task_reminder_enabled()}
								{/if}
								<button
									aria-label="Remove reminder"
									type="button"
									onclick={() => {
										reminderEnabled = false;
										reminderDateTime = '';
										reminderType = undefined;
									}}
									class="ml-1 hover:text-muted-foreground"
								>
									<X class="h-3 w-3" />
								</button>
							</span>
						{/if}

						{#each labels as label}
							<span
								class="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs text-foreground"
							>
								<svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
									></path>
								</svg>
								{label}
								<button
									aria-label="Remove label"
									type="button"
									onclick={() => removeLabel(label)}
									class="ml-1 hover:text-muted-foreground"
								>
									<svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											stroke-width="2"
											d="M6 18L18 6M6 6l12 12"
										></path>
									</svg>
								</button>
							</span>
						{/each}
					</div>
				{/if}

				<!-- 6. FIXED: Action Buttons Row -->
				<div
					class="flex flex-shrink-0 items-center justify-between border-t border-border px-6 py-3"
				>
					<!-- Left: Calendar, Priority, Reminder, Project -->
					<div class="flex items-center gap-1 sm:gap-3">
						<!-- Calendar -->
						<Popover.Root bind:open={showCalendar}>
							<Popover.Trigger>
								{#snippet child({ props })}
									<button
										type="button"
										{...props}
										onclick={() => {
											showCalendar = !showCalendar;
											showPriorityDropdown = false;
											showProjectDropdown = false;
										}}
										class="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground {dueDate
											? 'bg-muted text-foreground'
											: ''}"
									>
										<svg
											class="h-5 w-5 {reminderEnabled && dueDate
												? 'text-amber-500'
												: ''}"
											fill="none"
											stroke="currentColor"
											viewBox="0 0 24 24"
										>
											<path
												stroke-linecap="round"
												stroke-linejoin="round"
												stroke-width="2"
												d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
											></path>
										</svg>
									</button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content class="w-auto p-0 dark:border-gray-800" align="start">
								<div
									in:scale={{ duration: 200, start: 0.95 }}
									out:scale={{ duration: 120, start: 0.95 }}
								>
									<Calendar
										value={dueDate}
										onValueChange={handleDateSelect}
										type="single"
										initialFocus
										locale={getLocale()}
									/>
									<div class="flex gap-2 border-t border-border p-3">
										<button
											type="button"
											onclick={() => handleDateSelect(today(getLocalTimeZone()))}
											class="flex-1 rounded-md border border-border px-2 py-1 text-xs text-foreground transition-colors hover:bg-muted"
										>
											{m.task_modal_today()}
										</button>
										<button
											type="button"
											onclick={() => {
												const tomorrow = today(getLocalTimeZone()).add({ days: 1 });
												handleDateSelect(tomorrow);
											}}
											class="flex-1 rounded-md border border-border px-2 py-1 text-xs text-foreground transition-colors hover:bg-muted"
										>
											{m.task_modal_tomorrow()}
										</button>
										<button
											type="button"
											onclick={() => {
												const todayDate = today(getLocalTimeZone());
												const currentDayOfWeek = todayDate.toDate(getLocalTimeZone()).getDay(); // 0 = Sunday, 6 = Saturday
												const daysUntilSaturday = (6 - currentDayOfWeek) % 7;
												const nextSaturday = todayDate.add({
													days: daysUntilSaturday === 0 ? 7 : daysUntilSaturday
												});
												handleDateSelect(nextSaturday);
											}}
											class="flex-1 rounded-md border border-border px-2 py-1 text-xs text-foreground transition-colors hover:bg-muted"
										>
											{m.task_modal_weekend()}
										</button>
									</div>

									<!-- Reminder section -->
									<div class="border-t border-border p-3">
										<div class="flex items-center justify-between">
											<div class="flex items-center gap-2">
												{#if reminderEnabled}
													<Bell class="h-4 w-4 text-amber-500" />
												{:else}
													<BellOff class="h-4 w-4 text-muted-foreground" />
												{/if}
												<span class="text-sm text-foreground">{m.task_reminder()}</span>
											</div>
											<button
												type="button"
												role="switch"
												aria-label={m.task_reminder()}
												aria-checked={reminderEnabled}
												onclick={handleReminderToggle}
												class="relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none {reminderEnabled
													? 'bg-amber-500'
													: 'bg-muted-foreground/30'}"
											>
												<span
													class="pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out {reminderEnabled
														? 'translate-x-4'
														: 'translate-x-0'}"
												></span>
											</button>
										</div>

										{#if reminderEnabled && dueDate}
											<div
												class="mt-2 flex items-center gap-2"
												transition:slide={{ duration: 200 }}
											>
												<input
													type="time"
													bind:value={reminderTime}
													class="w-auto rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
												/>
												<select
													bind:value={reminderDayOffset}
													class="flex-1 appearance-none rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
												>
													<option value="same_day">{m.task_reminder_same_day()}</option>
													<option value="day_before">{m.task_reminder_day_before()}</option>
													<option value="week_before"
														>{m.task_reminder_week_before()}</option
													>
												</select>
											</div>
										{:else if reminderEnabled && !dueDate}
											<p class="mt-2 text-xs text-muted-foreground">
												{m.task_reminder_set_due_date()}
											</p>
										{/if}
									</div>
								</div>
							</Popover.Content>
						</Popover.Root>

						<!-- Priority Dropdown -->
						<Popover.Root bind:open={showPriorityDropdown}>
							<Popover.Trigger>
								{#snippet child({ props })}
									<button
										aria-label="Priority"
										type="button"
										{...props}
										onclick={() => {
											showPriorityDropdown = !showPriorityDropdown;
											showCalendar = false;
											showProjectDropdown = false;
										}}
										class="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground {priority !==
										'medium'
											? 'bg-muted text-foreground'
											: ''}"
									>
										{#if priority}
											{@const Icon = getPriorityIcon(priority)}
											<Icon class="h-5 w-5 {getPriorityColor(priority)}" />
										{/if}
									</button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content class="min-w-[140px] p-1" align="start">
								<div
									in:scale={{ duration: 200, start: 0.95 }}
									out:scale={{ duration: 120, start: 0.95 }}
								>
									{#each priorities as priorityOption}
										{@const Icon = getPriorityIcon(priorityOption.value)}
										<button
											type="button"
											onclick={() => {
												priority = priorityOption.value;
												showPriorityDropdown = false;
											}}
											class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors first:rounded-t-lg last:rounded-b-lg hover:bg-muted {priority ===
											priorityOption.value
												? 'bg-muted font-medium'
												: ''}"
										>
											<Icon class="h-4 w-4 {getPriorityColor(priorityOption.value)}" />
											{priorityOption.label}
										</button>
									{/each}
								</div>
							</Popover.Content>
						</Popover.Root>

						<!-- Project -->
						<Popover.Root bind:open={showProjectDropdown}>
							<Popover.Trigger>
								{#snippet child({ props })}
									<button
										aria-label="Project"
										type="button"
										{...props}
										onclick={() => {
											showProjectDropdown = !showProjectDropdown;
											showCalendar = false;
											showPriorityDropdown = false;
										}}
										class="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground {projectId
											? 'bg-muted text-foreground'
											: ''}"
									>
										<Layers
											class="h-5 w-5 {getTextColorClass(
												(availableProjects.find((p) => p.id === projectId)
													?.color as HabitsColorOptions) || HabitsColorOptions.gray
											)}"
										/>
									</button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content
								class="flex max-h-[250px] min-w-[160px] flex-col overflow-auto p-0"
								align="start"
							>
								<div
									in:scale={{ duration: 200, start: 0.95 }}
									out:scale={{ duration: 120, start: 0.95 }}
								>
									<!-- No Project (Fixed) -->
									<div class="p-1">
										<button
											type="button"
											onclick={() => {
												projectId = undefined;
												showProjectDropdown = false;
											}}
											class="flex w-full items-center gap-2 rounded-t-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted {!projectId
												? 'bg-muted font-medium'
												: ''}"
										>
											<Layers class="h-4 w-4 text-gray-400" />
											{m.task_modal_no_project()}
										</button>
									</div>

									<!-- Scrollable Projects List -->
									<div class="scrollbar-hide max-h-[250px] overflow-y-auto px-1">
										{#each availableProjects as project}
											<button
												type="button"
												onclick={() => {
													projectId = project.id;
													showProjectDropdown = false;
												}}
												class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted {projectId ===
												project.id
													? 'bg-muted font-medium'
													: ''}"
											>
												<Layers
													class="h-4 w-4 {getTextColorClass(
														(project.color as HabitsColorOptions) ?? HabitsColorOptions.gray
													)}"
												/>
												{project.name}
											</button>
										{/each}
									</div>

									<!-- Create New Project (Fixed) -->
									<div class="border-t border-border p-1">
										<button
											type="button"
											onclick={() => {
												showProjectDropdown = false;
												modalsActions.openCreateProject();
											}}
											class="flex w-full items-center gap-2 rounded-b-lg px-3 py-2 text-left text-sm text-primary transition-colors hover:bg-muted"
										>
											<Plus class="h-4 w-4" />
											{m.task_modal_create_new_project()}
										</button>
									</div>
								</div>
							</Popover.Content>
						</Popover.Root>
					</div>

					<!-- Right: Action Buttons -->
					<div class="flex items-center gap-1 sm:gap-2">
						{#if isEditing && onDeleteTask}
							<!-- Delete Button with Confirmation -->
							<div class="relative">
								<Button
									type="button"
									variant="ghost"
									size="icon"
									onclick={confirmDelete}
									class="rounded-full p-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
								>
									<Trash2 class="h-4 w-4" />
								</Button>

								{#if showDeleteConfirm}
									<div
										class="absolute bottom-full right-0 mb-2 min-w-[200px] rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg"
										in:scale={{ duration: 200, start: 0.95 }}
										out:scale={{ duration: 120, start: 0.95 }}
									>
										<p class="mb-3 text-sm text-foreground">{m.task_modal_delete_confirm()}</p>
										<div class="flex gap-2">
											<Button
												type="button"
												variant="destructive"
												size="sm"
												onclick={handleDelete}
												class="flex-1"
											>
												{m.task_modal_delete()}
											</Button>
											<Button
												type="button"
												variant="outline"
												size="sm"
												onclick={() => (showDeleteConfirm = false)}
												class="flex-1"
											>
												{m.task_modal_cancel()}
											</Button>
										</div>
									</div>
								{/if}
							</div>
						{/if}

						<Button
							type="submit"
							class="rounded-full bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
							disabled={!title.trim()}
						>
							{isEditing ? m.task_modal_update() : m.task_modal_save()}
						</Button>
					</div>
				</div>
			</form>
		</div>
	</div>
{/if}
