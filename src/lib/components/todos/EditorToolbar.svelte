<script lang="ts">
	import type { Editor } from '@tiptap/core';
	import {
		Bold,
		Italic,
		Strikethrough,
		Code,
		Heading1,
		Heading2,
		Heading3,
		List,
		ListOrdered,
		ListChecks,
		CodeSquare,
		Quote,
		Undo,
		Redo,
		ChevronDown,
		Pilcrow
	} from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Separator } from '$lib/components/ui/separator';
	import { cn } from '$lib/utils';

	let {
		editor,
		class: className
	}: {
		editor: Editor | null;
		class?: string;
	} = $props();

	// Reactive active states
	const isBold = $derived(editor?.isActive('bold') ?? false);
	const isItalic = $derived(editor?.isActive('italic') ?? false);
	const isStrike = $derived(editor?.isActive('strike') ?? false);
	const isCode = $derived(editor?.isActive('code') ?? false);
	const isBulletList = $derived(editor?.isActive('bulletList') ?? false);
	const isOrderedList = $derived(editor?.isActive('orderedList') ?? false);
	const isTaskList = $derived(editor?.isActive('taskList') ?? false);
	const isCodeBlock = $derived(editor?.isActive('codeBlock') ?? false);
	const isBlockquote = $derived(editor?.isActive('blockquote') ?? false);
	const isH1 = $derived(editor?.isActive('heading', { level: 1 }) ?? false);
	const isH2 = $derived(editor?.isActive('heading', { level: 2 }) ?? false);
	const isH3 = $derived(editor?.isActive('heading', { level: 3 }) ?? false);

	// Determine current heading level or paragraph
	const currentHeading = $derived.by(() => {
		if (isH1) return 'H1';
		if (isH2) return 'H2';
		if (isH3) return 'H3';
		return 'Paragraph';
	});

	// Formatting actions
	function toggleBold() {
		if (!editor) return;
		editor.chain().focus().toggleBold().run();
	}

	function toggleItalic() {
		if (!editor) return;
		editor.chain().focus().toggleItalic().run();
	}

	function toggleStrike() {
		if (!editor) return;
		editor.chain().focus().toggleStrike().run();
	}

	function toggleCode() {
		if (!editor) return;
		editor.chain().focus().toggleCode().run();
	}

	function toggleBulletList() {
		if (!editor) return;
		editor.chain().focus().toggleBulletList().run();
	}

	function toggleOrderedList() {
		if (!editor) return;
		editor.chain().focus().toggleOrderedList().run();
	}

	function toggleTaskList() {
		if (!editor) return;
		editor.chain().focus().toggleTaskList().run();
	}

	function toggleCodeBlock() {
		if (!editor) return;
		editor.chain().focus().toggleCodeBlock().run();
	}

	function toggleBlockquote() {
		if (!editor) return;
		editor.chain().focus().toggleBlockquote().run();
	}

	function setHeading(level: 1 | 2 | 3) {
		if (!editor) return;
		editor.chain().focus().setHeading({ level }).run();
	}

	function setParagraph() {
		if (!editor) return;
		editor.chain().focus().setParagraph().run();
	}

	function undo() {
		if (!editor) return;
		editor.chain().focus().undo().run();
	}

	function redo() {
		if (!editor) return;
		editor.chain().focus().redo().run();
	}

	// Button style helper with more prominent active state
	function getButtonClass(isActive: boolean) {
		return cn(
			'h-9 w-9',
			isActive
				? 'bg-primary/10 text-foreground ring-1 ring-primary/20'
				: 'text-muted-foreground hover:bg-muted hover:text-foreground'
		);
	}
</script>

<!-- Desktop Toolbar (≥768px) -->
<div class={cn('hidden md:flex items-center gap-1', className)}>
	<!-- Text Formatting Group -->
	<div class="flex items-center gap-1">
		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isBold)}
			onclick={toggleBold}
			disabled={!editor}
			aria-label="Bold"
			aria-pressed={isBold}
		>
			<Bold class="h-4 w-4" />
		</Button>

		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isItalic)}
			onclick={toggleItalic}
			disabled={!editor}
			aria-label="Italic"
			aria-pressed={isItalic}
		>
			<Italic class="h-4 w-4" />
		</Button>

		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isStrike)}
			onclick={toggleStrike}
			disabled={!editor}
			aria-label="Strikethrough"
			aria-pressed={isStrike}
		>
			<Strikethrough class="h-4 w-4" />
		</Button>

		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isCode)}
			onclick={toggleCode}
			disabled={!editor}
			aria-label="Inline code"
			aria-pressed={isCode}
		>
			<Code class="h-4 w-4" />
		</Button>
	</div>

	<Separator orientation="vertical" class="h-6" />

	<!-- Heading Dropdown -->
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<button
					{...props}
					type="button"
					class={cn(
						'inline-flex items-center justify-center gap-1 rounded-md px-3 py-2 text-xs font-medium transition-colors',
						'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
						'disabled:pointer-events-none disabled:opacity-50',
						(isH1 || isH2 || isH3)
							? 'bg-primary/10 text-foreground ring-1 ring-primary/20'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'
					)}
					disabled={!editor}
				>
					<span>{currentHeading}</span>
					<ChevronDown class="h-3 w-3" />
				</button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="start" class="w-36 border-none">
			<DropdownMenu.Item onclick={setParagraph} class="gap-2">
				<Pilcrow class="h-4 w-4" />
				<span>Paragraph</span>
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => setHeading(1)} class="gap-2">
				<Heading1 class="h-4 w-4" />
				<span>Heading 1</span>
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => setHeading(2)} class="gap-2">
				<Heading2 class="h-4 w-4" />
				<span>Heading 2</span>
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => setHeading(3)} class="gap-2">
				<Heading3 class="h-4 w-4" />
				<span>Heading 3</span>
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>

	<Separator orientation="vertical" class="h-6" />

	<!-- List Group -->
	<div class="flex items-center gap-1">
		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isBulletList)}
			onclick={toggleBulletList}
			disabled={!editor}
			aria-label="Bullet list"
			aria-pressed={isBulletList}
		>
			<List class="h-4 w-4" />
		</Button>

		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isOrderedList)}
			onclick={toggleOrderedList}
			disabled={!editor}
			aria-label="Ordered list"
			aria-pressed={isOrderedList}
		>
			<ListOrdered class="h-4 w-4" />
		</Button>

		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isTaskList)}
			onclick={toggleTaskList}
			disabled={!editor}
			aria-label="Task list"
			aria-pressed={isTaskList}
		>
			<ListChecks class="h-4 w-4" />
		</Button>
	</div>

	<Separator orientation="vertical" class="h-6" />

	<!-- Block Group -->
	<div class="flex items-center gap-1">
		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isCodeBlock)}
			onclick={toggleCodeBlock}
			disabled={!editor}
			aria-label="Code block"
			aria-pressed={isCodeBlock}
		>
			<CodeSquare class="h-4 w-4" />
		</Button>

		<Button
			variant="ghost"
			size="icon"
			class={getButtonClass(isBlockquote)}
			onclick={toggleBlockquote}
			disabled={!editor}
			aria-label="Quote"
			aria-pressed={isBlockquote}
		>
			<Quote class="h-4 w-4" />
		</Button>
	</div>

	<Separator orientation="vertical" class="h-6" />

	<!-- History Group -->
	<div class="flex items-center gap-1">
		<Button
			variant="ghost"
			size="icon"
			class="h-9 w-9 text-muted-foreground hover:bg-muted hover:text-foreground"
			onclick={undo}
			disabled={!editor}
			aria-label="Undo"
		>
			<Undo class="h-4 w-4" />
		</Button>

		<Button
			variant="ghost"
			size="icon"
			class="h-9 w-9 text-muted-foreground hover:bg-muted hover:text-foreground"
			onclick={redo}
			disabled={!editor}
			aria-label="Redo"
		>
			<Redo class="h-4 w-4" />
		</Button>
	</div>
</div>

<!-- Mobile Toolbar (<768px) - Horizontal scrollable -->
<div class={cn('flex md:hidden items-center gap-1 overflow-x-auto scrollbar-hide', className)}>
	<!-- <Button
		variant="ghost"
		size="icon"
		class={cn('h-9 w-9 flex-shrink-0', getButtonClass(isBold))}
		onclick={toggleBold}
		disabled={!editor}
		aria-label="Bold"
		aria-pressed={isBold}
	>
		<Bold class="h-4 w-4" />
	</Button> -->

	<!-- <Button
		variant="ghost"
		size="icon"
		class={cn('h-9 w-9 flex-shrink-0', getButtonClass(isItalic))}
		onclick={toggleItalic}
		disabled={!editor}
		aria-label="Italic"
		aria-pressed={isItalic}
	>
		<Italic class="h-4 w-4" />
	</Button> -->
<!-- 
	<Button
		variant="ghost"
		size="icon"
		class={cn('h-9 w-9 flex-shrink-0', getButtonClass(isStrike))}
		onclick={toggleStrike}
		disabled={!editor}
		aria-label="Strikethrough"
		aria-pressed={isStrike}
	>
		<Strikethrough class="h-4 w-4" />
	</Button> -->

	<!-- Heading Dropdown (Mobile) -->
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<button
					{...props}
					type="button"
					class={cn(
						'inline-flex border-none items-center justify-center rounded-md h-9 w-9 flex-shrink-0 transition-colors',
						'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
						'disabled:pointer-events-none disabled:opacity-50',
						(isH1 || isH2 || isH3)
							? 'bg-primary/10 text-foreground ring-1 ring-primary/20'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'
					)}
					disabled={!editor}
					aria-label="Heading"
				>
					{#if isH1}
						<Heading1 class="h-4 w-4" />
					{:else if isH2}
						<Heading2 class="h-4 w-4" />
					{:else if isH3}
						<Heading3 class="h-4 w-4" />
					{:else}
						<Pilcrow class="h-4 w-4" />
					{/if}
				</button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="start" class="w-36 border-none">
			<DropdownMenu.Item onclick={setParagraph} class="gap-2">
				<Pilcrow class="h-4 w-4" />
				<span>Paragraph</span>
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => setHeading(1)} class="gap-2">
				<Heading1 class="h-4 w-4" />
				<span>Heading 1</span>
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => setHeading(2)} class="gap-2">
				<Heading2 class="h-4 w-4" />
				<span>Heading 2</span>
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => setHeading(3)} class="gap-2">
				<Heading3 class="h-4 w-4" />
				<span>Heading 3</span>
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>

	<Button
		variant="ghost"
		size="icon"
		class={cn('h-9 w-9 flex-shrink-0', getButtonClass(isTaskList))}
		onclick={toggleTaskList}
		disabled={!editor}
		aria-label="Task list"
		aria-pressed={isTaskList}
	>
		<ListChecks class="h-4 w-4" />
	</Button>
	<!-- <Button
		variant="ghost"
		size="icon"
		class={cn('h-9 w-9 flex-shrink-0', getButtonClass(isBulletList))}
		onclick={toggleBulletList}
		disabled={!editor}
		aria-label="Bullet list"
		aria-pressed={isBulletList}
	>
		<List class="h-4 w-4" />
	</Button> -->

	<Button
		variant="ghost"
		size="icon"
		class={cn('h-9 w-9 flex-shrink-0', getButtonClass(isOrderedList))}
		onclick={toggleOrderedList}
		disabled={!editor}
		aria-label="Ordered list"
		aria-pressed={isOrderedList}
	>
		<ListOrdered class="h-4 w-4" />
	</Button>



	<Button
		variant="ghost"
		size="icon"
		class={cn('h-9 w-9 flex-shrink-0', getButtonClass(isCodeBlock))}
		onclick={toggleCodeBlock}
		disabled={!editor}
		aria-label="Code block"
		aria-pressed={isCodeBlock}
	>
		<CodeSquare class="h-4 w-4" />
	</Button>

	<Button
		variant="ghost"
		size="icon"
		class={cn('h-9 w-9 flex-shrink-0', getButtonClass(isBlockquote))}
		onclick={toggleBlockquote}
		disabled={!editor}
		aria-label="Quote"
		aria-pressed={isBlockquote}
	>
		<Quote class="h-4 w-4" />
	</Button>

	<Button
		variant="ghost"
		size="icon"
		class="h-9 w-9 flex-shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground"
		onclick={undo}
		disabled={!editor}
		aria-label="Undo"
	>
		<Undo class="h-4 w-4" />
	</Button>

	<Button
		variant="ghost"
		size="icon"
		class="h-9 w-9 flex-shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground"
		onclick={redo}
		disabled={!editor}
		aria-label="Redo"
	>
		<Redo class="h-4 w-4" />
	</Button>
</div>
