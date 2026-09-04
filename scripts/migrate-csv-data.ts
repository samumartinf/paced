#!/usr/bin/env node

/**
 * Migration script to import CSV data to PocketBase
 * 
 * This script reads users.csv and projects.csv and imports them into PocketBase
 * using proper TypeScript types and the existing PocketBase client setup.
 * 
 * Usage:
 * npm run ts-node scripts/migrate-csv-data.ts
 */

import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import PocketBase from 'pocketbase';
import type { 
  TypedPocketBase, 
  UsersRecord, 
  ProjectsRecord,
  UsersResponse,
  ProjectsResponse 
} from '../src/lib/types.js';

// Configuration — set these in your environment (or .env):
//   PB_MIGRATE_URL      e.g. http://127.0.0.1:8090
//   PB_MIGRATE_TOKEN    PocketBase admin auth token (generate via `pocketbase superuser auth`)
const POCKETBASE_URL = process.env.PB_MIGRATE_URL;
const ADMIN_TOKEN = process.env.PB_MIGRATE_TOKEN;

if (!POCKETBASE_URL || !ADMIN_TOKEN) {
  console.error(
    'Missing PB_MIGRATE_URL and/or PB_MIGRATE_TOKEN environment variables.\n' +
      'Set them to your PocketBase instance URL and an admin auth token.'
  );
  process.exit(1);
}

// CSV data types
interface CSVUser {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  created_at: string;
  updated_at: string;
}

interface CSVProject {
  id: string;
  name: string;
  description: string;
  status: string;
  start_date?: string;
  end_date?: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  color: string;
}

interface CSVTask {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  project_id?: string;
  labels: string;
  due_date?: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  size?: string;
}

// Initialize PocketBase client
const pb = new PocketBase(POCKETBASE_URL) as TypedPocketBase;

async function authenticatePocketBase(): Promise<void> {
  try {
    pb.authStore.save(ADMIN_TOKEN, null);
    console.log('✅ Authenticated with PocketBase as admin');
  } catch (error) {
    console.error('❌ Failed to authenticate with PocketBase:', error);
    process.exit(1);
  }
}

function readCSVFile<T>(filePath: string): T[] {
  try {
    const csvContent = fs.readFileSync(filePath, 'utf-8');
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    }) as T[];
    
    console.log(`📁 Read ${records.length} records from ${path.basename(filePath)}`);
    return records;
  } catch (error) {
    console.error(`❌ Failed to read CSV file ${filePath}:`, error);
    process.exit(1);
  }
}

async function getExistingUsers(): Promise<Map<string, UsersResponse>> {
  try {
    console.log('🔍 Fetching existing users from PocketBase...');
    
    const existingUsers = await pb.collection('users').getFullList();
    const userMap = new Map<string, UsersResponse>();
    
    for (const user of existingUsers) {
      userMap.set(user.email.toLowerCase(), user);
    }
    
    console.log(`📋 Found ${existingUsers.length} existing users in PocketBase`);
    return userMap;
  } catch (error) {
    console.error('❌ Failed to fetch existing users:', error);
    throw error;
  }
}

async function getExistingProjects(): Promise<{
  projectNames: Set<string>;
  projectsMap: Map<string, ProjectsResponse>;
}> {
  try {
    console.log('🔍 Checking existing projects in PocketBase...');
    
    const existingProjects = await pb.collection('projects').getFullList();
    const projectNames = new Set<string>();
    const projectsMap = new Map<string, ProjectsResponse>();
    
    for (const project of existingProjects) {
      // Create a unique key combining user + project name to avoid conflicts
      const key = `${project.userId}:${project.name.toLowerCase()}`;
      projectNames.add(key);
      projectsMap.set(key, project);
    }
    
    console.log(`📋 Found ${existingProjects.length} existing projects in PocketBase`);
    return { projectNames, projectsMap };
  } catch (error) {
    console.error('❌ Failed to fetch existing projects:', error);
    throw error;
  }
}

async function getExistingTasks(): Promise<Set<string>> {
  try {
    console.log('🔍 Checking existing tasks in PocketBase...');
    
    const existingTasks = await pb.collection('tasks').getFullList();
    const taskTitles = new Set<string>();
    
    for (const task of existingTasks) {
      // Create a unique key combining user + task title to avoid conflicts
      taskTitles.add(`${task.userId}:${task.title.toLowerCase()}`);
    }
    
    console.log(`📋 Found ${existingTasks.length} existing tasks in PocketBase`);
    return taskTitles;
  } catch (error) {
    console.error('❌ Failed to fetch existing tasks:', error);
    throw error;
  }
}

async function migrateProjects(csvUsers: CSVUser[], csvProjects: CSVProject[]): Promise<void> {
  console.log('\n🔄 Starting project migration...');
  
  // Get existing users and projects
  const existingUsers = await getExistingUsers();
  const { projectNames: existingProjects } = await getExistingProjects();
  
  // Create mapping from CSV user ID to PocketBase user ID
  const userIdMapping = new Map<string, string>();
  const csvUserMap = new Map<string, CSVUser>();
  
  // Index CSV users by ID and email
  for (const csvUser of csvUsers) {
    csvUserMap.set(csvUser.id, csvUser);
  }
  
  // Build user ID mapping
  for (const csvUser of csvUsers) {
    const existingUser = existingUsers.get(csvUser.email.toLowerCase());
    if (existingUser) {
      userIdMapping.set(csvUser.id, existingUser.id);
      console.log(`👤 Mapped user: ${csvUser.email} -> ${existingUser.id}`);
    } else {
      console.warn(`⚠️  User not found in PocketBase: ${csvUser.email}`);
    }
  }
  
  // Migrate projects
  let migratedCount = 0;
  let skippedCount = 0;
  
  for (const csvProject of csvProjects) {
    try {
      const pbUserId = userIdMapping.get(csvProject.user_id);
      if (!pbUserId) {
        console.warn(`⚠️  Skipping project "${csvProject.name}" - user not found in PocketBase`);
        skippedCount++;
        continue;
      }
      
      // Check if project already exists for this user
      const projectKey = `${pbUserId}:${csvProject.name.toLowerCase()}`;
      if (existingProjects.has(projectKey)) {
        console.log(`⚠️  Project already exists: "${csvProject.name}" for user ${pbUserId}`);
        skippedCount++;
        continue;
      }
      
      // Prepare project data
      const projectData: Partial<ProjectsRecord> = {
        name: csvProject.name,
        description: csvProject.description || '',
        status: csvProject.status || 'todo',
        color: csvProject.color || 'blue',
        userId: pbUserId,
        // Convert dates if they exist
        startDate: csvProject.start_date ? new Date(csvProject.start_date).toISOString() : undefined,
        endDate: csvProject.end_date ? new Date(csvProject.end_date).toISOString() : undefined,
      };
      
      // Create project in PocketBase
      const newProject = await pb.collection('projects').create(projectData);
      
      console.log(`✅ Migrated project: "${csvProject.name}" for user ${existingUsers.get(csvUserMap.get(csvProject.user_id)?.email.toLowerCase() || '')?.email}`);
      migratedCount++;
      
      // Add to existing projects set to prevent duplicates
      existingProjects.add(projectKey);
      
    } catch (error) {
      console.error(`❌ Failed to migrate project "${csvProject.name}":`, error);
    }
  }
  
  console.log(`\n📊 Project Migration Summary:`);
  console.log(`  ✅ Successfully migrated: ${migratedCount} projects`);
  console.log(`  ⚠️  Skipped: ${skippedCount} projects`);
}

async function migrateTasks(csvUsers: CSVUser[], csvProjects: CSVProject[], csvTasks: CSVTask[]): Promise<void> {
  console.log('\n🔄 Starting task migration...');
  
  // Get existing users, projects, and tasks
  const existingUsers = await getExistingUsers();
  const { projectsMap: existingProjects } = await getExistingProjects();
  const existingTasks = await getExistingTasks();
  
  // Create mapping from CSV user ID to PocketBase user ID
  const userIdMapping = new Map<string, string>();
  const csvUserMap = new Map<string, CSVUser>();
  
  // Index CSV users by ID and email
  for (const csvUser of csvUsers) {
    csvUserMap.set(csvUser.id, csvUser);
  }
  
  // Build user ID mapping
  for (const csvUser of csvUsers) {
    const existingUser = existingUsers.get(csvUser.email.toLowerCase());
    if (existingUser) {
      userIdMapping.set(csvUser.id, existingUser.id);
    }
  }
  
  // Create mapping from CSV project ID to PocketBase project ID
  const projectIdMapping = new Map<string, string>();
  const csvProjectMap = new Map<string, CSVProject>();
  
  // Index CSV projects by ID
  for (const csvProject of csvProjects) {
    csvProjectMap.set(csvProject.id, csvProject);
  }
  
  // Build project ID mapping
  for (const csvProject of csvProjects) {
    const pbUserId = userIdMapping.get(csvProject.user_id);
    if (pbUserId) {
      const projectKey = `${pbUserId}:${csvProject.name.toLowerCase()}`;
      const pbProject = existingProjects.get(projectKey);
      if (pbProject) {
        projectIdMapping.set(csvProject.id, pbProject.id);
      }
    }
  }
  
  // Migrate tasks
  let migratedCount = 0;
  let skippedCount = 0;
  
  for (const csvTask of csvTasks) {
    try {
      const pbUserId = userIdMapping.get(csvTask.user_id);
      if (!pbUserId) {
        console.warn(`⚠️  Skipping task "${csvTask.title}" - user not found in PocketBase`);
        skippedCount++;
        continue;
      }
      
      // Check if task already exists for this user
      const taskKey = `${pbUserId}:${csvTask.title.toLowerCase()}`;
      if (existingTasks.has(taskKey)) {
        console.log(`⚠️  Task already exists: "${csvTask.title}" for user ${pbUserId}`);
        skippedCount++;
        continue;
      }
      
      // Map project ID if it exists
      let pbProjectId: string | undefined = undefined;
      if (csvTask.project_id) {
        pbProjectId = projectIdMapping.get(csvTask.project_id);
        if (!pbProjectId) {
          console.warn(`⚠️  Project not found for task "${csvTask.title}", creating without project`);
        }
      }
      
      // Prepare task data
      const taskData: Partial<TasksRecord> = {
        title: csvTask.title,
        description: csvTask.description || '',
        status: csvTask.status as any, // Cast to TasksStatusOptions
        priority: csvTask.priority as any, // Cast to TasksPriorityOptions  
        projectId: pbProjectId || undefined,
        labels: csvTask.labels || '',
        size: csvTask.size as any, // Cast to TasksSizeOptions
        userId: pbUserId,
        // Convert date if it exists
        dueDate: csvTask.due_date ? new Date(csvTask.due_date).toISOString() : undefined,
      };
      
      // Create task in PocketBase
      const newTask = await pb.collection('tasks').create(taskData);
      
      const userEmail = existingUsers.get(csvUserMap.get(csvTask.user_id)?.email.toLowerCase() || '')?.email;
      console.log(`✅ Migrated task: "${csvTask.title}" for user ${userEmail}`);
      migratedCount++;
      
      // Add to existing tasks set to prevent duplicates
      existingTasks.add(taskKey);
      
    } catch (error) {
      console.error(`❌ Failed to migrate task "${csvTask.title}":`, error);
    }
  }
  
  console.log(`\n📊 Task Migration Summary:`);
  console.log(`  ✅ Successfully migrated: ${migratedCount} tasks`);
  console.log(`  ⚠️  Skipped: ${skippedCount} tasks`);
}

async function main(): Promise<void> {
  console.log('🚀 Starting CSV data migration to PocketBase...');
  
  try {
    // Authenticate with PocketBase
    await authenticatePocketBase();
    
    // Read CSV files
    const csvUsers = readCSVFile<CSVUser>(path.join(process.cwd(), 'users.csv'));
    const csvProjects = readCSVFile<CSVProject>(path.join(process.cwd(), 'projects.csv'));
    const csvTasks = readCSVFile<CSVTask>(path.join(process.cwd(), 'tasks.csv'));
    
    // Validate CSV data
    if (csvUsers.length === 0) {
      throw new Error('No users found in CSV file');
    }
    
    if (csvProjects.length === 0) {
      throw new Error('No projects found in CSV file');
    }
    
    if (csvTasks.length === 0) {
      throw new Error('No tasks found in CSV file');
    }
    
    // Run migrations in order (projects first, then tasks that reference projects)
    await migrateProjects(csvUsers, csvProjects);
    await migrateTasks(csvUsers, csvProjects, csvTasks);
    
    console.log('\n🎉 Migration completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('1. Check your PocketBase admin panel to verify all data was migrated correctly');
    console.log('2. Test the app to ensure projects and tasks are showing up for the right users');
    console.log('3. Test that tasks are properly linked to their projects');
    console.log('4. If needed, you can run this script again - it will skip existing items');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n🛑 Migration interrupted by user');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n\n🛑 Migration terminated');
  process.exit(0);
});

// Run migration
main().catch((error) => {
  console.error('❌ Unhandled error:', error);
  process.exit(1);
});