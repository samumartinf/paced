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

{#if variant === 'simplified'}
	<!-- Simplified version - just the round checkmark with gradient applied directly -->
	<!-- Perfect for navbars and sidebars where you want a subtle, clean look -->
	<svg class="{sizeClasses[size]} {className}" viewBox="0 0 32 32" fill="url(#gradient)">
		<defs>
			<linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
				<stop offset="0%" style="stop-color:#7c3aed;stop-opacity:1" />
				<stop offset="50%" style="stop-color:#8b5cf6;stop-opacity:1" />
				<stop offset="100%" style="stop-color:#3b82f6;stop-opacity:1" />
			</linearGradient>
		</defs>
		<path
			d="M16 6C10.48 6 6 10.48 6 16s4.48 10 10 10 10-4.48 10-10S21.52 6 16 6zm-2 15l-5-5 1.41-1.41L14 18.17l7.59-7.59L23 12l-9 9z"
		/>
	</svg>
{:else}
	<!-- Default version - full logo with gradient background -->
	<!-- Best for hero sections and prominent branding areas -->
	<div
		class="inline-flex items-center justify-center {bgSizeClasses[
			size
		]} rounded-2xl bg-gradient-to-br from-purple-500 to-blue-500 {className}"
	>
		<svg class="{sizeClasses[size]} text-white" viewBox="0 0 32 32" fill="currentColor">
			<path
				d="M16 6C10.48 6 6 10.48 6 16s4.48 10 10 10 10-4.48 10-10S21.52 6 16 6zm-2 15l-5-5 1.41-1.41L14 18.17l7.59-7.59L23 12l-9 9z"
			/>
		</svg>
	</div>
{/if}
