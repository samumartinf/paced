import type { RequestHandler } from './$types';

// Prerendered at build time so the sitemap is a static file on Vercel.
export const prerender = true;

const SITE = 'https://www.paced.app';

const pages: { path: string; changefreq: string; priority: number }[] = [
	{ path: '/', changefreq: 'weekly', priority: 1.0 },
	{ path: '/support', changefreq: 'monthly', priority: 0.5 },
	{ path: '/privacy', changefreq: 'yearly', priority: 0.3 }
];

export const GET: RequestHandler = () => {
	const lastmod = new Date().toISOString().slice(0, 10);
	const urls = pages
		.map(
			(p) => `\t<url>
\t\t<loc>${SITE}${p.path}</loc>
\t\t<lastmod>${lastmod}</lastmod>
\t\t<changefreq>${p.changefreq}</changefreq>
\t\t<priority>${p.priority.toFixed(1)}</priority>
\t</url>`
		)
		.join('\n');

	const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

	return new Response(body, {
		headers: { 'Content-Type': 'application/xml; charset=utf-8' }
	});
};
