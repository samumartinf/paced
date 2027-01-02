/// <reference path="../pb_data/types.d.ts" />
//
// 1757160016_habit_completion_ops.js
//
// SYNC-9: idempotent habit ticks.
//
// POST /api/paced/habits/{habitId}/complete adds 1 to the day's completion
// count. A reply that never arrives (timeout, crash mid-request, resend) made
// the client retry the tick, adding a second time.
//
// The client now sends an operation id with each tick. pb_hooks/
// habit_completions.pb.js saves it in the same transaction as the increment; a
// repeated id returns the day's record without adding. This collection holds
// those ids, unique per (userId, opId).
//
// Hook-only: the route runs with elevated privileges and bypasses API rules, so
// no client API access is granted here. Rows are pruned by the cron in the hook
// after 90 days (well beyond any realistic offline period).

migrate((app) => {
	try {
		app.findCollectionByNameOrId("habit_completion_ops")
		console.log("habit_completion_ops: already present, skipping")
		return
	} catch (e) {
		// not present -- create it
	}

	const collection = new Collection({
		name: "habit_completion_ops",
		type: "base",
		fields: [
			{
				name: "userId",
				type: "text",
				required: true,
				autogeneratePattern: "",
				min: 0,
				max: 0,
				pattern: ""
			},
			{
				name: "opId",
				type: "text",
				required: true,
				autogeneratePattern: "",
				min: 0,
				max: 64,
				pattern: ""
			},
			// Collections built here do not get system autodate fields for free
			// (see 1757160005_add_deletions_created.js) — the prune cron reads `created`.
			{
				name: "created",
				type: "autodate",
				onCreate: true,
				onUpdate: false
			}
		],
		indexes: [
			"CREATE UNIQUE INDEX idx_habit_completion_ops_user_op ON habit_completion_ops (userId, opId)"
		],
		listRule: null,
		viewRule: null,
		createRule: null,
		updateRule: null,
		deleteRule: null
	})
	app.save(collection)
	console.log("habit_completion_ops: collection created")
})
