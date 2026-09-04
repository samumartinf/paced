<script lang="ts">
	interface Props {
		title: string;
		description: string;
		canonical: string;
		keywords?: string;
		ogType?: string;
		ogImage?: string;
		noIndex?: boolean;
	}

	let { 
		title, 
		description, 
		canonical, 
		keywords = "", 
		ogType = "website", 
		ogImage = "/icons/new-icon/cadence-logo-default.png",
		noIndex = false
	}: Props = $props();

	const fullTitle = title.includes('Paced') ? title : `${title} - Paced`;
	const fullCanonical = canonical.startsWith('http') ? canonical : `https://www.paced.app${canonical}`;
	const fullOgImage = ogImage.startsWith('http') ? ogImage : `https://www.paced.app${ogImage}`;
	const robotsContent = noIndex ? "noindex, nofollow" : "index, follow";
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={description} />
	{#if keywords}
		<meta name="keywords" content={keywords} />
	{/if}
	<meta name="robots" content={robotsContent} />
	<link rel="canonical" href={fullCanonical} />
	
	<!-- Open Graph -->
	<meta property="og:type" content={ogType} />
	<meta property="og:url" content={fullCanonical} />
	<meta property="og:title" content={fullTitle} />
	<meta property="og:description" content={description} />
	<meta property="og:image" content={fullOgImage} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:site_name" content="Paced" />
	
	<!-- Twitter -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:url" content={fullCanonical} />
	<meta name="twitter:title" content={fullTitle} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={fullOgImage} />
</svelte:head>