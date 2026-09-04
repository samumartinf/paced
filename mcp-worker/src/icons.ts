/**
 * Curated Lucide icon names available for Paced habits.
 * These map directly to @lucide/svelte icon components.
 * Keep in sync with the frontend HabitIcon component.
 */
export const HABIT_ICONS = [
	'Activity', 'AlarmClock', 'Apple', 'Archive', 'Award', 'Baby', 'Bed',
	'Bike', 'Book', 'BookOpen', 'Brain', 'Briefcase', 'Brush', 'Bug', 'Bus',
	'Calendar', 'Camera', 'Check', 'Clipboard', 'Code', 'Coffee', 'CookingPot',
	'Cross', 'Crown', 'Dumbbell', 'Eye', 'Film', 'Flame', 'Gamepad2', 'Gift',
	'Github', 'Globe', 'GraduationCap', 'Heart', 'Home', 'Laptop', 'Leaf',
	'Lightbulb', 'Mail', 'Medal', 'MessageCircle', 'Moon', 'Mountain', 'Music',
	'Palette', 'PawPrint', 'Pen', 'Phone', 'Pill', 'Plane', 'Play', 'Plus',
	'Puzzle', 'Rabbit', 'Rocket', 'School', 'Settings', 'ShoppingCart',
	'Smile', 'Star', 'Sun', 'Sword', 'Target', 'Timer', 'Trash2', 'TreePalm',
	'TrendingUp', 'Users', 'Utensils', 'Video', 'Wallet', 'Wrench', 'Zap'
] as const;

export type HabitIcon = (typeof HABIT_ICONS)[number];

export function isValidHabitIcon(icon: string): icon is HabitIcon {
	return HABIT_ICONS.includes(icon as HabitIcon);
}
