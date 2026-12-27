// pb_hooks/project_members.pb.js
//
// Keeps `project_members` (pb_migrations/1757160012_project_members.js) in
// sync with `projects.sharedWith`.
//
// The project/task rules match an EXACT member email on `project_members`
// (plus a verified email), which is what stops `anna@x.com` from matching a
// project shared with `joanna@x.com`. This hook materialises one row per
// shared email whenever a project is created or updated, so the current
// sharing UI (which only writes `sharedWith`) keeps working.
//
// Source of truth today is `sharedWith`. If sharing ever writes
// `project_members` directly, this hook must be changed with it.
//
// NOTE: no file-top-level const — PocketBase's pooled JS runtimes do not
// share file-scope bindings with hook callbacks. `record.get()` on a JSON
// field returns the raw JSON as a byte array on PB 0.40, hence the
// normalisation below.

onRecordAfterCreateSuccess((e) => {
	if (e.record.collection().name !== "projects") return;

	try {
		const collection = $app.findCollectionByNameOrId("project_members");

		let shared = e.record.get("sharedWith");
		if (typeof shared === "string") {
			try {
				shared = JSON.parse(shared);
			} catch (err) {
				shared = null;
			}
		} else if (Array.isArray(shared) && shared.length > 0 && typeof shared[0] === "number") {
			try {
				shared = JSON.parse(String.fromCharCode.apply(null, shared));
			} catch (err) {
				shared = null;
			}
		}

		const emails = [];
		if (Array.isArray(shared)) {
			for (const value of shared) {
				const email = String(value || "").trim().toLowerCase();
				if (email && email.indexOf("@") !== -1 && emails.indexOf(email) === -1) {
					emails.push(email);
				}
			}
		}

		const rows = $app.findRecordsByFilter(
			"project_members",
			"project = '" + e.record.id + "'",
			"",
			0,
			0
		);
		const have = {};
		for (const row of rows) {
			const email = String(row.get("email") || "").toLowerCase();
			if (emails.indexOf(email) === -1) {
				$app.delete(row);
			} else {
				have[email] = true;
			}
		}

		for (const email of emails) {
			if (have[email]) continue;
			const row = new Record(collection);
			row.set("project", e.record.id);
			row.set("email", email);
			row.set("role", "member");
			try {
				const user = $app.findFirstRecordByData("users", "email", email);
				row.set("user", user.id);
			} catch (err) {
				// invited address has no Paced account yet
			}
			try {
				$app.save(row);
			} catch (err) {
				console.error("project_members: save failed:", err);
			}
		}
	} catch (err) {
		console.error("project_members: reconcile failed:", err);
	}
});

onRecordAfterUpdateSuccess((e) => {
	if (e.record.collection().name !== "projects") return;

	try {
		const collection = $app.findCollectionByNameOrId("project_members");

		let shared = e.record.get("sharedWith");
		if (typeof shared === "string") {
			try {
				shared = JSON.parse(shared);
			} catch (err) {
				shared = null;
			}
		} else if (Array.isArray(shared) && shared.length > 0 && typeof shared[0] === "number") {
			try {
				shared = JSON.parse(String.fromCharCode.apply(null, shared));
			} catch (err) {
				shared = null;
			}
		}

		const emails = [];
		if (Array.isArray(shared)) {
			for (const value of shared) {
				const email = String(value || "").trim().toLowerCase();
				if (email && email.indexOf("@") !== -1 && emails.indexOf(email) === -1) {
					emails.push(email);
				}
			}
		}

		const rows = $app.findRecordsByFilter(
			"project_members",
			"project = '" + e.record.id + "'",
			"",
			0,
			0
		);
		const have = {};
		for (const row of rows) {
			const email = String(row.get("email") || "").toLowerCase();
			if (emails.indexOf(email) === -1) {
				$app.delete(row);
			} else {
				have[email] = true;
			}
		}

		for (const email of emails) {
			if (have[email]) continue;
			const row = new Record(collection);
			row.set("project", e.record.id);
			row.set("email", email);
			row.set("role", "member");
			try {
				const user = $app.findFirstRecordByData("users", "email", email);
				row.set("user", user.id);
			} catch (err) {
				// invited address has no Paced account yet
			}
			try {
				$app.save(row);
			} catch (err) {
				console.error("project_members: save failed:", err);
			}
		}
	} catch (err) {
		console.error("project_members: reconcile failed:", err);
	}
});
