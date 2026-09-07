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

		$app.save(tombstone);
	} catch (err) {
		console.error('Failed to write deletion tombstone:', err);
	}
});
