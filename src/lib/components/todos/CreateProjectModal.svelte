<script lang="ts">
	import type { ProjectsRecord as Project } from '$lib/types';
	import { asIso } from '$lib/types/helpers';
	import { fade, scale } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import { X, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { HabitsColorOptions } from '$lib/types';
	import ColorSelector from '$lib/components/color-selector.svelte';
	import { getUser } from '$lib/stores/auth-pocketbase.svelte';
	import { getHabitColorFromString } from '$lib/utils/utils';
	import { tasksActions } from '$lib/stores/tasks.svelte';
	import { modalsActions } from '$lib/stores/modals.svelte';
	import * as m from '$lib/paraglide/messages';
	import TaskDescription from './TaskDescription.svelte';

	let {
		open,
		onClose = () => {},
		project = undefined
	}: {
		open: boolean;
		onClose?: () => void;
		project?: Project; // Optional - if provided, we're editing; if not, we're creating
	} = $props();

	// Determine if we're editing or creating
	const isEditing = $derived(!!project);

	let name = $state('');
	let description = $state('');
	let color = $state<HabitsColorOptions>(HabitsColorOptions.blue);
	let status = $state<Project['status']>('todo');
	let showDeleteConfirm = $state(false);
	let sharedEmails = $state<string[]>([]);
	let emailInputValue = $state('');
	let emailError = $state('');

	// Reference to the name textarea for programmatic focus
	let nameTextareaRef = $state<HTMLTextAreaElement | undefined>(undefined);

	// Initialize form state when project changes or modal opens
	$effect(() => {
		if (open && project) {
			// Editing mode - populate form with existing project data
			name = project.name;
			description = project.description || '';
			color = project.color ? getHabitColorFromString(project.color) : HabitsColorOptions.blue;
			status = project.status;
			sharedEmails = project.sharedWith ? [...(project.sharedWith as string[])] : [];
		} else if (open && !project) {
			// Creating mode - reset form
			name = '';
			description = '';
			color = HabitsColorOptions.blue;
			status = 'todo';
			sharedEmails = [];
		}
		emailInputValue = '';
		emailError = '';
	});

	// Handle autofocus when modal opens and resize textarea for existing content
	$effect(() => {
		if (open) {
			// Use requestAnimationFrame to ensure the element is rendered
			requestAnimationFrame(() => {
				if (nameTextareaRef) {
					nameTextareaRef.focus();
					// Resize textarea to fit existing content
					nameTextareaRef.style.height = 'auto';
					nameTextareaRef.style.height = Math.min(nameTextareaRef.scrollHeight, 120) + 'px';
				}
			});
		}
	});

	// Handle escape key to close modal
	$effect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key === 'Escape' && open) {
				// Stop propagation to prevent parent modals from also closing
				e.stopPropagation();
				if (showDeleteConfirm) {
					showDeleteConfirm = false;
				} else {
					onClose();
				}
			}
		}

		if (open) {
			document.addEventListener('keydown', handleKeyDown);
			return () => {
				document.removeEventListener('keydown', handleKeyDown);
			};
		}
	});

	function addEmail() {
		const email = emailInputValue.trim().toLowerCase();
		if (!email) return;
		if (
			!email.includes('@') ||
			email.split('@').length !== 2 ||
			!email.split('@')[1].includes('.')
		) {
			emailError = m.project_modal_share_invalid_email();
			return;
		}
		if (sharedEmails.includes(email)) {
			emailError = m.project_modal_share_already_added();
			return;
		}
		sharedEmails = [...sharedEmails, email];
		emailInputValue = '';
		emailError = '';
	}

	function removeEmail(email: string) {
		sharedEmails = sharedEmails.filter((e) => e !== email);
	}

	async function handleSubmit(e: Event) {
		e.preventDefault();
		if (!name.trim()) return;

		try {
			if (isEditing && project) {
				// Update existing project
				const updatedProject: Project = {
					...project,
					name: name.trim(),
					description: description.trim(),
					color,
					status,
					sharedWith: sharedEmails,
					updatedAt: asIso(new Date().toISOString())
				};
				await tasksActions.updateProject(updatedProject);
			} else if (!isEditing) {
				// Create new project
				await tasksActions.createProject({
					id: '0',
					name: name.trim(),
					description: description.trim(),
					status,
					color,
					userId: getUser()?.id || '',
					sharedWith: sharedEmails,
					createdAt: asIso(new Date().toISOString()),
					updatedAt: asIso(new Date().toISOString())
				});
			}

			// Reset form and close modal via centralized system
			name = '';
			description = '';
			status = 'todo';
			sharedEmails = [];
			emailInputValue = '';
			emailError = '';
			showDeleteConfirm = false;
			modalsActions.closeCreateProject();
		} catch (err) {
			console.error('Failed to save project:', err);
			// Error handling is done in the store with toast messages
		}
	}

	async function handleDelete() {
		if (project) {
			try {
				await tasksActions.deleteProject(project.id);
				showDeleteConfirm = false;
				modalsActions.closeCreateProject();
			} catch (err) {
				console.error('Failed to delete project:', err);
				// Error handling is done in the store with toast messages
			}
		}
	}

	function confirmDelete() {
		showDeleteConfirm = true;
	}

	function closeModal() {
		showDeleteConfirm = false;
		modalsActions.closeCreateProject();
	}
</script>

{#if open}
	<div
		class="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[10vh] sm:items-center sm:pt-4"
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
			<form onsubmit={handleSubmit} class="space-y-0">
				<!-- Header -->
				<div class="flex items-start justify-between p-6 pb-4">
					<div class="flex-1">
						<textarea
							bind:this={nameTextareaRef}
							bind:value={name}
							placeholder={m.project_modal_name_placeholder()}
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
					<div class="ml-4 flex items-center gap-2">
						{#if isEditing}
							<!-- Delete Button with Confirmation -->
							<div class="relative">
								<Button
									type="button"
									variant="ghost"
									size="icon"
									onclick={confirmDelete}
									class="rounded-full p-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
								>
									<Trash2 class="h-5 w-5" />
								</Button>

								{#if showDeleteConfirm}
									<div
										class="absolute right-0 top-full z-[70] mb-2 min-w-[200px] rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg"
										in:scale={{ duration: 200, start: 0.95 }}
										out:scale={{ duration: 120, start: 0.95 }}
									>
										<p class="mb-3 text-sm text-foreground">{m.project_modal_delete_confirm()}</p>
										<p class="mb-3 text-xs text-muted-foreground">
											{m.project_modal_delete_warning()}
										</p>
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
						<button
							type="button"
							aria-label="Close modal"
							onclick={closeModal}
							class="rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground"
						>
							<X class="h-5 w-5" />
						</button>
					</div>
				</div>

				<!-- Description -->
				<div class="px-6">
					<TaskDescription
						{description}
						placeholder={m.project_modal_description_placeholder()}
						onUpdate={(newDescription) => {
							description = newDescription;
						}}
					/>
				</div>

				<!-- Color Selector -->
				<div class="px-6 pb-3">
					<div class="space-y-2">
						<span class="text-sm font-medium text-muted-foreground"
							>{m.project_modal_color_label()}</span
						>
						<ColorSelector bind:selectedColor={color} />
					</div>
				</div>

				<!-- Share Section -->
				<div class="px-6 pb-3">
					<div class="space-y-2">
						<span class="text-sm font-medium text-muted-foreground"
							>{m.project_modal_share_label()}</span
						>
						<div class="flex gap-2">
							<input
								type="email"
								bind:value={emailInputValue}
								placeholder={m.project_modal_share_email_placeholder()}
								class="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
								onkeydown={(e) => {
									if (e.key === 'Enter') {
										e.preventDefault();
										addEmail();
									}
								}}
							/>
							<button
								type="button"
								onclick={addEmail}
								class="rounded-md bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary/80"
							>
								{m.project_modal_share_add()}
							</button>
						</div>
						{#if emailError}
							<p class="text-xs text-destructive">{emailError}</p>
						{/if}
						{#if sharedEmails.length > 0}
							<div class="flex flex-wrap gap-1.5 pt-1">
								{#each sharedEmails as email}
									<div
										class="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground"
									>
										<span>{email}</span>
										<button
											type="button"
											onclick={() => removeEmail(email)}
											aria-label={m.project_modal_share_remove_email()}
											class="ml-0.5 rounded-full text-muted-foreground transition-colors hover:text-foreground"
										>
											<X class="h-3 w-3" />
										</button>
									</div>
								{/each}
							</div>
						{/if}
					</div>
				</div>

				<!-- Action Button -->
				<div class="flex justify-end border-t border-border px-6 py-4">
					<button
						type="submit"
						class="rounded-full bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
						disabled={!name.trim()}
					>
						{isEditing ? m.task_modal_update() : m.project_modal_create()}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
