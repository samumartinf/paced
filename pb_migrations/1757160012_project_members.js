/// <reference path="../pb_data/types.d.ts" />
//
// 1757160012_project_members.js
//
// SEC-3: sharing stops leaking across look-alike addresses.
//
// Before: projects/tasks rules were `sharedWith ~ @request.auth.email`, and
// `~` is a substring match on the JSON array text — `anna@x.com` matched a
// project shared with `joanna@x.com`. Registration is open and `verified` was
// never checked, so anyone could register an invited address they do not own
// and read what was shared with it.
//
// After: a `project_members` collection (project, lowercased email, optional
// user, role) with one row per (project, email) and a unique index; the
// projects/tasks rules require an exact `?=` email match on the member row OR
// the same exact match on `sharedWith` (kept while older app versions still
// write only that field), and both require `@request.auth.verified = true`.
// pb_hooks/project_members.pb.js reconciles the rows from `sharedWith`, so
// the current sharing UI keeps working unchanged.
//
// OTP sign-in marks the email verified, so the normal flow is unaffected.

migrate(
	(app) => {
		const projects = app.findCollectionByNameOrId("projects")

		let members = null
		try {
			members = app.findCollectionByNameOrId("project_members")
		} catch (e) {
			members = null
		}

		if (!members) {
			members = new Collection({
				name: "project_members",
				type: "base",
				fields: [
					{
						name: "project",
						type: "relation",
						collectionId: projects.id,
						maxSelect: 1,
						minSelect: 1,
						required: true,
						cascadeDelete: true
					},
					{
						name: "email",
						type: "text",
						required: true,
						autogeneratePattern: "",
						min: 0,
						max: 255,
						pattern: ""
					},
					{
						name: "user",
						type: "relation",
						collectionId: "_pb_users_auth_",
						maxSelect: 1,
						minSelect: 0,
						required: false,
						cascadeDelete: false
					},
					{
						name: "role",
						type: "text",
						required: false,
						autogeneratePattern: "",
						min: 0,
						max: 32,
						pattern: ""
					}
				],
				indexes: [
					"CREATE UNIQUE INDEX idx_project_members_project_email ON project_members (project, email)"
				],
				// A member sees their own row; the project owner sees all of them.
				listRule:
					'@request.auth.id != "" && (project.userId = @request.auth.id || email = @request.auth.email)',
				viewRule:
					'@request.auth.id != "" && (project.userId = @request.auth.id || email = @request.auth.email)',
				// Only the project owner manages membership (writes also come from the hook).
				createRule: '@request.auth.id != "" && project.userId = @request.auth.id',
				updateRule: '@request.auth.id != "" && project.userId = @request.auth.id',
				deleteRule: '@request.auth.id != "" && project.userId = @request.auth.id'
			})
			app.save(members)
			console.log("project_members: collection created")
		}

		// Projects: owner, or a verified user whose email is an exact member (or
		// an exact sharedWith entry for older app versions).
		const projectRule =
			'userId = @request.auth.id || (@request.auth.verified = true && ' +
			'((@collection.project_members.project ?= id && @collection.project_members.email ?= @request.auth.email)' +
			" || sharedWith ?= @request.auth.email))"
		projects.listRule = projectRule
		projects.viewRule = projectRule
		app.save(projects)

		// Tasks: own task, task in a project I own, or a task in a project where
		// my verified email is an exact member / sharedWith entry.
		const taskRule =
			'userId = @request.auth.id || projectId.userId = @request.auth.id || ' +
			'(@request.auth.verified = true && ' +
			'((@collection.project_members.project ?= projectId && @collection.project_members.email ?= @request.auth.email)' +
			" || projectId.sharedWith ?= @request.auth.email))"
		const tasks = app.findCollectionByNameOrId("tasks")
		tasks.listRule = taskRule
		tasks.viewRule = taskRule
		tasks.createRule = taskRule
		tasks.updateRule = taskRule
		tasks.deleteRule = taskRule
		app.save(tasks)

		// Backfill project_members from the existing sharedWith arrays.
		try {
			const have = {}
			for (const row of app.findAllRecords("project_members")) {
				have[row.get("project") + "|" + row.get("email")] = true
			}
			let created = 0
			for (const project of app.findAllRecords("projects")) {
				let shared = project.get("sharedWith")
				// A JSON field comes back as a byte array on PB 0.40.
				if (typeof shared === "string") {
					try {
						shared = JSON.parse(shared)
					} catch (e) {
						shared = null
					}
				} else if (Array.isArray(shared) && shared.length > 0 && typeof shared[0] === "number") {
					try {
						shared = JSON.parse(String.fromCharCode.apply(null, shared))
					} catch (e) {
						shared = null
					}
				}
				if (!Array.isArray(shared)) continue
				for (const value of shared) {
					const email = String(value || "")
						.trim()
						.toLowerCase()
					if (!email || email.indexOf("@") === -1) continue
					const key = project.id + "|" + email
					if (have[key]) continue
					const row = new Record(members)
					row.set("project", project.id)
					row.set("email", email)
					row.set("role", "member")
					try {
						const user = app.findFirstRecordByData("users", "email", email)
						row.set("user", user.id)
					} catch (e) {
						// invited address has no Paced account yet
					}
					app.save(row)
					have[key] = true
					created++
				}
			}
			console.log("project_members: backfilled " + created + " rows")
		} catch (e) {
			console.error("project_members: backfill failed:", e)
		}
	},
	(app) => {
		const projects = app.findCollectionByNameOrId("projects")
		const oldProjectRule =
			"userId = @request.auth.id || sharedWith ~ @request.auth.email"
		projects.listRule = oldProjectRule
		projects.viewRule = oldProjectRule
		app.save(projects)

		const oldTaskRule =
			"userId = @request.auth.id || projectId.userId = @request.auth.id || projectId.sharedWith ~ @request.auth.email"
		const tasks = app.findCollectionByNameOrId("tasks")
		tasks.listRule = oldTaskRule
		tasks.viewRule = oldTaskRule
		tasks.createRule = oldTaskRule
		tasks.updateRule = oldTaskRule
		tasks.deleteRule = oldTaskRule
		app.save(tasks)

		try {
			app.delete(app.findCollectionByNameOrId("project_members"))
		} catch (e) {
			// already gone
		}
	}
)
