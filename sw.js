// Service Worker for background notifications
const CACHE_NAME = 'todo-app-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/app.js',
  '/styles.css',
  '/help.html'
];

// Install event
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(urlsToCache);
      })
  );
});

// Fetch event
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // Return cached version or fetch from network
        return response || fetch(event.request);
      }
    )
  );
});

// Background sync for notifications
self.addEventListener('sync', event => {
  if (event.tag === 'check-notifications') {
    event.waitUntil(checkAndSendNotifications());
  }
});

// Handle notification clicks
self.addEventListener('notificationclick', event => {
  event.notification.close();
  
  const data = event.notification.data;
  
  if (event.action === 'view') {
    // Open the app and focus on the task
    event.waitUntil(
      handleViewAction(data.taskId)
    );
  } else if (event.action === 'snooze') {
    // Snooze notification for 10 minutes
    event.waitUntil(
      handleSnoozeAction(data.taskId, data.type)
    );
  } else if (event.action === 'dismiss') {
    // Mark notification as dismissed
    event.waitUntil(
      handleDismissAction(data.taskId, data.type)
    );
  } else {
    // Default action - open the app
    event.waitUntil(
      handleViewAction(data.taskId)
    );
  }
});

// Handle view action
async function handleViewAction(taskId) {
  try {
    const clients = await self.clients.matchAll({ type: 'window' });
    
    if (clients.length > 0) {
      // Focus existing window
      const client = clients[0];
      await client.focus();
      client.postMessage({
        type: 'NOTIFICATION_CLICKED',
        taskId: taskId
      });
    } else {
      // Open new window
      const client = await self.clients.openWindow('/');
      if (client) {
        client.postMessage({
          type: 'NOTIFICATION_CLICKED',
          taskId: taskId
        });
      }
    }
  } catch (error) {
    console.error('Error handling view action:', error);
  }
}

// Handle snooze action
async function handleSnoozeAction(taskId, type) {
  try {
    // Create a snooze notification for 10 minutes later
    const snoozeTime = new Date(Date.now() + 10 * 60 * 1000);
    const tasks = await getTasksFromStorage();
    const task = tasks.find(t => t.id == taskId);
    
    if (task) {
      const snoozeNotification = {
        id: `snooze-${taskId}-${Date.now()}`,
        taskId: taskId,
        taskTitle: task.text,
        type: type,
        time: snoozeTime,
        message: `稍后提醒：${task.text}`
      };
      
      // Schedule the snooze notification
      setTimeout(async () => {
        await sendNotification(snoozeNotification);
      }, 10 * 60 * 1000);
      
      // Show confirmation
      await self.registration.showNotification('提醒已延后', {
        body: '将在10分钟后再次提醒您',
        icon: await createSimpleIcon('#4CAF50'),
        tag: `snooze-confirm-${taskId}`,
        silent: true,
        requireInteraction: false
      });
    }
  } catch (error) {
    console.error('Error handling snooze action:', error);
  }
}

// Handle dismiss action
async function handleDismissAction(taskId, type) {
  try {
    // Mark this notification type as dismissed for this task
    const dismissedKey = `dismissed-${taskId}-${type}`;
    const sentNotifications = await getSentNotifications();
    sentNotifications.push(dismissedKey);
    await storeSentNotifications(sentNotifications);
    
    console.log(`Notification dismissed for task ${taskId}, type ${type}`);
  } catch (error) {
    console.error('Error handling dismiss action:', error);
  }
}

// Create simple icon
function createSimpleIcon(color) {
  const iconSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="14" fill="${color}"/>
      <path d="M10 16 L14 20 L22 12" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    </svg>
  `;
  
  const blob = new Blob([iconSvg], { type: 'image/svg+xml' });
  return URL.createObjectURL(blob);
}

// Check and send notifications
async function checkAndSendNotifications() {
  try {
    // Get tasks from storage
    const tasks = await getTasksFromStorage();
    const now = new Date();
    const sentNotifications = await getSentNotifications();
    
    for (const task of tasks) {
      if (task.completed) continue;
      
      const notifications = await getNotificationsForTask(task, now);
      
      for (const notification of notifications) {
        if (shouldSendNotification(notification, now, sentNotifications)) {
          await sendNotification(notification);
          await markNotificationSent(notification);
        }
      }
    }
    
    // Clean up old sent notifications
    await cleanupSentNotifications();
  } catch (error) {
    console.error('Error checking notifications:', error);
  }
}

// Get sent notifications from IndexedDB
function getSentNotifications() {
  return new Promise((resolve) => {
    const request = indexedDB.open('TodoAppDB', 1);
    
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('sentNotifications')) {
        resolve([]);
        return;
      }
      
      const transaction = db.transaction(['sentNotifications'], 'readonly');
      const store = transaction.objectStore('sentNotifications');
      const getRequest = store.get('sentNotifications');
      
      getRequest.onsuccess = () => {
        resolve(getRequest.result ? getRequest.result.data : []);
      };
      
      getRequest.onerror = () => resolve([]);
    };
    
    request.onerror = () => resolve([]);
  });
}

// Store sent notifications in IndexedDB
function storeSentNotifications(sentNotifications) {
  return new Promise((resolve) => {
    const request = indexedDB.open('TodoAppDB', 1);
    
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['sentNotifications'], 'readwrite');
      const store = transaction.objectStore('sentNotifications');
      store.put({ id: 'sentNotifications', data: sentNotifications });
      resolve();
    };
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('sentNotifications')) {
        db.createObjectStore('sentNotifications');
      }
    };
  });
}

// Clean up old sent notifications
async function cleanupSentNotifications() {
  const sentNotifications = await getSentNotifications();
  const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
  
  const cleanedNotifications = sentNotifications.filter(id => {
    const timestamp = parseInt(id.split('-').pop());
    return timestamp > sevenDaysAgo;
  });
  
  await storeSentNotifications(cleanedNotifications);
}

// Get tasks from storage
async function getTasksFromStorage() {
  try {
    // Try to get from IndexedDB first
    const tasks = await getTasksFromIndexedDB();
    if (tasks && tasks.length > 0) {
      return tasks;
    }
    
    // Fallback to communicating with main thread
    return await requestTasksFromMainThread();
  } catch (error) {
    console.error('Error getting tasks from storage:', error);
    return [];
  }
}

// Get tasks from IndexedDB
function getTasksFromIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('TodoAppDB', 1);
    
    request.onerror = () => reject(request.error);
    
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('tasks')) {
        resolve([]);
        return;
      }
      
      const transaction = db.transaction(['tasks'], 'readonly');
      const store = transaction.objectStore('tasks');
      const getRequest = store.get('tasks');
      
      getRequest.onsuccess = () => {
        resolve(getRequest.result ? getRequest.result.data : []);
      };
      
      getRequest.onerror = () => reject(getRequest.error);
    };
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('tasks')) {
        db.createObjectStore('tasks');
      }
    };
  });
}

// Request tasks from main thread
function requestTasksFromMainThread() {
  return new Promise((resolve) => {
    // Send message to all clients requesting tasks
    self.clients.matchAll().then(clients => {
      if (clients.length > 0) {
        clients[0].postMessage({ type: 'REQUEST_TASKS' });
        
        // Set up temporary message listener
        const messageHandler = (event) => {
          if (event.data && event.data.type === 'TASKS_RESPONSE') {
            self.removeEventListener('message', messageHandler);
            resolve(event.data.tasks || []);
          }
        };
        
        self.addEventListener('message', messageHandler);
        
        // Timeout after 5 seconds
        setTimeout(() => {
          self.removeEventListener('message', messageHandler);
          resolve([]);
        }, 5000);
      } else {
        resolve([]);
      }
    });
  });
}

// Generate notifications for a task based on its dates
async function getNotificationsForTask(task, now) {
  const notifications = [];
  const settings = await getNotificationSettings();
  
  // Start date notifications
  if (task.startDate) {
    const startDate = new Date(task.startDate);
    
    // Before start notifications
    for (const beforeTime of settings.beforeStart) {
      const notificationTime = new Date(startDate.getTime() - beforeTime);
      notifications.push({
        id: `${task.id}-start-${beforeTime}`,
        taskId: task.id,
        taskTitle: task.title,
        type: 'start',
        time: notificationTime,
        message: `任务即将开始: ${task.title}`,
        beforeTime: beforeTime
      });
    }
  }
  
  // Due date notifications
  if (task.dueDate) {
    const dueDate = new Date(task.dueDate);
    
    // Before due notifications
    for (const beforeTime of settings.beforeDue) {
      const notificationTime = new Date(dueDate.getTime() - beforeTime);
      notifications.push({
        id: `${task.id}-due-${beforeTime}`,
        taskId: task.id,
        taskTitle: task.title,
        type: 'due',
        time: notificationTime,
        message: `任务即将到期: ${task.title}`,
        beforeTime: beforeTime
      });
    }
  }
  
  return notifications;
}

// Get notification settings
function getNotificationSettings() {
  return new Promise((resolve) => {
    const request = indexedDB.open('TodoAppDB', 1);
    
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('settings')) {
        resolve(getDefaultSettings());
        return;
      }
      
      const transaction = db.transaction(['settings'], 'readonly');
      const store = transaction.objectStore('settings');
      const getRequest = store.get('notificationSettings');
      
      getRequest.onsuccess = () => {
        const result = getRequest.result;
        resolve(result ? result.data : getDefaultSettings());
      };
      
      getRequest.onerror = () => resolve(getDefaultSettings());
    };
    
    request.onerror = () => resolve(getDefaultSettings());
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings');
      }
    };
  });
}

// Get default notification settings
function getDefaultSettings() {
  return {
    beforeStart: [24 * 60 * 60 * 1000], // 1 day before start
    beforeDue: [
      3 * 24 * 60 * 60 * 1000, // 3 days before due
      24 * 60 * 60 * 1000,     // 1 day before due
      2 * 60 * 60 * 1000       // 2 hours before due
    ]
  };
}

// Check if notification should be sent
function shouldSendNotification(notification, now, sentNotifications) {
  // Check if already sent
  if (sentNotifications.includes(notification.id)) {
    return false;
  }
  
  const timeDiff = notification.time.getTime() - now.getTime();
  // Send if notification time is within 5 minutes
  return timeDiff <= 5 * 60 * 1000 && timeDiff >= -5 * 60 * 1000;
}

// Send notification
async function sendNotification(notification) {
  try {
    const registration = await self.registration;
    
    // 创建优美的通知图标（SVG格式）
    const iconSvg = createNotificationIcon(notification.type);
    const iconBlob = new Blob([iconSvg], { type: 'image/svg+xml' });
    const iconUrl = URL.createObjectURL(iconBlob);
    
    await registration.showNotification(`待办提醒 - ${notification.taskTitle}`, {
      body: notification.message,
      icon: iconUrl,
      badge: iconUrl,
      tag: notification.id,
      data: {
        taskId: notification.taskId,
        type: notification.type
      },
      requireInteraction: true,
      silent: false,
      vibrate: [200, 100, 200],
      timestamp: Date.now(),
      actions: [
        {
          action: 'view',
          title: '📋 查看任务',
          icon: iconUrl
        },
        {
          action: 'snooze',
          title: '⏰ 稍后提醒',
          icon: iconUrl
        },
        {
          action: 'dismiss',
          title: '✖️ 忽略',
          icon: iconUrl
        }
      ],
      // 自定义样式
      image: notification.type === 'due' ? createUrgentBanner() : null
    });
    
    // 清理临时URL
    setTimeout(() => URL.revokeObjectURL(iconUrl), 10000);
  } catch (error) {
    console.error('Error sending notification:', error);
  }
}

// 创建通知图标
function createNotificationIcon(type) {
  const colors = {
    start: '#4CAF50', // 绿色 - 开始提醒
    due: '#FF5722',   // 红色 - 截止提醒
    overdue: '#F44336' // 深红色 - 逾期
  };
  
  const color = colors[type] || '#2196F3';
  
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:${color};stop-opacity:1" />
          <stop offset="100%" style="stop-color:${color}CC;stop-opacity:1" />
        </linearGradient>
        <filter id="shadow">
          <feDropShadow dx="2" dy="2" stdDeviation="3" flood-opacity="0.3"/>
        </filter>
      </defs>
      <circle cx="32" cy="32" r="28" fill="url(#grad)" filter="url(#shadow)"/>
      <path d="M32 12 L32 32 L44 44" stroke="white" stroke-width="3" stroke-linecap="round" fill="none"/>
      <circle cx="32" cy="32" r="3" fill="white"/>
      <text x="32" y="52" text-anchor="middle" fill="white" font-size="8" font-weight="bold">TODO</text>
    </svg>
  `;
}

// 创建紧急横幅
function createUrgentBanner() {
  const bannerSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="300" height="60" viewBox="0 0 300 60">
      <defs>
        <linearGradient id="urgentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color:#FF5722;stop-opacity:0.8" />
          <stop offset="50%" style="stop-color:#FF9800;stop-opacity:0.9" />
          <stop offset="100%" style="stop-color:#FF5722;stop-opacity:0.8" />
        </linearGradient>
      </defs>
      <rect width="300" height="60" fill="url(#urgentGrad)" rx="8"/>
      <text x="150" y="35" text-anchor="middle" fill="white" font-size="16" font-weight="bold">⚠️ 任务即将到期 ⚠️</text>
    </svg>
  `;
  
  const blob = new Blob([bannerSvg], { type: 'image/svg+xml' });
  return URL.createObjectURL(blob);
}

// Mark notification as sent
async function markNotificationSent(notification) {
  const sentNotifications = await getSentNotifications();
  sentNotifications.push(notification.id);
  await storeSentNotifications(sentNotifications);
  console.log('Notification sent:', notification.id);
}

// Handle messages from main thread
self.addEventListener('message', async (event) => {
  if (event.data && event.data.type === 'UPDATE_TASKS') {
    // Update tasks data for notification checking
    await updateTasksData(event.data.tasks);
    console.log('Service Worker: 任务数据已更新');
    
    // 立即检查是否有需要发送的通知
    await checkAndSendNotifications();
  } else if (event.data && event.data.type === 'CHECK_NOTIFICATIONS_NOW') {
    // Force immediate notification check
    await checkAndSendNotifications();
  } else if (event.data && event.data.type === 'UPDATE_NOTIFICATION_SETTINGS') {
        // Update notification settings
        await saveNotificationSettings(event.data.settings);
        console.log('Service Worker: 通知设置已更新');
        
        // 重新安排通知检查
        await scheduleNotificationCheck();
  } else if (event.data && event.data.type === 'FORCE_CHECK') {
    // 强制检查通知
    await checkAndSendNotifications();
  }
});

// Update notification settings
function updateNotificationSettings(settings) {
  // Store settings in IndexedDB
  const request = indexedDB.open('TodoAppDB', 1);
  
  request.onsuccess = () => {
    const db = request.result;
    const transaction = db.transaction(['settings'], 'readwrite');
    const store = transaction.objectStore('settings');
    store.put({ id: 'notificationSettings', data: settings });
  };
  
  request.onupgradeneeded = (event) => {
    const db = event.target.result;
    if (!db.objectStoreNames.contains('settings')) {
      db.createObjectStore('settings');
    }
  };
}

// 安排通知检查
async function scheduleNotificationCheck() {
  // 清除现有的检查间隔
  if (self.notificationCheckInterval) {
    clearInterval(self.notificationCheckInterval);
  }
  
  // 设置新的检查间隔
  self.notificationCheckInterval = setInterval(async () => {
    await checkAndSendNotifications();
  }, 60000); // 每分钟检查一次
}

// 初始化通知检查
scheduleNotificationCheck();

// Update tasks data
function updateTasksData(tasks) {
  // Store tasks in IndexedDB for persistent access
  storeTasksInIndexedDB(tasks);
  console.log('Tasks updated in service worker:', tasks.length);
}

// Store tasks in IndexedDB
function storeTasksInIndexedDB(tasks) {
  const request = indexedDB.open('TodoAppDB', 1);
  
  request.onsuccess = () => {
    const db = request.result;
    const transaction = db.transaction(['tasks'], 'readwrite');
    const store = transaction.objectStore('tasks');
    store.put({ id: 'tasks', data: tasks });
  };
  
  request.onupgradeneeded = (event) => {
    const db = event.target.result;
    if (!db.objectStoreNames.contains('tasks')) {
      db.createObjectStore('tasks');
    }
  };
}