/// <reference path="../pb_data/types.d.ts" />
//
// 1757160015_tasks_completed_at.js
//
// FEAT-2: a task records when it was completed. Done today on Home is
// "status == done && completedAt is today" — without this field an old done
// task edited today would resurface in Done today. The client sets it when
// status moves to done and clears it when the task leaves done; optional, so
// older clients keep working.
//
// Idempotent: the field is only added when missing.

migrate(
	(app) => {
		const collection = app.findCollectionByNameOrId("tasks")
		if (!collection.fields.getByName("completedAt")) {
			collection.fields.add(new DateField({ name: "completedAt" }))
			app.save(collection)
			console.log("tasks: completedAt field added")
		}
	},
	(app) => {
		const collection = app.findCollectionByNameOrId("tasks")
		if (collection.fields.getByName("completedAt")) {
			collection.fields.removeByName("completedAt")
			app.save(collection)
		}
	}
)
