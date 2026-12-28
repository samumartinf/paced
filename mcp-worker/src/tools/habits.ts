import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { DEFAULT_PER_PAGE, escapeFilterValue, pagingMeta, type PbClient } from '../pb.js';
import { HABIT_ICONS } from '../icons.js';

const iconEnum = z.enum(HABIT_ICONS as unknown as [string, ...string[]]);

export function registerHabitTools(server: McpServer, pb: PbClient, userId: string): void {
	server.tool(
		'list_habits',
		"List the user's habits. Excludes archived habits by default.",
		{
			archived: z.boolean().optional().describe('Pass true to include archived habits'),
			limit: z
				.number()
				.int()
				.min(1)
				.max(200)
				.optional()
				.describe('Items per page (1-200, default 200).'),
			page: z
				.number()
				.int()
				.min(1)
				.optional()
				.describe('1-based page number (default 1). Check paging.hasMore in the response.')
		},
		async ({ archived, limit, page }) => {
			const escapedUserId = escapeFilterValue(userId);
			const filter = archived
				? `userId = "${escapedUserId}"`
				: `userId = "${escapedUserId}" && archived = false`;
			const result = await pb.list(
				'habits',
				filter,
				'orderIndex',
				limit ?? DEFAULT_PER_PAGE,
				page ?? 1
			);
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{
								paging: pagingMeta(result),
								habits: result.items.map((h) => ({
									id: h.id,
									name: h.name,
									description: h.description,
									icon: h.icon,
									color: h.color,
									streak: h.streak,
									dailyCompletionGoal: h.dailyCompletionGoal,
									weeklyCompletionGoal: h.weeklyCompletionGoal,
									isInverse: h.isInverse,
									lastCompletedAt: h.lastCompletedAt,
									archived: h.archived
								}))
							},
							null,
							2
						)
					}
				]
			};
		}
	);

	server.tool(
		'create_habit',
		'Create a new habit.',
		{
			name: z.string().min(1).describe('Habit name'),
			icon: iconEnum.describe(
				`Lucide icon name from the curated set. Examples: "Dumbbell", "Book", "Brain", "Heart", "Zap". Available: ${HABIT_ICONS.join(', ')}`
			),
			color: z.string().describe('Tailwind color class (e.g. "emerald", "blue", "purple")'),
			daily_completion_goal: z
				.number()
				.int()
				.min(1)
				.optional()
				.describe('How many times per day to complete this habit. Defaults to 1.'),
			description: z.string().optional().describe('Optional description'),
			is_inverse: z
				.boolean()
				.optional()
				.describe('For habits you want to avoid (e.g. "no smoking") — inverts the streak logic'),
			weekly_completion_goal: z.number().int().min(1).optional().describe('Optional weekly target')
		},
		async ({
			name,
			icon,
			color,
			daily_completion_goal = 1,
			description,
			is_inverse,
			weekly_completion_goal
		}) => {
			const record = await pb.create('habits', {
				name,
				icon,
				color,
				dailyCompletionGoal: daily_completion_goal,
				userId,
				...(description && { description }),
				...(is_inverse !== undefined && { isInverse: is_inverse }),
				...(weekly_completion_goal && { weeklyCompletionGoal: weekly_completion_goal })
			});
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{
								success: true,
								habit: { id: record.id, name: record.name, icon: record.icon, color: record.color }
							},
							null,
							2
						)
					}
				]
			};
		}
	);

	server.tool(
		'get_today_progress',
		"Get today's habit completion progress — each habit with its goal and how many times completed today.",
		{
			timezone_offset_minutes: z
				.number()
				.optional()
				.describe('Timezone offset in minutes from UTC (e.g. -120 for UTC-2). Defaults to 0.')
		},
		async ({ timezone_offset_minutes = 0 }) => {
			const now = new Date(Date.now() + timezone_offset_minutes * 60 * 1000);
			const localDate = now.toISOString().split('T')[0];

			const escapedUserId = escapeFilterValue(userId);
			const escapedLocalDate = escapeFilterValue(localDate);
			const [habitsResult, completionsResult] = await Promise.all([
				pb.list('habits', `userId = "${escapedUserId}" && archived = false`, 'orderIndex'),
				pb.list(
					'habit_completions',
					`userId = "${escapedUserId}" && localDate ~ "${escapedLocalDate}"`
				)
			]);

			const completionsByHabit = new Map<string, number>();
			for (const c of completionsResult.items) {
				const existing = completionsByHabit.get(c.habitId as string) ?? 0;
				completionsByHabit.set(
					c.habitId as string,
					existing + ((c.completionCount as number) ?? 1)
				);
			}

			const habits = habitsResult.items.map((h) => {
				const completed = completionsByHabit.get(h.id as string) ?? 0;
				return {
					id: h.id,
					name: h.name,
					icon: h.icon,
					color: h.color,
					goal: h.dailyCompletionGoal,
					completed,
					done: completed >= (h.dailyCompletionGoal as number),
					streak: h.streak,
					isInverse: h.isInverse
				};
			});

			const doneCount = habits.filter((h) => h.done).length;

			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{
								date: localDate,
								summary: `${doneCount}/${habits.length} habits completed`,
								habits
							},
							null,
							2
						)
					}
				]
			};
		}
	);

	server.tool(
		'complete_habit',
		'Mark a habit as completed. Increments an existing completion if already logged today, otherwise creates a new one.',
		{
			habit_id: z.string().describe('The habit ID (from list_habits)'),
			count: z
				.number()
				.int()
				.min(1)
				.optional()
				.describe('Number of completions to add. Defaults to 1.'),
			timezone_offset_minutes: z
				.number()
				.optional()
				.describe('Timezone offset in minutes from UTC. Defaults to 0.')
		},
		async ({ habit_id, count = 1, timezone_offset_minutes = 0 }) => {
			const now = new Date(Date.now() + timezone_offset_minutes * 60 * 1000);
			const localDate = now.toISOString().split('T')[0];

			const existing = await pb.list(
				'habit_completions',
				`habitId = "${escapeFilterValue(habit_id)}" && userId = "${escapeFilterValue(userId)}" && localDate ~ "${escapeFilterValue(localDate)}"`
			);

			let record: Record<string, unknown>;
			if (existing.items.length > 0) {
				const prev = existing.items[0];
				record = await pb.update('habit_completions', prev.id as string, {
					completionCount: ((prev.completionCount as number) ?? 1) + count,
					completedAt: now.toISOString()
				});
			} else {
				record = await pb.create('habit_completions', {
					habitId: habit_id,
					userId,
					completedAt: now.toISOString(),
					localDate,
					completionCount: count,
					timezoneOffsetInMinutes: timezone_offset_minutes
				});
			}

			return {
				content: [{ type: 'text', text: JSON.stringify({ success: true, record }, null, 2) }]
			};
		}
	);

	server.tool(
		'update_habit',
		"Update a habit's name, icon, color, goals, description, or archive status.",
		{
			habit_id: z.string().describe('The habit ID (from list_habits)'),
			name: z.string().optional().describe('New name'),
			icon: iconEnum
				.optional()
				.describe(
					`Lucide icon name from the curated set. Examples: "Dumbbell", "Book", "Brain". Available: ${HABIT_ICONS.join(', ')}`
				),
			color: z.string().optional().describe('New Tailwind color class'),
			daily_completion_goal: z
				.number()
				.int()
				.min(1)
				.optional()
				.describe('Times per day to complete'),
			weekly_completion_goal: z
				.number()
				.int()
				.min(0)
				.optional()
				.describe('Times per week to complete'),
			description: z.string().optional().describe('New description'),
			is_inverse: z.boolean().optional().describe('Invert streak logic (for habits to avoid)'),
			archived: z.boolean().optional().describe('Archive or unarchive the habit')
		},
		async ({
			habit_id,
			name,
			icon,
			color,
			daily_completion_goal,
			weekly_completion_goal,
			description,
			is_inverse,
			archived
		}) => {
			const data: Record<string, unknown> = {};
			if (name !== undefined) data.name = name;
			if (icon !== undefined) data.icon = icon;
			if (color !== undefined) data.color = color;
			if (daily_completion_goal !== undefined) data.dailyCompletionGoal = daily_completion_goal;
			if (weekly_completion_goal !== undefined) data.weeklyCompletionGoal = weekly_completion_goal;
			if (description !== undefined) data.description = description;
			if (is_inverse !== undefined) data.isInverse = is_inverse;
			if (archived !== undefined) data.archived = archived;

			const record = await pb.update('habits', habit_id, data);
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{ success: true, habit: { id: record.id, name: record.name } },
							null,
							2
						)
					}
				]
			};
		}
	);
}
