/// <reference path="../pb_data/types.d.ts" />
//
// 1757160005_add_deletions_created.js
//
// The deletions (tombstone) collection was created without a created/updated
// autodate field. `pullChanges` filters tombstones with `created > token`,
// which PocketBase rejects with a 400 (unknown field) — so remote deletes
// never propagated on reconnect and the failure was swallowed as a warning.
// Adds a `created` autodate field (onCreate=true, onUpdate=false) and
// backfills existing rows so pre-migration tombstones remain pullable.

migrate((app) => {
	const collection = app.findCollectionByNameOrId("deletions")

	let existing = null
	try {
		existing = collection.fields.getByName("created")
	} catch (e) {
		existing = null
	}

	if (!existing) {
		const field = new AutodateField({ name: "created", onCreate: true, onUpdate: false })
		collection.fields.add(field)
		app.save(collection)
		console.log("add_deletions_created: created field added")
	} else {
		console.log("add_deletions_created: field already present")
	}

	// Backfill rows written before this migration. Autodate fields are
	// managed by PocketBase, so Record.set() on them doesn't persist —
	// the only way to stamp existing rows is a direct SQL update.
	try {
		const ts = new Date().toISOString()
		app
			.db()
			.newQuery("UPDATE deletions SET created = {:ts} WHERE created IS NULL OR created = ''")
			.bind({ ts })
			.execute()
		console.log("add_deletions_created: backfilled existing rows")
	} catch (e) {
		console.log("add_deletions_created: backfill skipped: " + e)
	}
}, (app) => {
	const collection = app.findCollectionByNameOrId("deletions")
	try {
		collection.fields.removeByName("created")
		app.save(collection)
	} catch (e) {
		// already gone
	}
})
