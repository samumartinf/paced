/**
 * This file was @generated using pocketbase-typegen
 */

import type PocketBase from 'pocketbase';
import type { RecordService } from 'pocketbase';

export const Collections = {
	Authorigins: '_authOrigins',
	Externalauths: '_externalAuths',
	Mfas: '_mfas',
	Otps: '_otps',
	Superusers: '_superusers',
	HabitCategories: 'habit_categories',
	HabitCompletions: 'habit_completions',
	Habits: 'habits',
	McpTokens: 'mcp_tokens',
	Projects: 'projects',
	Tasks: 'tasks',
	Users: 'users'
} as const;
export type Collections = (typeof Collections)[keyof typeof Collections];

// Alias types for improved usability
export type IsoDateString = string;
export type IsoAutoDateString = string & { readonly autodate: unique symbol };
export type RecordIdString = string;
export type FileNameString = string & { readonly filename: unique symbol };
export type HTMLString = string;

type ExpandType<T> = unknown extends T
	? T extends unknown
		? { expand?: unknown }
		: { expand: T }
	: { expand: T };

// System fields
export type BaseSystemFields<T = unknown> = {
	id: RecordIdString;
	collectionId: string;
	collectionName: Collections;
} & ExpandType<T>;

export type AuthSystemFields<T = unknown> = {
	email: string;
	emailVisibility: boolean;
	username: string;
	verified: boolean;
} & BaseSystemFields<T>;

// Record types for each collection

export type AuthoriginsRecord = {
	collectionRef: string;
	created: IsoAutoDateString;
	fingerprint: string;
	id: string;
	recordRef: string;
	updated: IsoAutoDateString;
};

export type ExternalauthsRecord = {
	collectionRef: string;
	created: IsoAutoDateString;
	id: string;
	provider: string;
	providerId: string;
	recordRef: string;
	updated: IsoAutoDateString;
};

export type MfasRecord = {
	collectionRef: string;
	created: IsoAutoDateString;
	id: string;
	method: string;
	recordRef: string;
	updated: IsoAutoDateString;
};

export type OtpsRecord = {
	collectionRef: string;
	created: IsoAutoDateString;
	id: string;
	password: string;
	recordRef: string;
	sentTo?: string;
	updated: IsoAutoDateString;
};

export type SuperusersRecord = {
	created: IsoAutoDateString;
	email: string;
	emailVisibility?: boolean;
	id: string;
	password: string;
	tokenKey: string;
	updated: IsoAutoDateString;
	verified?: boolean;
};

export type HabitCategoriesRecord = {
	id: string;
};

export type HabitCompletionsRecord = {
	completedAt: IsoDateString;
	completionCount?: number;
	createdAt: IsoAutoDateString;
	habitId?: RecordIdString;
	id: string;
	localDate: IsoDateString;
	timezoneOffsetInMinutes?: number;
	updatedAt: IsoAutoDateString;
	userId?: RecordIdString;
};

export const HabitsColorOptions = {
	green: 'green',
	purple: 'purple',
	red: 'red',
	orange: 'orange',
	blue: 'blue',
	teal: 'teal',
	yellow: 'yellow',
	pink: 'pink',
	indigo: 'indigo',
	cyan: 'cyan',
	amber: 'amber',
	lime: 'lime',
	emerald: 'emerald',
	sky: 'sky',
	violet: 'violet',
	fuchsia: 'fuchsia',
	rose: 'rose',
	slate: 'slate',
	gray: 'gray',
	stone: 'stone',
	neutral: 'neutral'
} as const;
export type HabitsColorOptions = (typeof HabitsColorOptions)[keyof typeof HabitsColorOptions];
export type HabitsRecord = {
	archived?: boolean;
	color: HabitsColorOptions;
	createdAt: IsoAutoDateString;
	dailyCompletionGoal: number;
	description?: string;
	endDate?: IsoDateString;
	icon: string;
	id: string;
	isInverse?: boolean;
	lastCompletedAt?: IsoDateString;
	lastNotificationId?: number;
	name: string;
	orderIndex?: number;
	projectId?: RecordIdString;
	reminderEnabled?: boolean;
	reminderTime?: string;
	reminderTimezone?: string;
	/** PocketBase json field — `HabitSchedule`; null/absent = daily */
	schedule?: Record<string, unknown> | null;
	startDate?: IsoDateString;
	streak?: number;
	updatedAt: IsoAutoDateString;
	userId?: RecordIdString;
	weeklyCompletionGoal?: number;
};

export type McpTokensRecord = {
	created: IsoAutoDateString;
	id: string;
	last_used?: IsoDateString;
	name: string;
	readOnly?: boolean;
	revoked?: boolean;
	tokenHash?: string;
	tokenPrefix?: string;
	updated: IsoAutoDateString;
	user?: RecordIdString;
};

export type ProjectsRecord<TsharedWith = unknown> = {
	color?: string;
	createdAt: IsoAutoDateString;
	description?: string;
	effortCount?: number;
	endDate?: IsoDateString;
	id: string;
	name: string;
	sharedWith?: null | TsharedWith;
	startDate?: IsoDateString;
	status?: string;
	updatedAt: IsoAutoDateString;
	userId?: RecordIdString;
};

export const TasksStatusOptions = {
	todo: 'todo',
	'in-progress': 'in-progress',
	done: 'done',
	archived: 'archived'
} as const;
export type TasksStatusOptions = (typeof TasksStatusOptions)[keyof typeof TasksStatusOptions];

export const TasksPriorityOptions = {
	low: 'low',
	medium: 'medium',
	high: 'high',
	urgent: 'urgent'
} as const;
export type TasksPriorityOptions = (typeof TasksPriorityOptions)[keyof typeof TasksPriorityOptions];

export const TasksSizeOptions = {
	XS: 'XS',
	S: 'S',
	M: 'M',
	L: 'L',
	XL: 'XL'
} as const;
export type TasksSizeOptions = (typeof TasksSizeOptions)[keyof typeof TasksSizeOptions];

export const TasksReminderTypeOptions = {
	custom: 'custom',
	morning_of: 'morning_of',
	day_before: 'day_before',
	week_before: 'week_before'
} as const;
export type TasksReminderTypeOptions =
	(typeof TasksReminderTypeOptions)[keyof typeof TasksReminderTypeOptions];
export type TasksRecord = {
	completedAt?: IsoDateString | null;
	createdAt: IsoAutoDateString;
	description?: string;
	dueDate?: IsoDateString;
	effortCount?: number;
	id: string;
	labels?: string;
	lastNotificationId?: number;
	priority: TasksPriorityOptions;
	projectId?: RecordIdString;
	reminderDateTime?: IsoDateString;
	reminderEnabled?: boolean;
	reminderType?: TasksReminderTypeOptions;
	size?: TasksSizeOptions;
	status: TasksStatusOptions;
	title: string;
	updatedAt: IsoAutoDateString;
	userId?: RecordIdString;
};

export type UsersRecord = {
	avatar?: FileNameString;
	created: IsoAutoDateString;
	email: string;
	emailVisibility?: boolean;
	id: string;
	name?: string;
	onboardingComplete?: boolean;
	password: string;
	tokenKey: string;
	updated: IsoAutoDateString;
	username: string;
	verified?: boolean;
};

// Response types include system fields and match responses from the PocketBase API
export type AuthoriginsResponse<Texpand = unknown> = Required<AuthoriginsRecord> &
	BaseSystemFields<Texpand>;
export type ExternalauthsResponse<Texpand = unknown> = Required<ExternalauthsRecord> &
	BaseSystemFields<Texpand>;
export type MfasResponse<Texpand = unknown> = Required<MfasRecord> & BaseSystemFields<Texpand>;
export type OtpsResponse<Texpand = unknown> = Required<OtpsRecord> & BaseSystemFields<Texpand>;
export type SuperusersResponse<Texpand = unknown> = Required<SuperusersRecord> &
	AuthSystemFields<Texpand>;
export type HabitCategoriesResponse<Texpand = unknown> = Required<HabitCategoriesRecord> &
	BaseSystemFields<Texpand>;
export type HabitCompletionsResponse<Texpand = unknown> = Required<HabitCompletionsRecord> &
	BaseSystemFields<Texpand>;
export type HabitsResponse<Texpand = unknown> = Required<HabitsRecord> & BaseSystemFields<Texpand>;
export type McpTokensResponse<Texpand = unknown> = Required<McpTokensRecord> &
	BaseSystemFields<Texpand>;
export type ProjectsResponse<TsharedWith = unknown, Texpand = unknown> = Required<
	ProjectsRecord<TsharedWith>
> &
	BaseSystemFields<Texpand>;
export type TasksResponse<Texpand = unknown> = Required<TasksRecord> & BaseSystemFields<Texpand>;
export type UsersResponse<Texpand = unknown> = Required<UsersRecord> & AuthSystemFields<Texpand>;

// Types containing all Records and Responses, useful for creating typing helper functions

export type CollectionRecords = {
	_authOrigins: AuthoriginsRecord;
	_externalAuths: ExternalauthsRecord;
	_mfas: MfasRecord;
	_otps: OtpsRecord;
	_superusers: SuperusersRecord;
	habit_categories: HabitCategoriesRecord;
	habit_completions: HabitCompletionsRecord;
	habits: HabitsRecord;
	mcp_tokens: McpTokensRecord;
	projects: ProjectsRecord;
	tasks: TasksRecord;
	users: UsersRecord;
};

export type CollectionResponses = {
	_authOrigins: AuthoriginsResponse;
	_externalAuths: ExternalauthsResponse;
	_mfas: MfasResponse;
	_otps: OtpsResponse;
	_superusers: SuperusersResponse;
	habit_categories: HabitCategoriesResponse;
	habit_completions: HabitCompletionsResponse;
	habits: HabitsResponse;
	mcp_tokens: McpTokensResponse;
	projects: ProjectsResponse;
	tasks: TasksResponse;
	users: UsersResponse;
};

// Utility types for create/update operations

type ProcessCreateAndUpdateFields<T> = Omit<
	{
		// Omit AutoDate fields
		[
			K in keyof T as Extract<T[K], IsoAutoDateString> extends never ? K : never
		]: T[K] extends infer U // Convert FileNameString to File
			? U extends FileNameString | FileNameString[]
				? U extends any[]
					? File[]
					: File
				: U
			: never;
	},
	'id'
>;

// Create type for Auth collections
export type CreateAuth<T> = {
	id?: RecordIdString;
	email: string;
	emailVisibility?: boolean;
	password: string;
	passwordConfirm: string;
	verified?: boolean;
} & ProcessCreateAndUpdateFields<T>;

// Create type for Base collections
export type CreateBase<T> = {
	id?: RecordIdString;
} & ProcessCreateAndUpdateFields<T>;

// Update type for Auth collections
export type UpdateAuth<T> = Partial<
	Omit<ProcessCreateAndUpdateFields<T>, keyof AuthSystemFields>
> & {
	email?: string;
	emailVisibility?: boolean;
	oldPassword?: string;
	password?: string;
	passwordConfirm?: string;
	verified?: boolean;
};

// Update type for Base collections
export type UpdateBase<T> = Partial<Omit<ProcessCreateAndUpdateFields<T>, keyof BaseSystemFields>>;

// Get the correct create type for any collection
export type Create<T extends keyof CollectionResponses> =
	CollectionResponses[T] extends AuthSystemFields
		? CreateAuth<CollectionRecords[T]>
		: CreateBase<CollectionRecords[T]>;

// Get the correct update type for any collection
export type Update<T extends keyof CollectionResponses> =
	CollectionResponses[T] extends AuthSystemFields
		? UpdateAuth<CollectionRecords[T]>
		: UpdateBase<CollectionRecords[T]>;

// Type for usage with type asserted PocketBase instance
// https://github.com/pocketbase/js-sdk#specify-typescript-definitions

export type TypedPocketBase = {
	collection<T extends keyof CollectionResponses>(
		idOrName: T
	): RecordService<CollectionResponses[T]>;
} & PocketBase;
