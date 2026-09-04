<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { Editor } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import TaskList from '@tiptap/extension-task-list';
	import TaskItem from '@tiptap/extension-task-item';
	import Placeholder from '@tiptap/extension-placeholder';

	let {
		description = $bindable(),
		onUpdate,
		placeholder = 'Add description...',
		editable = true,
		editor = $bindable(null)
	}: {
		description: string;
		onUpdate?: (newDescription: string) => void;
		placeholder?: string;
		editable?: boolean;
		editor?: Editor | null;
	} = $props();

	let element: HTMLElement;
	let editorState = $state<{ editor: Editor | null }>({ editor: null });

	onMount(() => {
		editorState.editor = new Editor({
			element: element,
			extensions: [
				StarterKit.configure({
					heading: {
						levels: [1, 2, 3]
					},
					horizontalRule: false,
					codeBlock: {
						HTMLAttributes: {
							class: 'code-block'
						}
					},
					bulletList: {
						keepMarks: true,
						keepAttributes: false
					},
					orderedList: {
						keepMarks: true,
						keepAttributes: false
					}
				}),
				TaskList,
				TaskItem.configure({
					nested: true,
					HTMLAttributes: {
						class: 'task-item'
					}
				}),
				Placeholder.configure({
					placeholder: editable
						? placeholder + " Type '[]' for checklist, code blocks, headings..."
						: placeholder,
					emptyEditorClass: 'is-editor-empty',
					emptyNodeClass: 'is-empty',
					showOnlyWhenEditable: true,
					considerAnyAsEmpty: false
				})
			],
			content: description || '<p></p>',
			editable: editable,
			onUpdate: ({ editor }) => {
				if (onUpdate) {
					const html = editor.getHTML();
					// Only update if there's actual content
					if (html !== '<p></p>') {
						onUpdate(html);
					} else {
						onUpdate('');
					}
				}
				editorState = { editor };
			},
			editorProps: {
				attributes: {
					class: editable
						? 'prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[60px] text-sm'
						: 'prose prose-sm dark:prose-invert max-w-none text-xs'
				}
			}
		});
	});

	onDestroy(() => {
		editorState.editor?.destroy();
	});

	// Update editor content when description prop changes externally
	$effect(() => {
		if (editorState.editor) {
			const currentContent = editorState.editor.getHTML();
			const newContent = description || '<p></p>';

			if (currentContent !== newContent && !editorState.editor.isFocused) {
				editorState.editor.commands.setContent(newContent);
			}
		}
	});

	// Sync editor instance to parent via bindable prop
	$effect(() => {
		if (editorState.editor) {
			editor = editorState.editor;
		}
	});
</script>

<div bind:this={element} class="tiptap-editor bg-transparent"></div>

<style>
	:global(.tiptap-editor .ProseMirror) {
		outline: none;
	}

	/* Placeholder styling - Only show when entire editor is empty, not on every line */
	:global(.tiptap-editor .ProseMirror.is-editor-empty p.is-empty:first-child::before) {
		content: attr(data-placeholder);
		float: left;
		color: hsl(var(--muted-foreground));
		pointer-events: none;
		height: 0;
		font-size: 0.875rem;
	}

	/* Task list styles */
	:global(.tiptap-editor ul[data-type='taskList']) {
		list-style: none;
		padding-left: 0;
		margin: 0.5rem 0;
	}

	:global(.tiptap-editor ul[data-type='taskList'] li) {
		display: flex;
		align-items: flex-start;
		margin-bottom: 0.375rem;
		padding: 0;
	}

	:global(.tiptap-editor ul[data-type='taskList'] li > label) {
		flex: 0 0 auto;
		margin-right: 0.5rem;
		margin-top: 0.125rem;
		user-select: none;
		display: flex;
		align-items: center;
	}

	:global(.tiptap-editor ul[data-type='taskList'] li > div) {
		flex: 1 1 auto;
	}

	:global(.tiptap-editor ul[data-type='taskList'] input[type='checkbox']) {
		cursor: pointer;
		width: 1rem;
		height: 1rem;
		margin: 0;
		/* Use purple/blue from Tailwind - more subtle and elegant */
		accent-color: #8b5cf6; /* Tailwind purple-500 */
	}

	/* Strike through completed tasks */
	:global(.tiptap-editor ul[data-type='taskList'] li[data-checked='true'] > div) {
		text-decoration: line-through;
		opacity: 0.6;
	}

	/* Non-editable mode - disable checkbox interaction */
	:global(.tiptap-editor .ProseMirror[contenteditable='false'] input[type='checkbox']) {
		pointer-events: none;
		cursor: default;
	}

	/* Paragraph margins */
	:global(.tiptap-editor .ProseMirror p) {
		margin: 0.5rem 0;
	}

	:global(.tiptap-editor .ProseMirror p:first-child) {
		margin-top: 0;
	}

	:global(.tiptap-editor .ProseMirror p:last-child) {
		margin-bottom: 0;
	}

	/* Headings */
	:global(.tiptap-editor .ProseMirror h1) {
		font-size: 1.5rem;
		font-weight: 700;
		line-height: 1.3;
		margin: 1rem 0 0.5rem 0;
	}

	:global(.tiptap-editor .ProseMirror h1:first-child) {
		margin-top: 0;
	}

	:global(.tiptap-editor .ProseMirror h2) {
		font-size: 1.25rem;
		font-weight: 600;
		line-height: 1.3;
		margin: 0.875rem 0 0.5rem 0;
	}

	:global(.tiptap-editor .ProseMirror h2:first-child) {
		margin-top: 0;
	}

	:global(.tiptap-editor .ProseMirror h3) {
		font-size: 1.125rem;
		font-weight: 600;
		line-height: 1.4;
		margin: 0.75rem 0 0.5rem 0;
	}

	:global(.tiptap-editor .ProseMirror h3:first-child) {
		margin-top: 0;
	}

	/* Bullet lists */
	:global(.tiptap-editor .ProseMirror ul:not([data-type='taskList'])) {
		padding-left: 1.5rem;
		margin: 0.5rem 0;
		list-style-type: disc;
	}

	:global(.tiptap-editor .ProseMirror ul:not([data-type='taskList']) li) {
		padding-left: 0.25rem;
		margin-bottom: 0.25rem;
	}

	/* Ordered lists */
	:global(.tiptap-editor .ProseMirror ol) {
		padding-left: 1.5rem;
		margin: 0.5rem 0;
		list-style-type: decimal;
	}

	:global(.tiptap-editor .ProseMirror ol li) {
		padding-left: 0.25rem;
		margin-bottom: 0.25rem;
	}

	/* Nested lists */
	:global(.tiptap-editor .ProseMirror li > ul),
	:global(.tiptap-editor .ProseMirror li > ol) {
		margin-top: 0.25rem;
		margin-bottom: 0.25rem;
	}

	/* Strong/bold */
	:global(.tiptap-editor .ProseMirror strong) {
		font-weight: 600;
	}

	/* Italic */
	:global(.tiptap-editor .ProseMirror em) {
		font-style: italic;
	}

	/* Strike through */
	:global(.tiptap-editor .ProseMirror s) {
		text-decoration: line-through;
	}

	/* Code inline - Nuclear override for all prose variants */
	:global(.tiptap-editor code),
	:global(.tiptap-editor .prose code),
	:global(.tiptap-editor .prose-sm code),
	:global(.tiptap-editor .prose-invert code),
	:global(.dark .tiptap-editor code),
	:global(.dark .tiptap-editor .prose code),
	:global(.dark .tiptap-editor .prose-sm code),
	:global(.dark .tiptap-editor .prose-invert code),
	:global(.tiptap-editor .ProseMirror code) {
		background-color: rgb(244 244 245) !important;
		background: rgb(244 244 245) !important;
		padding: 0.125rem 0.375rem !important;
		border-radius: 0.25rem !important;
		font-size: 0.875em !important;
		font-family: 'Courier New', Courier, monospace !important;
		color: rgb(9 9 11) !important;
		font-weight: 400 !important;
	}

	/* Dark mode code inline */
	:global(.dark .tiptap-editor code),
	:global(.dark .tiptap-editor .prose code),
	:global(.dark .tiptap-editor .prose-sm code),
	:global(.dark .tiptap-editor .prose-invert code),
	:global(.dark .tiptap-editor .ProseMirror code) {
		background-color: rgb(39 39 42) !important;
		background: rgb(39 39 42) !important;
		color: rgb(250 250 250) !important;
	}

	/* Remove prose code pseudo-elements that add quotes */
	:global(.tiptap-editor code::before),
	:global(.tiptap-editor code::after),
	:global(.tiptap-editor .prose code::before),
	:global(.tiptap-editor .prose code::after),
	:global(.tiptap-editor .prose-invert code::before),
	:global(.tiptap-editor .prose-invert code::after) {
		content: '' !important;
		display: none !important;
	}

	/* Code block - Nuclear override for all prose variants */
	:global(.tiptap-editor pre),
	:global(.tiptap-editor .prose pre),
	:global(.tiptap-editor .prose-sm pre),
	:global(.tiptap-editor .prose-invert pre),
	:global(.dark .tiptap-editor pre),
	:global(.dark .tiptap-editor .prose pre),
	:global(.dark .tiptap-editor .prose-sm pre),
	:global(.dark .tiptap-editor .prose-invert pre),
	:global(.tiptap-editor .ProseMirror pre) {
		background-color: rgb(244 244 245) !important;
		background: rgb(244 244 245) !important;
		border: 1px solid rgb(228 228 231) !important;
		border-radius: 0.375rem !important;
		padding: 0.75rem 1rem !important;
		margin: 0.5rem 0 !important;
		overflow-x: auto !important;
		font-family: 'Courier New', Courier, monospace !important;
		font-size: 0.875rem !important;
		line-height: 1.5 !important;
		color: rgb(9 9 11) !important;
	}

	/* Dark mode code block */
	:global(.dark .tiptap-editor pre),
	:global(.dark .tiptap-editor .prose pre),
	:global(.dark .tiptap-editor .prose-sm pre),
	:global(.dark .tiptap-editor .prose-invert pre),
	:global(.dark .tiptap-editor .ProseMirror pre) {
		background-color: rgb(39 39 42) !important;
		background: rgb(39 39 42) !important;
		border-color: rgb(39 39 42) !important;
		color: rgb(250 250 250) !important;
	}

	:global(.tiptap-editor pre code),
	:global(.tiptap-editor .prose pre code),
	:global(.tiptap-editor .prose-invert pre code),
	:global(.dark .tiptap-editor pre code),
	:global(.dark .tiptap-editor .prose pre code),
	:global(.dark .tiptap-editor .prose-invert pre code),
	:global(.tiptap-editor .ProseMirror pre code) {
		background-color: transparent !important;
		background: transparent !important;
		padding: 0 !important;
		border-radius: 0 !important;
		font-size: inherit !important;
		color: inherit !important;
		font-weight: inherit !important;
	}

	/* Blockquote */
	:global(.tiptap-editor .ProseMirror blockquote) {
		border-left: 3px solid hsl(var(--border));
		padding-left: 1rem;
		margin: 0.5rem 0;
		color: inherit;
	}
</style>
