#!/usr/bin/env node
/* eslint-disable no-console -- CLI tool writes progress to stdout */

/**
 * SEO Check Script for Paced
 *
 * This script helps validate SEO implementation by checking:
 * - Meta tags presence
 * - Structured data
 * - Sitemap validity
 * - Robots.txt configuration
 */

import fs from 'fs';
import path from 'path';

const BASE_URL = 'https://paced.app';

// Pages to check
const PAGES = [
	{ path: '/', title: 'Homepage' },
	{ path: '/app/todos', title: 'Tasks Page' },
	{ path: '/app/dashboard', title: 'Dashboard' },
	{ path: '/app/stats', title: 'Stats Page' }
];

// Required meta tags
const REQUIRED_META_TAGS = [
	'title',
	'description',
	'keywords',
	'og:title',
	'og:description',
	'og:type',
	'twitter:card',
	'twitter:title',
	'twitter:description'
];

function checkFileExists(filePath) {
	try {
		return fs.existsSync(filePath);
	} catch (error) {
		return false;
	}
}

function validateSitemap() {
	const sitemapPath = './static/sitemap.xml';

	if (!checkFileExists(sitemapPath)) {
		console.error('❌ sitemap.xml not found');
		return false;
	}

	const sitemapContent = fs.readFileSync(sitemapPath, 'utf8');

	// Basic validation
	const hasXMLDeclaration = sitemapContent.includes('<?xml version="1.0"');
	const hasUrlset = sitemapContent.includes('<urlset');
	const hasUrls = sitemapContent.includes('<url>');

	if (!hasXMLDeclaration || !hasUrlset || !hasUrls) {
		console.error('❌ sitemap.xml appears to be malformed');
		return false;
	}

	console.log('✅ sitemap.xml is valid');
	return true;
}

function validateRobotsTxt() {
	const robotsPath = './static/robots.txt';

	if (!checkFileExists(robotsPath)) {
		console.error('❌ robots.txt not found');
		return false;
	}

	const robotsContent = fs.readFileSync(robotsPath, 'utf8');

	// Check for essential directives
	const hasUserAgent = robotsContent.includes('User-agent:');
	const hasAllow = robotsContent.includes('Allow:');
	const hasSitemap = robotsContent.includes('Sitemap:');

	if (!hasUserAgent || !hasAllow || !hasSitemap) {
		console.error('❌ robots.txt missing essential directives');
		return false;
	}

	console.log('✅ robots.txt is valid');
	return true;
}

function checkSEOConfig() {
	const seoConfigPath = './src/lib/utils/seo.ts';

	if (!checkFileExists(seoConfigPath)) {
		console.error('❌ SEO configuration file not found');
		return false;
	}

	const seoContent = fs.readFileSync(seoConfigPath, 'utf8');

	// Check for required exports
	const hasPAGE_SEO = seoContent.includes('PAGE_SEO');
	const hasDEFAULT_SEO = seoContent.includes('DEFAULT_SEO');
	const hasGenerateStructuredData = seoContent.includes('generateStructuredData');

	if (!hasPAGE_SEO || !hasDEFAULT_SEO || !hasGenerateStructuredData) {
		console.error('❌ SEO configuration missing required exports');
		return false;
	}

	console.log('✅ SEO configuration is valid');
	return true;
}

function checkPageSEO() {
	console.log('\n📄 Checking page SEO implementation...');

	PAGES.forEach((page) => {
		const pagePath = `./src/routes${page.path === '/' ? '' : page.path}/+page.svelte`;

		if (!checkFileExists(pagePath)) {
			console.log(`⚠️  ${page.title}: File not found (${pagePath})`);
			return;
		}

		const pageContent = fs.readFileSync(pagePath, 'utf8');

		// Check for svelte:head
		if (!pageContent.includes('<svelte:head>')) {
			console.log(`❌ ${page.title}: Missing <svelte:head> section`);
			return;
		}

		// Check for title tag
		if (!pageContent.includes('<title>')) {
			console.log(`❌ ${page.title}: Missing title tag`);
			return;
		}

		// Check for meta description
		if (!pageContent.includes('meta name="description"')) {
			console.log(`❌ ${page.title}: Missing meta description`);
			return;
		}

		console.log(`✅ ${page.title}: SEO tags present`);
	});
}

function generateSEOReport() {
	console.log('🔍 SEO Implementation Check for Paced\n');

	const results = {
		sitemap: validateSitemap(),
		robots: validateRobotsTxt(),
		config: checkSEOConfig()
	};

	checkPageSEO();

	console.log('\n📊 Summary:');
	console.log(`- Sitemap: ${results.sitemap ? '✅' : '❌'}`);
	console.log(`- Robots.txt: ${results.robots ? '✅' : '❌'}`);
	console.log(`- SEO Config: ${results.config ? '✅' : '❌'}`);

	const allValid = Object.values(results).every((result) => result);

	if (allValid) {
		console.log('\n🎉 All SEO checks passed!');
		console.log('\nNext steps:');
		console.log('1. Submit sitemap to Google Search Console');
		console.log('2. Set up Google Analytics');
		console.log('3. Monitor search performance');
		console.log('4. Consider implementing additional structured data');
	} else {
		console.log('\n⚠️  Some SEO issues found. Please review and fix.');
	}
}

// Run the check
generateSEOReport();
