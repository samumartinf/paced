/// <reference path="../pb_data/types.d.ts" />
//
// 1757160003_add_indexes.js
//
// The exported live schema has no indexes at all: every per-user query
// (filter: userId = "...") and every per-habit completions lookup is a
// full table scan. Adds the covering indexes for the app's dominant
// query paths. CREATE INDEX on small tables is instant and safe on
// production.

migrate((app) => {
	const plans = [
		["habits", "CREATE INDEX IF NOT EXISTS idx_habits_userId ON habits (userId)"],
		["tasks", "CREATE INDEX IF NOT EXISTS idx_tasks_userId ON tasks (userId)"],
		["projects", "CREATE INDEX IF NOT EXISTS idx_projects_userId ON projects (userId)"],
		[
			"habit_completions",
			"CREATE INDEX IF NOT EXISTS idx_completions_userId ON habit_completions (userId)"
		],
		[
			"habit_completions",
			"CREATE INDEX IF NOT EXISTS idx_completions_habitId ON habit_completions (habitId)"
		],
		[
			"habit_completions",
			"CREATE INDEX IF NOT EXISTS idx_completions_habit_local ON habit_completions (habitId, localDate)"
		]
	]

	for (const [tableName, query] of plans) {
		try {
			const collection = app.findCollectionByNameOrId(tableName)
			const existing = collection.indexes

			if (existing.includes(query) || existing.some((q) => q === query)) {
				continue
			}

			collection.indexes = existing.concat([query])
			app.save(collection)
			console.log("add_indexes: applied ->", tableName)
		} catch (err) {
			console.error("add_indexes: failed for", tableName, err)
		}
	}
}, (app) => {
	// Indexes are cheap and safe to keep; reverting is unnecessary.
})
