/// <reference path="../pb_data/types.d.ts" />
//
// 1757160010_habits_schedule.js
//
// Adds `habits.schedule` — one nullable JSON field holding the habit's
// recurrence (docs/design/habit-schedules.md §2):
//
//   { freq: 'daily' }
//   { freq: 'weekly', days: [1, 3] }        // ISO weekday 1=Mon .. 7=Sun
//   { freq: 'weeklyQuota', count: 3 }        // units per ISO week
//   { freq: 'monthly', day: 15, months: [...] }  // day 1..31 or -1 (last day)
//
// Absent / null = daily: nothing to backfill, no new table, the existing sync
// (whole-record LWW) carries it as-is.

migrate((app) => {
	const collection = app.findCollectionByNameOrId("habits")

	let existing = null
	try {
		existing = collection.fields.getByName("schedule")
	} catch (e) {
		existing = null
	}

	if (!existing) {
		const field = new JSONField({ name: "schedule", maxSize: 0 })
		collection.fields.add(field)
		app.save(collection)
		console.log("habits_schedule: schedule field added")
	} else {
		console.log("habits_schedule: field already present")
	}
}, (app) => {
	const collection = app.findCollectionByNameOrId("habits")
	try {
		collection.fields.removeByName("schedule")
		app.save(collection)
	} catch (e) {
		// already gone
	}
})
