<script lang="ts">
	interface Props {
		size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
		class?: string;
		variant?: 'default' | 'simplified';
	}

	let { size = 'md', class: className = '', variant = 'default' }: Props = $props();

	// Size mappings
	const sizeClasses = {
		sm: 'w-6 h-6',
		md: 'w-8 h-8',
		lg: 'w-12 h-12',
		xl: 'w-16 h-16',
		'2xl': 'w-20 h-20'
	};

	// Background size mappings
	const bgSizeClasses = {
		sm: 'w-8 h-8',
		md: 'w-12 h-12',
		lg: 'w-16 h-16',
		xl: 'w-20 h-20',
		'2xl': 'w-24 h-24'
	};
</script>

{#snippet gridGlyph()}
	<circle cx="17.5" cy="17.5" r="5.4" />
	<circle cx="32" cy="17.5" r="5.4" />
	<circle cx="46.5" cy="17.5" r="5.4" />
	<circle cx="17.5" cy="32" r="5.4" />
	<circle cx="32" cy="32" r="5.4" />
	<circle cx="17.5" cy="46.5" r="5.4" />
	<g opacity="0.32">
		<circle cx="46.5" cy="32" r="5.4" />
		<circle cx="32" cy="46.5" r="5.4" />
		<circle cx="46.5" cy="46.5" r="5.4" />
	</g>
{/snippet}

{#if variant === 'simplified'}
	<!-- Simplified version - just the habit grid, no tile. For navbars and sidebars. -->
	<svg
		class="{sizeClasses[size]} {className}"
		viewBox="0 0 64 64"
		fill="currentColor"
		aria-hidden="true"
	>
		{@render gridGlyph()}
	</svg>
{:else}
	<!-- Default version - the grid in a flat indigo tile. For hero sections and prominent branding areas. -->
	<div
		class="inline-flex items-center justify-center {bgSizeClasses[
			size
		]} rounded-2xl bg-indigo-700 {className}"
	>
		<svg
			class="{sizeClasses[size]} text-white"
			viewBox="0 0 64 64"
			fill="currentColor"
			aria-hidden="true"
		>
			{@render gridGlyph()}
		</svg>
	</div>
{/if}
