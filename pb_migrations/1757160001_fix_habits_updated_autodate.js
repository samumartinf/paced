/// <reference path="../pb_data/types.d.ts" />
//
// 1757160001_fix_habits_updated_autodate.js
//
// habits.updatedAt was exported with onUpdate=false: PocketBase only set
// it on create, so habit edits never bumped the field and the offline
// sync engine's delta pull (`filter: updatedAt > token`) missed every
// habit update made server-side. tasks/projects/habit_completions are
// already correct (onUpdate=true).
//
// Safe on production: flips one field flag, touches no data.

migrate((app) => {
	const collection = app.findCollectionByNameOrId("habits")
	const field = collection.fields.getByName("updatedAt")

	if (field.onUpdate) {
		console.log("fix_habits_updated_autodate: already set, skipping")
		return
	}

	field.onUpdate = true
	app.save(collection)
	console.log("fix_habits_updated_autodate: habits.updatedAutodate onUpdate=true")
}, (app) => {
	const collection = app.findCollectionByNameOrId("habits")
	const field = collection.fields.getByName("updatedAt")
	field.onUpdate = false
	app.save(collection)
})
