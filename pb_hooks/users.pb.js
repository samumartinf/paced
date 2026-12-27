// pb_hooks/users.pb.js
//
// Deleting an account must remove everything the account owns in ONE
// transaction. Previously the client deleted completions/habits/tasks/projects
// one by one, swallowed any error and deleted the account anyway, leaving
// orphan rows (and `mcp_tokens` was never touched at all).
//
// Runs on the server, inside the delete transaction, so any failure rolls the
// whole deletion back and the client sees the error instead of a half-deleted
// account.

onRecordAfterDeleteSuccess((e) => {
	if (e.record.collection().name !== "users") return;
	const userId = e.record.id;

	const specs = [
		["habit_completions", "userId = {:uid}"],
		["habits", "userId = {:uid}"],
		["tasks", "userId = {:uid}"],
		["projects", "userId = {:uid}"],
		["mcp_tokens", "user = {:uid}"],
		["project_members", "user = {:uid}"],
		["deletions", "userId = {:uid}"]
	];

	const purge = (app) => {
		for (const spec of specs) {
			try {
				app.findCollectionByNameOrId(spec[0]);
			} catch (err) {
				// Collection does not exist on this deployment (e.g. an older DB
				// before project_members) — nothing to purge.
				continue;
			}
			const rows = app.findRecordsByFilter(spec[0], spec[1], "", 0, 0, { uid: userId });
			for (const row of rows) {
				app.delete(row);
			}
		}
	};

	if (typeof $app.runInTransaction === "function") {
		$app.runInTransaction((txApp) => purge(txApp));
	} else {
		// PB wraps after-delete-success hooks in the delete transaction already.
		purge($app);
	}
});
