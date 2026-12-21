/// <reference path="../pb_data/types.d.ts" />
//
// 1757160009_people_lookups.js
//
// Creates the `people_lookups` audit collection for the user-lookup hook
// (pb_hooks/people_lookups.pb.js). One row per lookup request: who asked
// (userId), from where (ip), and a hash of the email they asked about.
//
// Access model:
//   - superuser only (all API rules null); the hook writes with elevated
//     privileges and bypasses rules
//   - rows are pruned after 30 days by the cron job in the hooks file

migrate(
	(app) => {
		try {
			app.findCollectionByNameOrId("people_lookups")
			console.log("people_lookups: already present, skipping")
			return
		} catch (e) {
			// not present -- create it
		}

		const collection = new Collection({
			name: "people_lookups",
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
					name: "ip",
					type: "text",
					required: false,
					autogeneratePattern: "",
					min: 0,
					max: 0,
					pattern: ""
				},
				{
					name: "emailHash",
					type: "text",
					required: false,
					autogeneratePattern: "",
					min: 0,
					max: 0,
					pattern: ""
				},
				{
					name: "createdAt",
					type: "autodate",
					required: false,
					onCreate: true,
					onUpdate: false
				}
			],
			indexes: [
				"CREATE INDEX idx_people_lookups_user ON people_lookups (userId, createdAt)",
				"CREATE INDEX idx_people_lookups_ip ON people_lookups (ip, createdAt)"
			],
			listRule: null,
			viewRule: null,
			createRule: null,
			updateRule: null,
			deleteRule: null
		})

		app.save(collection)
		console.log("people_lookups: collection created")
	},
	(app) => {
		try {
			const collection = app.findCollectionByNameOrId("people_lookups")
			app.delete(collection)
		} catch (e) {
			// already gone
		}
	}
)
