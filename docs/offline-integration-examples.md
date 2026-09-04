# Offline Integration Examples

## Quick Start

Replace your existing `fetch` calls with `offlineAwareFetch` for automatic offline support:

```javascript
import { offlineAwareFetch, showOfflineToast } from '$lib/utils/offline-utils';

// Before: Regular fetch
const response = await fetch('/api/habits', {
  method: 'POST',
  body: JSON.stringify(habitData)
});

// After: Offline-aware fetch
const response = await offlineAwareFetch('/api/habits', {
  method: 'POST',
  body: JSON.stringify(habitData)
}, {
  queueForSync: true,
  syncKey: 'create-habit'
});
```

## Habit Management Examples

### Creating a Habit
```javascript
// src/lib/stores/habits.svelte.ts
import { offlineAwareFetch } from '$lib/utils/offline-utils';

export async function createHabit(habitData: HabitData) {
  try {
    const response = await offlineAwareFetch('/api/habits', {
      method: 'POST',
      body: JSON.stringify(habitData),
      headers: { 'Content-Type': 'application/json' }
    }, {
      queueForSync: true,
      syncKey: 'create-habit',
      fallbackMessage: 'Habit saved offline and will sync when you reconnect'
    });
    
    return await response.json();
  } catch (error) {
    // Error handling is built into offlineAwareFetch
    throw error;
  }
}
```

### Updating a Habit
```javascript
export async function updateHabit(habitId: string, updates: Partial<HabitData>) {
  try {
    const response = await offlineAwareFetch(`/api/habits/${habitId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
      headers: { 'Content-Type': 'application/json' }
    }, {
      queueForSync: true,
      syncKey: 'update-habit',
      fallbackMessage: 'Habit changes saved offline'
    });
    
    return await response.json();
  } catch (error) {
    throw error;
  }
}
```

### Deleting a Habit
```javascript
export async function deleteHabit(habitId: string) {
  try {
    await offlineAwareFetch(`/api/habits/${habitId}`, {
      method: 'DELETE'
    }, {
      queueForSync: true,
      syncKey: 'delete-habit',
      fallbackMessage: 'Habit deletion queued for sync'
    });
    
    return true;
  } catch (error) {
    throw error;
  }
}
```

## Task Management Examples

### Creating a Task
```javascript
// src/lib/stores/tasks.svelte.ts
export async function createTask(taskData: TaskData) {
  try {
    const response = await offlineAwareFetch('/api/todos', {
      method: 'POST',
      body: JSON.stringify(taskData),
      headers: { 'Content-Type': 'application/json' }
    }, {
      queueForSync: true,
      syncKey: 'create-task'
    });
    
    return await response.json();
  } catch (error) {
    // Show user-friendly error message
    showOfflineToast('Task saved offline', 'info', {
      description: 'Your task will appear when you reconnect.'
    });
    throw error;
  }
}
```

### Updating Task Status
```javascript
export async function updateTaskStatus(taskId: string, completed: boolean) {
  try {
    const response = await offlineAwareFetch(`/api/todos/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({ completed }),
      headers: { 'Content-Type': 'application/json' }
    }, {
      queueForSync: true,
      syncKey: 'update-task-status'
    });
    
    return await response.json();
  } catch (error) {
    throw error;
  }
}
```

## Component Integration

### Habit Form Component
```svelte
<!-- src/lib/components/habits/HabitForm.svelte -->
<script lang="ts">
  import { createHabit } from '$lib/stores/habits.svelte';
  import { showOfflineToast } from '$lib/utils/offline-utils';
  
  async function handleSubmit(event: SubmitEvent) {
    const formData = new FormData(event.target as HTMLFormElement);
    const habitData = Object.fromEntries(formData);
    
    try {
      await createHabit(habitData);
      showOfflineToast('Habit created successfully!', 'info');
      // Reset form or navigate away
    } catch (error) {
      // Error already handled by offlineAwareFetch
      console.error('Failed to create habit:', error);
    }
  }
</script>

<form on:submit|preventDefault={handleSubmit}>
  <!-- form fields -->
  <button type="submit">Create Habit</button>
</form>
```

### Task Item Component
```svelte
<!-- src/lib/components/todos/TaskItem.svelte -->
<script lang="ts">
  import { updateTaskStatus } from '$lib/stores/tasks.svelte';
  
  let { task } = $props<{ task: Task }>();
  
  async function toggleCompletion() {
    try {
      await updateTaskStatus(task.id, !task.completed);
      // Optimistic update - update UI immediately
      task.completed = !task.completed;
    } catch (error) {
      // Revert optimistic update on error
      task.completed = !task.completed;
    }
  }
</script>

<div class="task-item">
  <input 
    type="checkbox" 
    bind:checked={task.completed}
    on:change={toggleCompletion}
  />
  <span>{task.title}</span>
</div>
```

## Advanced Patterns

### Optimistic Updates
```javascript
// Update UI immediately, revert on error
export async function optimisticUpdate(taskId: string, updates: Partial<TaskData>) {
  // Store original state
  const originalTask = getTask(taskId);
  
  // Update UI immediately
  updateTaskInStore(taskId, updates);
  
  try {
    await offlineAwareFetch(`/api/todos/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
      headers: { 'Content-Type': 'application/json' }
    }, {
      queueForSync: true,
      syncKey: 'update-task'
    });
  } catch (error) {
    // Revert to original state
    updateTaskInStore(taskId, originalTask);
    throw error;
  }
}
```

### Batch Operations
```javascript
// Handle multiple related actions
export async function batchCreateTasks(tasks: TaskData[]) {
  const results = [];
  
  for (const task of tasks) {
    try {
      const result = await offlineAwareFetch('/api/todos', {
        method: 'POST',
        body: JSON.stringify(task),
        headers: { 'Content-Type': 'application/json' }
      }, {
        queueForSync: true,
        syncKey: `create-task-${task.tempId}` // Unique key per task
      });
      
      results.push(result);
    } catch (error) {
      // Continue with other tasks even if one fails
      results.push({ error: error.message });
    }
  }
  
  return results;
}
```

### Error Handling with User Feedback
```javascript
import { getOfflineErrorMessage, showOfflineToast } from '$lib/utils/offline-utils';

export async function handleAPICall(apiCall: () => Promise<any>, successMessage: string) {
  try {
    const result = await apiCall();
    showOfflineToast(successMessage, 'info');
    return result;
  } catch (error) {
    const userMessage = getOfflineErrorMessage(error);
    showOfflineToast(userMessage, 'error');
    throw error;
  }
}

// Usage
await handleAPICall(
  () => createHabit(habitData),
  'Habit created successfully!'
);
```

## Testing Offline Scenarios

### Browser DevTools
```javascript
// Test offline behavior in browser console
// Go to DevTools > Network > Check "Offline"

// Test creating a habit while offline
const testHabit = { name: 'Test Habit', color: 'blue' };
await createHabit(testHabit);
// Should show offline toast and queue the action

// Go back online and check sync
// Should automatically sync when network is restored
```

### Programmatic Testing
```javascript
// Test queue functionality
import { getOfflineQueue, syncAllActions } from '$lib/utils/offline-utils';

// Check current queue
console.log('Queue size:', getOfflineQueue().length);

// Manually trigger sync
const result = await syncAllActions();
console.log('Sync result:', result);
```

## Best Practices

### 1. Use Meaningful Sync Keys
```javascript
// Good: Specific and categorized
syncKey: 'create-habit-exercise'
syncKey: 'update-task-status'
syncKey: 'delete-project'

// Bad: Too generic
syncKey: 'action'
syncKey: 'update'
```

### 2. Handle Different Error States
```javascript
try {
  await offlineAwareFetch('/api/habits', options);
} catch (error) {
  if (error.message.includes('queued for sync')) {
    // User is offline, action queued
    handleOfflineAction();
  } else {
    // Network error or server error
    handleNetworkError(error);
  }
}
```

### 3. Provide Clear User Feedback
```javascript
// Show appropriate messages based on context
if (isOffline) {
  showOfflineToast('Changes saved offline', 'info');
} else {
  showOfflineToast('Changes saved successfully', 'success');
}
```

### 4. Implement Conflict Resolution
```javascript
// Handle cases where offline changes conflict with server state
export async function resolveConflict(localData: any, serverData: any) {
  // Show user a choice dialog
  const resolution = await showConflictDialog(localData, serverData);
  
  if (resolution === 'use-local') {
    return localData;
  } else if (resolution === 'use-server') {
    return serverData;
  } else {
    // Merge strategy
    return { ...serverData, ...localData };
  }
}
```

This integration approach ensures your app gracefully handles offline scenarios while maintaining a smooth user experience. 