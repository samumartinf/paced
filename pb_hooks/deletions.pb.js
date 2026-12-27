// pb_hooks/deletions.pb.js
//
// Offline-first deletion tombstones.
//
// Whenever a tracked record is deleted (including cascade deletes), a
// tombstone row is written to the `deletions` collection so offline
// clients can learn about the deletion on their next pullChanges.
//
// The `deletions` collection is created by
// pb_migrations/1757160002_add_deletions.js — no manual setup needed.
//
// API note: uses the PocketBase >= 0.23 JSVM APIs ($app,
// onRecordAfterDeleteSuccess, Record.set) — the pre-0.23 dao() APIs no
// longer exist.

// NOTE: do NOT declare constants at file top-level — PocketBase's pooled
// JS runtimes do not share file-scope bindings with hook callbacks
// (ReferenceError at delete time, which fails the whole delete transaction).

onRecordAfterDeleteSuccess((e) => {
	const TRACKED_TABLES = ['habits', 'tasks', 'projects', 'habit_completions'];

	// NB: RecordEvent exposes e.record (NOT e.collection) — the collection
	// is reached via the record's collection() method.
	const collectionName = e.record.collection().name;
	if (!TRACKED_TABLES.includes(collectionName)) return;

	try {
		const deletionsCollection = $app.findCollectionByNameOrId('deletions');

		const tombstone = new Record(deletionsCollection);
		tombstone.set('recordId', e.record.id);
		tombstone.set('table', collectionName);
		tombstone.set('userId', e.record.get('userId') || '');

		// SYNC-5d: which project the deleted record belonged to and which member
		// accounts could see it (migration 1757160013), so members of that project
		// receive the tombstone. A snapshot of user ids, because deleting a project
		// also removes its project_members rows. A deleted project is its own
		// project; a completion inherits its habit's project.
		let projectId = '';
		let sharedUsers = [];
		try {
			if (collectionName === 'projects') {
				projectId = e.record.id;
			} else {
				projectId = String(e.record.get('projectId') || '');
			}
			if (!projectId && collectionName === 'habit_completions') {
				const habitId = String(e.record.get('habitId') || '');
				if (habitId) {
					const habit = $app.findRecordById('habits', habitId);
					projectId = String(habit.get('projectId') || '');
				}
			}
		} catch (err) {
			// project lookup failed — the owner still sees the tombstone
		}

		if (projectId) {
			const addUser = (id) => {
				if (id && sharedUsers.indexOf(id) === -1) sharedUsers.push(id);
			};

			// Member rows first (survive regardless of project state at this point).
			try {
				const members = $app.findRecordsByFilter(
					'project_members',
					"project = '" + projectId + "'",
					'',
					0,
					0
				);
				for (const member of members) {
					let id = String(member.get('user') || '');
					if (!id) {
						const email = String(member.get('email') || '').trim().toLowerCase();
						if (email) {
							try {
								id = $app.findFirstRecordByData('users', 'email', email).id;
							} catch (err) {
								// invited address has no account yet
							}
						}
					}
					addUser(id);
				}
			} catch (err) {
				// collection missing on an older DB
			}

			// sharedWith snapshot: the project record exists for tasks/habits; for a
			// deleted project the record itself still carries the value.
			try {
				let shared = null;
				if (collectionName === 'projects') {
					shared = e.record.get('sharedWith');
				} else {
					shared = $app.findRecordById('projects', projectId).get('sharedWith');
				}
				if (typeof shared === 'string') {
					try {
						shared = JSON.parse(shared);
					} catch (err) {
						shared = null;
					}
				} else if (Array.isArray(shared) && shared.length > 0 && typeof shared[0] === 'number') {
					try {
						shared = JSON.parse(String.fromCharCode.apply(null, shared));
					} catch (err) {
						shared = null;
					}
				}
				if (Array.isArray(shared)) {
					for (const value of shared) {
						const email = String(value || '').trim().toLowerCase();
						if (!email) continue;
						try {
							addUser($app.findFirstRecordByData('users', 'email', email).id);
						} catch (err) {
							// invited address has no account yet
						}
					}
				}
			} catch (err) {
				// project already gone
			}
		}
		if (projectId) {
			tombstone.set('projectId', projectId);
		}
		if (sharedUsers.length > 0) {
			tombstone.set('sharedUsers', sharedUsers);
		}

		$app.save(tombstone);
	} catch (err) {
		console.error('Failed to write deletion tombstone:', err);
	}
});
