/// <reference path="../pb_data/types.d.ts" />
//
// 1757160013_deletions_project.js
//
// SYNC-5d: deletion tombstones must reach the people who could see the record.
//
// Before: deletions.listRule was `userId = @request.auth.id` — only the owner
// (the record's userId) could see a tombstone. When the owner deleted a task or
// a project that was shared, the other members never learned about it and the
// record stayed on their devices forever.
//
// After: every tombstone carries
//   - `projectId`     the project the deleted record belonged to ('' if none),
//   - `sharedUsers`   the member accounts of that project at delete time.
// A snapshot of accounts (not a join): deleting a project also deletes its
// project_members rows, so a join would find nothing exactly when it is
// needed. Tombstones are only ever fetched by someone with an account, so the
// snapshot only needs user ids. The owner always sees their tombstones; a
// verified user listed in sharedUsers sees tombstones for shared records —
// the same visibility rule as tasks. Safe to run twice.

migrate((app) => {
	const deletions = app.findCollectionByNameOrId("deletions")
	const users = app.findCollectionByNameOrId("users")

	if (!deletions.fields.getByName("projectId")) {
		deletions.fields.add(new TextField({ name: "projectId", max: 64 }))
	}
	if (!deletions.fields.getByName("sharedUsers")) {
		deletions.fields.add(
			new RelationField({
				name: "sharedUsers",
				collectionId: users.id,
				maxSelect: 1000,
				minSelect: 0,
				required: false,
				cascadeDelete: false
			})
		)
	}

	// ~ (not ?=): PocketBase 0.40 does not match ?= against relation arrays in
	// rules. Ids are fixed-length (15 chars), so "contains" is an exact match.
	const rule =
		'userId = @request.auth.id || ' +
		'(@request.auth.verified = true && sharedUsers ~ @request.auth.id)'
	deletions.listRule = rule
	deletions.viewRule = rule
	// Tombstones are written only by the server hook.
	deletions.createRule = null
	deletions.updateRule = null
	deletions.deleteRule = null
	app.save(deletions)
	console.log("deletions_project: rules updated")
}, (app) => {
	const deletions = app.findCollectionByNameOrId("deletions")
	const rule = 'userId = @request.auth.id'
	deletions.listRule = rule
	deletions.viewRule = rule
	for (const name of ["projectId", "sharedUsers"]) {
		try {
			deletions.fields.removeByName(name)
		} catch (e) {
			// already gone
		}
	}
	app.save(deletions)
})
