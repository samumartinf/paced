/// <reference path="../pb_data/types.d.ts" />
//
// 1757160007_habits_updatedat_oncreate_backfill.js
//
// Production's `habits.updatedAt` autodate field was exported with
// onCreate=false, onUpdate=true (the dev export had onCreate=true,
// onUpdate=false). 1757160001 only fixes onUpdate, so on prod it
// early-returns ("already set") and leaves onCreate=false:
//   - every habit created after the cutover gets updatedAt = "" and is
//     therefore invisible to the delta pull (`updatedAt > token`) on
//     every other device
//   - 65 of 181 habits already in prod have updatedAt = ""
//
// Force both flags (onCreate && onUpdate) and backfill the empty
// updatedAt values from createdAt. Idempotent: no-op on dev.

migrate((app) => {
	const collection = app.findCollectionByNameOrId("habits")
	const field = collection.fields.getByName("updatedAt")

	let dirty = false
	if (!field.onCreate) {
		field.onCreate = true
		dirty = true
	}
	if (!field.onUpdate) {
		field.onUpdate = true
		dirty = true
	}

	if (dirty) {
		app.save(collection)
		console.log("habits_updatedat_fix: flags set onCreate=" + field.onCreate + " onUpdate=" + field.onUpdate)
	} else {
		console.log("habits_updatedat_fix: flags already ok")
	}

	// Backfill: autodate fields can't be written through Record.set(),
	// so stamp the empty rows directly in SQL.
	try {
		app
			.db()
			.newQuery(
				"UPDATE habits SET updatedAt = createdAt WHERE (updatedAt IS NULL OR updatedAt = '') AND createdAt IS NOT NULL AND createdAt != ''"
			)
			.execute()
		console.log("habits_updatedat_fix: backfill executed")
	} catch (e) {
		console.log("habits_updatedat_fix: backfill failed: " + e)
	}
}, (app) => {
	// Flags and backfill are safe to keep; nothing to revert.
})
