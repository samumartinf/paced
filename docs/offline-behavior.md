# Offline Behavior Documentation

## Overview

Paced PWA provides a seamless offline experience that allows users to continue using the app even when their internet connection is lost. Changes made offline are automatically queued and synced when the connection is restored.

## 🔄 How Offline Detection Works

### Network Status Monitoring

- **Automatic Detection**: The app monitors browser's `navigator.onLine` status
- **Health Check**: Periodically checks connectivity by pinging `/api/health`
- **Visual Indicators**: Shows offline status via badges and toast notifications

### User Experience

- **Offline Badge**: Red "Offline" badge appears in bottom-right corner
- **Toast Notifications**: Clear messages about offline status and sync progress
- **No Navigation Blocking**: All offline indicators are non-intrusive

## 📝 What Happens When You Go Offline

### 1. Immediate Response

```
User Action → Network Check → Offline Detected → Show Notification
```

### 2. User Feedback

- **Toast Message**: "You're offline - Some features may be limited. Changes will sync when you reconnect."
- **Persistent Badge**: "Offline" badge remains visible
- **Duration**: Toast auto-dismisses after 10 seconds, badge persists

### 3. App Behavior

- **Static Content**: Continues to work from cached files (HTML, CSS, JS, images)
- **API Calls**: Intercepted and either queued or show friendly error messages
- **User Interface**: Remains fully functional for cached content

## 🗃️ Offline Queue System

### What Gets Queued

Only **write operations** are queued for sync:

- `POST` requests (creating new data)
- `PUT` requests (updating existing data)
- `DELETE` requests (removing data)

**Read operations** (`GET` requests) are not queued since they don't modify data.

### Queue Storage

- **Location**: Browser's `localStorage`
- **Persistence**: Survives page refreshes and browser restarts
- **Limit**: No hard limit, but logs are capped at 1000 entries

### Data Structure

```javascript
// Example queued action
{
  id: "1703123456789-abc123def",
  timestamp: 1703123456789,
  url: "/api/habits",
  method: "POST",
  data: { name: "Morning Run", color: "blue" },
  syncKey: "create-habit",
  attempts: 0,
  metadata: { queuedWhileOffline: true }
}
```

## 🔄 Sync Process

### When Sync Triggers

1. **Automatic**: When network connection is restored
2. **Manual**: Via debug interface or programmatic call
3. **Retry Logic**: Failed actions are retried up to 3 times

### Sync Sequence

```
Network Restored → Check Queue → Process Actions → Show Results
```

### Processing Order

- **Chronological**: Actions are processed in the order they were created
- **Sequential**: One action at a time to avoid overwhelming the server
- **Delay**: 100ms delay between actions to prevent rate limiting

### User Feedback During Sync

1. **Loading Toast**: "Syncing offline changes... (X actions queued)"
2. **Syncing Badge**: Blue "Syncing..." badge with animation
3. **Results Toast**: Success/failure message with action count

## 🎯 User Experience Scenarios

### Scenario 1: Create a Habit Offline

```
1. User creates "Morning Jog" habit
2. Network is offline
3. Toast: "Change saved offline - Your change will sync when you reconnect"
4. Action queued in localStorage
5. User sees habit in UI immediately (optimistic update)
```

### Scenario 2: Come Back Online

```
1. Network connection restored
2. Toast: "Syncing offline changes... (1 actions queued)"
3. Badge: "Syncing..." (animated)
4. Sync completes successfully
5. Toast: "Back online! - Synced 1 offline changes successfully"
6. Badge disappears
```

### Scenario 3: Sync Failure

```
1. Sync attempt fails (server error, bad data, etc.)
2. Action attempt count increases
3. After 3 failed attempts:
4. Toast: "Some changes couldn't sync - Some offline changes failed to sync after multiple attempts"
5. Actions remain in queue for manual intervention
```

## 🛠️ Developer Integration

### Basic Usage

```javascript
import { offlineAwareFetch } from '$lib/utils/offline-utils';

// Instead of regular fetch
const response = await fetch('/api/habits', {
	method: 'POST',
	body: JSON.stringify(habitData)
});

// Use offline-aware fetch
const response = await offlineAwareFetch(
	'/api/habits',
	{
		method: 'POST',
		body: JSON.stringify(habitData)
	},
	{
		queueForSync: true,
		syncKey: 'create-habit'
	}
);
```

### Configuration Options

```javascript
{
  queueForSync: true,        // Queue this action for sync
  syncKey: 'create-habit',   // Categorize actions
  showOfflineMessage: true,  // Show user notification
  fallbackMessage: 'Custom offline message'
}
```

### Error Handling

```javascript
try {
	const response = await offlineAwareFetch('/api/habits', options);
} catch (error) {
	const userMessage = getOfflineErrorMessage(error);
	showOfflineToast(userMessage, 'error');
}
```

## 📊 Logging and Debugging

### Log Types

- **Info**: Successful operations, queue changes
- **Warning**: Offline attempts, retry notifications
- **Error**: Sync failures, network issues

### Debug Interface

Access via `/debug/offline` (development only):

- View sync queue with action details
- Browse logs with timestamps and metadata
- Manually trigger sync operations
- Export data for troubleshooting
- Clear queue and logs

### Log Storage

- **Location**: `localStorage` under `paced_offline_logs`
- **Retention**: Last 1000 entries
- **Format**: JSON with timestamps and metadata

## 🔧 Technical Implementation

### Service Worker

- **Caches**: Static assets (HTML, CSS, JS, images)
- **Fallback**: Serves cached content when offline
- **Scope**: Handles all navigation and asset requests

### Network Store

- **Reactive**: Svelte 5 runes for real-time updates
- **Event-driven**: Listens to browser online/offline events
- **Health checks**: Validates actual connectivity

### Storage Strategy

- **localStorage**: Persistent across sessions
- **Error handling**: Graceful degradation if storage fails
- **Cleanup**: Automatic removal of old logs

## 🎨 UI/UX Design Principles

### Visual Feedback

- **Non-intrusive**: No blocking modals or banners
- **Contextual**: Clear messaging about current state
- **Actionable**: Provide next steps where possible

### Color Coding

- **Red**: Offline status, errors
- **Blue**: Syncing in progress
- **Green**: Success, back online
- **Orange**: Warnings, partial failures

### Animation

- **Smooth transitions**: Fade in/out for badges
- **Loading states**: Pulse animation for sync badge
- **Toast duration**: Appropriate timing for message importance

## 🚀 Best Practices

### For Users

1. **Check sync status** before closing the app
2. **Don't clear browser data** if you have pending syncs
3. **Use refresh button** in success toasts to see latest data

### For Developers

1. **Use sync keys** to categorize related actions
2. **Implement optimistic updates** for better UX
3. **Handle edge cases** like conflicting updates
4. **Test offline scenarios** thoroughly
5. **Monitor queue size** to prevent unlimited growth

## 🔍 Troubleshooting

### Common Issues

- **Queue not syncing**: Check network connectivity and server status
- **Duplicate actions**: Ensure sync keys are unique per action type
- **Storage full**: Clear old logs or implement custom cleanup

### Debug Steps

1. Open debug interface at `/debug/offline`
2. Check sync queue for pending actions
3. Review logs for error messages
4. Try manual sync to isolate issues
5. Export data for further analysis

### Recovery Options

- **Manual sync**: Trigger sync from debug interface
- **Clear queue**: Remove problematic actions
- **Refresh page**: Reload app state
- **Clear storage**: Reset offline system (loses queued actions)

## 📈 Performance Considerations

### Storage Usage

- **Queue size**: Depends on user activity while offline
- **Log size**: Capped at 1000 entries (~1-2MB)
- **Cleanup**: Automatic for logs, manual for queue

### Network Efficiency

- **Batching**: Actions processed sequentially, not batched
- **Retry logic**: Exponential backoff would be beneficial
- **Rate limiting**: 100ms delay between requests

### Memory Usage

- **Minimal impact**: Only stores essential data
- **Reactive updates**: Efficient re-rendering
- **Event cleanup**: Proper event listener management

This offline system ensures users can continue working productively even without internet connectivity, with all changes safely preserved and automatically synced when possible.
