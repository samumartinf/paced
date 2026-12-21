# Migration Guide: PostgreSQL + Lucia → Pocketbase

This guide will help you migrate your HabitAI app from the current PostgreSQL + Lucia authentication setup to Pocketbase, setting you up for cross-platform deployment with Tauri or Capacitor.

## 🎯 Migration Goals

- **Replace PostgreSQL + Drizzle** with Pocketbase backend
- **Replace Lucia authentication** with Pocketbase built-in auth
- **Maintain data integrity** during migration
- **Enable cross-platform deployment** (iOS, Android, macOS, Linux, Windows)

## 📋 Prerequisites

1. **Pocketbase server** running at `https://your-pocketbase-instance.example.com`
2. **Admin access** to your Pocketbase instance
3. **Backup** of your current PostgreSQL database
4. **Node.js** and `pnpm` installed

## 🚀 Step 1: Set Up Pocketbase Collections

### 1.1 Access Pocketbase Admin Panel

Navigate to `https://your-pocketbase-instance.example.com/_/` and log in with your admin credentials.

### 1.2 Create Collections

Use the schemas defined in `src/lib/pocketbase-schemas.ts` to create the following collections:

#### Users Collection (Auth)

- **Type**: Auth
- **Fields**:
  - `username` (text, required, unique)
  - `email` (email, required, unique)
  - `emailVisibility` (bool, default: true)
  - `name` (text, optional)

#### Habits Collection

- **Type**: Base
- **Fields**: See schema file for complete field definitions
- **Indexes**: Create index on `userId` field

#### Habit Completions Collection

- **Type**: Base
- **Fields**: See schema file for complete field definitions
- **Indexes**: Create indexes on `habitId` and `localDate` fields

#### Habit Categories Collection

- **Type**: Base
- **Fields**: See schema file for complete field definitions

#### Projects Collection

- **Type**: Base
- **Fields**: See schema file for complete field definitions

#### Tasks Collection

- **Type**: Base
- **Fields**: See schema file for complete field definitions
- **Indexes**: Create indexes on `userId` and `projectId` fields

### 1.3 Set Up Authentication Rules

For each collection, set up the following rules:

```javascript
// Example rule for habits collection
{
  "listRule": "userId = @request.auth.id",
  "viewRule": "userId = @request.auth.id",
  "createRule": "userId = @request.auth.id",
  "updateRule": "userId = @request.auth.id",
  "deleteRule": "userId = @request.auth.id"
}
```

## 🔄 Step 2: Run Data Migration

### 2.1 Set Environment Variables

Create a `.env` file with your Pocketbase admin credentials:

```bash
POCKETBASE_ADMIN_EMAIL=your-admin@email.com
POCKETBASE_ADMIN_PASSWORD=your-admin-password
DATABASE_URL=postgresql://localhost:5432/habitai
```

### 2.2 Run Migration Script

```bash
node scripts/migrate-to-pocketbase.js
```

This script will:

- Migrate all users (with temporary passwords)
- Migrate habit categories
- Migrate habits
- Migrate projects
- Migrate tasks
- Migrate habit completions

### 2.3 Verify Migration

Check your Pocketbase admin panel to ensure all data was migrated correctly.

## 🧪 Step 3: Test the Integration

### 3.1 Visit Test Page

Navigate to `/pocketbase-test` in your app to test:

- Pocketbase connection
- Authentication flow
- Basic CRUD operations

### 3.2 Test Authentication

1. Try registering a new user
2. Try logging in with existing credentials
3. Verify user data is stored in Pocketbase

## 🔧 Step 4: Update Your App

### 4.1 Replace Authentication

Update your app to use the new Pocketbase authentication:

```typescript
// Old: Lucia auth
import { auth } from '$lib/server/auth';

// New: Pocketbase auth
import { authStore, login, logout } from '$lib/stores/auth-pocketbase.svelte';
```

### 4.2 Replace Database Operations

Update your components to use the new Pocketbase services:

```typescript
// Old: Drizzle operations
import { db } from '$lib/server/db';
import { habits } from '$lib/server/db/schema';

// New: Pocketbase services
import { habitsService } from '$lib/services/pocketbase-service';
```

### 4.3 Update API Routes

Replace your current API routes with client-side Pocketbase calls:

```typescript
// Old: Server-side API
export async function GET() {
	const habits = await db.select().from(habits);
	return json(habits);
}

// New: Client-side service
const habits = await habitsService.getAll();
```

## 📱 Step 5: Prepare for Cross-Platform

### 5.1 Test SPA Mode

Ensure your app works as a Single Page Application:

- All routing works client-side
- No server-side dependencies
- Authentication state persists

### 5.2 Choose Mobile Framework

**Option A: Tauri v2 (Recommended)**

- Single codebase for all platforms
- Better performance
- Rust backend

**Option B: Capacitor**

- Web-first approach
- Easier setup
- Larger bundle sizes

## 🚨 Important Notes

### Password Reset Required

After migration, all users will have temporary passwords (`temporary-password-123`). They'll need to reset their passwords through the Pocketbase password reset flow.

### Data Validation

The migration script includes basic error handling, but verify all data was migrated correctly, especially:

- User relationships
- Foreign key constraints
- Date formats
- JSON fields

### Testing

Test thoroughly before deploying:

- Authentication flows
- CRUD operations
- Data relationships
- Offline behavior

## 🔍 Troubleshooting

### Common Issues

1. **Connection Failed**
   - Check Pocketbase server is running
   - Verify URL is correct
   - Check firewall/network settings

2. **Authentication Errors**
   - Verify admin credentials
   - Check collection permissions
   - Ensure auth rules are set correctly

3. **Migration Failures**
   - Check PostgreSQL connection
   - Verify table schemas match
   - Check console for specific error messages

### Getting Help

- Check Pocketbase documentation: https://pocketbase.io/docs/
- Review migration script logs
- Test individual operations in Pocketbase admin panel

## 🎉 Next Steps

After successful migration:

1. **Deploy to Pocketbase** (if using hosted version)
2. **Set up cross-platform build** (Tauri or Capacitor)
3. **Test on target platforms**
4. **Optimize for mobile** (touch interactions, responsive design)
5. **Set up CI/CD** for cross-platform builds

## 📚 Additional Resources

- [Pocketbase Documentation](https://pocketbase.io/docs/)
- [Tauri v2 Documentation](https://tauri.app/v2/)
- [Capacitor Documentation](https://capacitorjs.com/docs)
- [SvelteKit SPA Mode](https://kit.svelte.dev/docs/routing#spa-mode)

---

**Need help?** Check the troubleshooting section or review the test page at `/pocketbase-test` to verify your setup.
