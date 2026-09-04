// pb_hooks/deletions.pb.js
//
// Prerequisites:
// 1. Create a "deletions" collection in PocketBase Admin UI with these fields:
//    - recordId (text, required)  — id of the deleted record
//    - table   (text, required)  — collection name (habits, tasks, projects, habit_completions)
//    - userId  (text, required)  — owner of the deleted record
//    - created (date, required)  — when the deletion happened
// 2. The deletions collection must allow "created" as a manual date field
//    (disable "Automatically set created" in collection settings, or the hook below
//     will conflict with the system-managed field).
//
// This hook writes a tombstone record whenever a tracked record is deleted,
// enabling offline clients to learn about the deletion via pullChanges.

const TRACKED_TABLES = ['habits', 'tasks', 'projects', 'habit_completions'];

onRecordAfterDelete((e) => {
  const collection = e.collection;
  if (!TRACKED_TABLES.includes(collection.name)) return;

  try {
    const dao = $app.dao();
    const deletionsCollection = dao.findCollectionByNameOrId('deletions');

    const tombstone = new Record(deletionsCollection, {
      recordId: e.record.id,
      table: collection.name,
      userId: e.record.get('userId'),
    });

    dao.saveRecord(tombstone);
  } catch (err) {
    console.error('Failed to write deletion tombstone:', err);
  }
});
