// pb_hooks/habit_completions.pb.js
//
// SYNC-5c: atomic completion increments.
//
// Before: the client read `completionCount` from its local copy, added 1 and
// PATCHed the absolute value. Two devices (or a retried offline edit) both
// sent "2" for what should have been 3, losing an increment.
//
// Now: POST /api/paced/habits/{habitId}/complete { localDate: "YYYY-MM-DD" }
// increments the count inside a transaction (or creates the day's row with 1)
// and returns the record, so the server is the only writer of the number.
// Only the habit's owner or a member of its project may call it.

routerAdd(
	"POST",
	"/api/paced/habits/{habitId}/complete",
	(e) => {
		const auth = e.auth;
		if (!auth) {
			return e.json(401, { error: "unauthorized" });
		}

		const userId = String(auth.id);
		const habitId = String(e.request.pathValue("habitId") || "");
		if (!habitId) {
			return e.json(400, { error: "invalid_habit" });
		}

		const info = e.requestInfo();
		const body = info.body || {};
		const localDate = String(body.localDate || "").slice(0, 10);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
			return e.json(400, { error: "invalid_date" });
		}

		let habit;
		try {
			habit = $app.findRecordById("habits", habitId);
		} catch (err) {
			return e.json(404, { error: "habit_not_found" });
		}

		// Visible = own habit, or a habit in a project the user owns / is a member of.
		let allowed = String(habit.get("userId") || "") === userId;
		if (!allowed) {
			try {
				const projectId = String(habit.get("projectId") || "");
				if (projectId) {
					const project = $app.findRecordById("projects", projectId);
					if (String(project.get("userId") || "") === userId) {
						allowed = true;
					} else {
						const email = String(auth.get("email") || "").toLowerCase();
						const members = $app.findRecordsByFilter(
							"project_members",
							"project = '" + projectId + "'",
							"",
							0,
							0
						);
						for (const member of members) {
							if (String(member.get("email") || "").toLowerCase() === email) {
								allowed = true;
							}
						}
					}
				}
			} catch (err) {
				// project/members missing — fall through to forbidden
			}
		}
		if (!allowed) {
			return e.json(403, { error: "forbidden" });
		}

		let result = null;
		$app.runInTransaction((txApp) => {
			const rows = txApp.findRecordsByFilter(
				"habit_completions",
				"habitId = '" + habitId + "' && userId = '" + userId + "'",
				"",
				0,
				0
			);
			let existing = null;
			for (const row of rows) {
				if (String(row.get("localDate") || "").slice(0, 10) === localDate) {
					existing = row;
					break;
				}
			}

			if (existing) {
				const next = (Number(existing.get("completionCount")) || 0) + 1;
				existing.set("completionCount", next);
				txApp.save(existing);
				result = existing;
			} else {
				const collection = txApp.findCollectionByNameOrId("habit_completions");
				const record = new Record(collection);
				record.set("habitId", habitId);
				record.set("userId", userId);
				record.set("localDate", localDate + " 00:00:00.000Z");
				record.set("completedAt", new Date().toISOString());
				record.set("completionCount", 1);
				record.set("timezoneOffsetInMinutes", Number(body.timezoneOffsetInMinutes || 0));
				txApp.save(record);
				result = record;
			}
		});

		return e.json(200, result);
	},
	$apis.requireAuth("users")
);
