/// <reference path="../pb_data/types.d.ts" />
//
// 1757160004_completions_cascade_delete.js
//
// Makes the habit -> completions ownership explicit: deleting a habit
// cascade-deletes its habit_completions (previously the relation left
// orphan rows with habitId="").
//
// Offline-first bonus: cascade deletes trigger the deletions.pb.js hook
// per completion, so offline clients receive tombstones for the
// habit AND its completions and clean both from Dexie.
//
// Safe on production: semantics change only (orphans get cleaned),
// matches what the app UI already implies.

migrate((app) => {
	const collection = app.findCollectionByNameOrId("habit_completions")
	const field = collection.fields.getByName("habitId")

	if (field.onDelete === "cascade") {
		console.log("completions_cascade_delete: already cascade, skipping")
		return
	}

	field.onDelete = "cascade"
	app.save(collection)
	console.log("completions_cascade_delete: habit_completions.habitId onDelete=cascade")
}, (app) => {
	const collection = app.findCollectionByNameOrId("habit_completions")
	const field = collection.fields.getByName("habitId")
	field.onDelete = ""
	app.save(collection)
})
