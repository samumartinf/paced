// SEO utility functions and constants for Paced app

export interface SEOConfig {
	title: string;
	description: string;
	keywords: string;
	ogTitle?: string;
	ogDescription?: string;
	ogImage?: string;
	twitterTitle?: string;
	twitterDescription?: string;
	canonical?: string;
}

export const DEFAULT_SEO: SEOConfig = {
	title: 'Paced - Your Personal Habit Companion',
	description:
		'Transform your life with Paced - the complete productivity app that combines habit tracking, kanban boards, and task management.',
	keywords:
		'habit tracking, productivity app, task management, kanban boards, goal setting, personal development, habit formation, productivity tools, todo list, habit building',
	ogTitle: 'Paced - Your Personal Habit Companion',
	ogDescription:
		'Transform your life with Paced - the complete productivity app that combines habit tracking, kanban boards, and task management.',
	ogImage: '/icons/cadence-logo-color-bg-512x512.png',
	twitterTitle: 'Paced - Your Personal Habit Companion',
	twitterDescription:
		'Transform your life with Paced - the complete productivity app that combines habit tracking, kanban boards, and task management.'
};

export const PAGE_SEO: Record<string, SEOConfig> = {
	home: {
		title: 'Paced - Your Personal Habit Companion | Habit Tracking & Task Management',
		description:
			'Transform your life with Paced - the complete productivity app that combines habit tracking, kanban boards, and task management. Build lasting habits, organize your work, and achieve your goals with our beautiful, intuitive interface.',
		keywords:
			'habit tracking, productivity app, task management, kanban boards, goal setting, personal development, habit formation, productivity tools, todo list, habit building, personal organization',
		ogTitle: 'Paced - Your Personal Habit Companion | Habit Tracking & Task Management',
		ogDescription:
			'Transform your life with Paced - the complete productivity app that combines habit tracking, kanban boards, and task management. Build lasting habits, organize your work, and achieve your goals.',
		twitterTitle: 'Paced - Your Personal Habit Companion',
		twitterDescription:
			'Transform your life with Paced - the complete productivity app that combines habit tracking, kanban boards, and task management.'
	},
	todos: {
		title: 'Task Management & Kanban Boards | Paced',
		description:
			'Organize your work with intuitive kanban boards and task management. Create projects, set priorities, and track progress with our beautiful task management interface.',
		keywords:
			'task management, kanban boards, project management, todo list, productivity tools, work organization, task tracking, project planning',
		ogTitle: 'Task Management & Kanban Boards | Paced',
		ogDescription:
			'Organize your work with intuitive kanban boards and task management. Create projects, set priorities, and track progress.',
		twitterTitle: 'Task Management & Kanban Boards | Paced',
		twitterDescription: 'Organize your work with intuitive kanban boards and task management.'
	},
	dashboard: {
		title: 'Habit Tracking Dashboard | Paced',
		description:
			'Track your habits and build lasting routines with our intuitive habit tracking dashboard. Monitor progress, set goals, and build better habits with visual progress indicators.',
		keywords:
			'habit tracking, habit formation, personal development, goal setting, progress tracking, habit building, routine building, self improvement',
		ogTitle: 'Habit Tracking Dashboard | Paced',
		ogDescription:
			'Track your habits and build lasting routines with our intuitive habit tracking dashboard. Monitor progress, set goals, and build better habits.',
		twitterTitle: 'Habit Tracking Dashboard | Paced',
		twitterDescription:
			'Track your habits and build lasting routines with our intuitive habit tracking dashboard.'
	},
	stats: {
		title: 'Progress Analytics & Statistics | Paced',
		description:
			'View your productivity patterns and habit progress with detailed analytics and statistics. Track your growth, identify patterns, and optimize your routines with beautiful data visualizations.',
		keywords:
			'productivity analytics, habit statistics, progress tracking, data visualization, personal analytics, habit insights, performance metrics',
		ogTitle: 'Progress Analytics & Statistics | Paced',
		ogDescription:
			'View your productivity patterns and habit progress with detailed analytics and statistics. Track your growth and optimize your routines.',
		twitterTitle: 'Progress Analytics & Statistics | Paced',
		twitterDescription:
			'View your productivity patterns and habit progress with detailed analytics and statistics.'
	}
};

export function generateStructuredData(type: 'WebApplication' | 'Organization' = 'WebApplication') {
	const baseData = {
		'@context': 'https://schema.org',
		'@type': type,
		name: 'Paced',
		description:
			'Your Personal Habit Companion - A complete productivity app that combines habit tracking, kanban boards, and task management.',
		url: 'https://paced.app',
		applicationCategory: 'ProductivityApplication',
		operatingSystem: 'Web Browser',
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'USD'
		},
		featureList: [
			'Habit Tracking',
			'Task Management',
			'Kanban Boards',
			'Progress Insights',
			'Offline Support',
			'Dark Mode'
		],
		screenshot: '/icons/cadence-logo-color-bg-512x512.png',
		author: {
			'@type': 'Organization',
			name: 'Paced'
		}
	};

	return JSON.stringify(baseData);
}

export function getSEOConfig(page: string): SEOConfig {
	return PAGE_SEO[page] || DEFAULT_SEO;
}
