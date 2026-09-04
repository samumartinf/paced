# CSV Data Migration to PocketBase

This guide explains how to migrate your existing CSV data to PocketBase.

## Prerequisites

1. Make sure your `users.csv`, `projects.csv`, and `tasks.csv` files are in the root directory of the project
2. Ensure you have the necessary dependencies installed: `npm install`

## Files Required

### users.csv

Should contain columns: `id`, `username`, `email`, `password_hash`, `created_at`, `updated_at`

### projects.csv

Should contain columns: `id`, `name`, `description`, `status`, `start_date`, `end_date`, `user_id`, `created_at`, `updated_at`, `color`

### tasks.csv

Should contain columns: `id`, `title`, `description`, `status`, `priority`, `project_id`, `labels`, `due_date`, `user_id`, `created_at`, `updated_at`, `size`

## Running the Migration

1. **Install dependencies** (if not already done):

   ```bash
   npm install
   ```

2. **Run the migration script**:
   ```bash
   npm run migrate:csv
   ```

## What the Script Does

1. **User Mapping**: Maps CSV users to existing PocketBase users by email address
2. **Project Migration**: Creates projects in PocketBase with the correct user associations
3. **Task Migration**: Creates tasks linked to users and projects (if specified)
4. **Smart Linking**: Automatically links tasks to their corresponding projects in PocketBase
5. **Duplicate Prevention**: Skips items that already exist for each user
6. **Error Handling**: Continues processing even if some items fail to migrate
7. **Progress Reporting**: Shows detailed progress and summary for each migration phase

## Expected Output

The script will show:

- ✅ Successfully migrated projects and tasks
- ⚠️ Skipped items (duplicates, users not found, or missing project references)
- ❌ Failed items (with error details)
- 📊 Detailed migration summaries for both projects and tasks

## Important Notes

- **Safe to Re-run**: The script checks for existing projects and tasks and won't create duplicates
- **User Matching**: Users are matched by email address (case-insensitive)
- **Project Linking**: Tasks automatically link to projects based on CSV project_id relationships
- **Missing Users**: Items for users not found in PocketBase will be skipped
- **Missing Projects**: Tasks with project_id that doesn't exist will be created without a project link
- **Error Recovery**: If an item fails to migrate, the script continues with the next one

## Troubleshooting

### "User not found in PocketBase"

- This means the user from your CSV doesn't exist in your PocketBase instance
- Make sure users are created in PocketBase first, or add them manually

### "Project/Task already exists"

- This is normal - the script prevents duplicates
- If you need to update an existing item, delete it in PocketBase admin first

### "Project not found for task"

- This means the task references a project_id that couldn't be found or wasn't migrated
- The task will be created without a project association
- You can manually assign it to a project in PocketBase admin later

### "Failed to authenticate"

- Check that your admin token in the script is valid
- Tokens expire, you may need to generate a new one

### Module Import Errors

- Make sure all dependencies are installed with `npm install`
- Ensure TypeScript and tsx are properly configured

## After Migration

1. **Verify Data**: Check your PocketBase admin panel to confirm all projects and tasks were migrated
2. **Test App**: Open your application and verify projects and tasks show up for the correct users
3. **Check Linking**: Verify that tasks are properly linked to their projects
4. **Real-time Sync**: Test that changes sync properly across devices

## Files Modified

- `package.json` - Added migration script and csv-parse dependency
- `scripts/migrate-csv-data.ts` - The main migration script
- This file serves as documentation
