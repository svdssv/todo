// 任务数据结构和状态管理
let tasks = [];
let currentFilter = 'all';
let editingTaskId = null;
let currentDetailTaskId = null;

// DOM 元素
const newTaskInput = document.getElementById('new-task-input');
const addTaskBtn = document.getElementById('add-task-btn');
const tasksList = document.getElementById('tasks-list');
const filterBtns = document.querySelectorAll('.filter-btn');
const clearCompletedBtn = document.getElementById('clear-completed-btn');
const remainingCount = document.getElementById('remaining-count');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const exportDataBtn = document.getElementById('export-data-btn');
const importDataBtn = document.getElementById('import-data-btn');
const headerToggleBtn = document.getElementById('header-toggle-btn');

// 模态框元素
const taskDetailModal = document.getElementById('task-detail-modal');
const closeModalBtn = document.querySelector('.close');
const detailTitle = document.getElementById('detail-title');
const detailDescription = document.getElementById('detail-description');
const detailCreatedDate = document.getElementById('detail-created-date');
const detailStartDate = document.getElementById('detail-start-date');
const detailDueDate = document.getElementById('detail-due-date');
const detailPriority = document.getElementById('detail-priority');
const saveTaskBtn = document.getElementById('save-task-btn');
const cancelTaskBtn = document.getElementById('cancel-task-btn');

// 删除确认模态框相关元素
const deleteConfirmModal = document.getElementById('delete-confirm-modal');
const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
let taskToDeleteId = null; // 存储待删除任务的ID

// 清除已完成任务确认模态框相关元素
const clearCompletedConfirmModal = document.getElementById('clear-completed-confirm-modal');
const cancelClearBtn = document.getElementById('cancel-clear-btn');
const confirmClearBtn = document.getElementById('confirm-clear-btn');

// 通知相关元素
const notificationBtn = document.getElementById('notification-btn');
const notificationModal = document.getElementById('notification-settings-modal');
const permissionStatus = document.getElementById('permission-status');
const requestPermissionBtn = document.getElementById('request-permission-btn');
const testNotificationBtn = document.getElementById('test-notification-btn');
const cancelNotificationBtn = document.getElementById('cancel-notification-btn');
const saveNotificationBtn = document.getElementById('save-notification-btn');


// 通知设置元素
const startOneDayCheckbox = document.getElementById('start-1day');
const startCustomCheckbox = document.getElementById('start-custom');
const startCustomHours = document.getElementById('start-custom-hours');
const dueThreeDaysCheckbox = document.getElementById('due-3days');
const dueOneDayCheckbox = document.getElementById('due-1day');
const dueTwoHoursCheckbox = document.getElementById('due-2hours');
const dueCustomCheckbox = document.getElementById('due-custom');
const dueCustomHours = document.getElementById('due-custom-hours');

// 通知相关变量
let notificationSettings = {
    beforeStart: [24 * 60 * 60 * 1000], // 默认开始前1天
    beforeDue: [
        3 * 24 * 60 * 60 * 1000, // 3天前
        24 * 60 * 60 * 1000,     // 1天前
        2 * 60 * 60 * 1000       // 2小时前
    ]
};
let serviceWorkerRegistration = null;
let notificationCheckInterval = null;

// 主题设置
let isDarkTheme = localStorage.getItem('darkTheme') === 'true';

// 头部隐藏状态
let isHeaderHidden = localStorage.getItem('headerHidden') === 'true';

// PWA安装相关
let deferredPrompt = null;
let installPromptShown = localStorage.getItem('installPromptShown') === 'true';

// 切换主题
function toggleTheme() {
    isDarkTheme = !isDarkTheme;
    document.body.classList.toggle('dark-theme', isDarkTheme);
    localStorage.setItem('darkTheme', isDarkTheme);
    
    // 更新图标
    themeToggleBtn.innerHTML = isDarkTheme ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
}

// 应用保存的主题
function applyTheme() {
    document.body.classList.toggle('dark-theme', isDarkTheme);
    themeToggleBtn.innerHTML = isDarkTheme ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
}

// 切换头部显示/隐藏
function toggleHeader() {
    isHeaderHidden = !isHeaderHidden;
    document.body.classList.toggle('header-hidden', isHeaderHidden);
    headerToggleBtn.classList.toggle('header-hidden', isHeaderHidden);
    localStorage.setItem('headerHidden', isHeaderHidden);
    
    // 更新按钮文本和图标
    const buttonText = headerToggleBtn.querySelector('span');
    const buttonIcon = headerToggleBtn.querySelector('i');
    
    if (isHeaderHidden) {
        buttonText.textContent = '点击恢复头部';
        buttonIcon.className = 'fas fa-chevron-down';
        headerToggleBtn.title = '点击恢复头部';
    } else {
        buttonText.textContent = '点击隐藏头部';
        buttonIcon.className = 'fas fa-chevron-up';
        headerToggleBtn.title = '点击隐藏头部';
    }
}

// 应用保存的头部状态
function applyHeaderState() {
    document.body.classList.toggle('header-hidden', isHeaderHidden);
    headerToggleBtn.classList.toggle('header-hidden', isHeaderHidden);
    
    const buttonText = headerToggleBtn.querySelector('span');
    const buttonIcon = headerToggleBtn.querySelector('i');
    
    if (isHeaderHidden) {
        buttonText.textContent = '点击恢复头部';
        buttonIcon.className = 'fas fa-chevron-down';
        headerToggleBtn.title = '点击恢复头部';
    } else {
        buttonText.textContent = '点击隐藏头部';
        buttonIcon.className = 'fas fa-chevron-up';
        headerToggleBtn.title = '点击隐藏头部';
    }
}

// 初始化应用
function initApp() {
    loadTasksFromLocalStorage();
    
    // 确保通知按钮立即可见
    initNotificationButton();
    
    renderTasks();
    updateRemainingCount();
    setupEventListeners();
    setupTouchSupport(); // 添加触摸支持
    applyTheme();
    applyHeaderState();
    
    // 定期同步任务数据到Service Worker
    setInterval(() => {
        updateServiceWorkerTasks();
    }, 30000); // 每30秒同步一次
}

// 初始化通知按钮
function initNotificationButton() {
    const notificationBtn = document.getElementById('notification-btn');
    if (notificationBtn) {
        // 确保按钮可见
        notificationBtn.style.display = 'flex';
        notificationBtn.style.opacity = '0';
        notificationBtn.style.transform = 'translateY(20px) scale(0.8)';
        
        // 添加入场动画
        setTimeout(() => {
            notificationBtn.style.transition = 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)';
            notificationBtn.style.opacity = '1';
            notificationBtn.style.transform = 'translateY(0) scale(1)';
        }, 500);
    }
}

// 从 localStorage 加载任务
function loadTasksFromLocalStorage() {
    const savedTasks = localStorage.getItem('tasks');
    if (savedTasks) {
        tasks = JSON.parse(savedTasks);
    }
}

// 保存任务到 localStorage
function saveTasksToLocalStorage() {
    localStorage.setItem('tasks', JSON.stringify(tasks));
    
    // 同时更新Service Worker的任务数据
    updateServiceWorkerTasks();
}

// 设置触摸支持
function setupTouchSupport() {
    // 防止iOS上的橡皮筋效果和滚动问题
    document.addEventListener('touchmove', function(e) {
        // 允许默认的触摸移动行为
    }, { passive: true });
    
    // 为任务列表添加触摸滑动支持
    const tasksContainer = document.querySelector('.tasks-container');
    if (tasksContainer) {
        tasksContainer.style.overflowY = 'auto';
        tasksContainer.style.webkitOverflowScrolling = 'touch';
    }
    
    // 为模态框添加触摸滑动支持
    if (taskDetailModal) {
        // 防止模态框内的滚动影响背景
        taskDetailModal.addEventListener('touchmove', function(e) {
            e.stopPropagation();
        }, { passive: true });
    }
}

// 设置事件监听器
function setupEventListeners() {
    // 添加新任务
    addTaskBtn.addEventListener('click', addTask);
    newTaskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            addTask();
        }
    });

    // 筛选任务
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderTasks();
        });
    });

    // 清除已完成任务
    clearCompletedBtn.addEventListener('click', showClearCompletedConfirmation);
    
    // 主题切换
    themeToggleBtn.addEventListener('click', toggleTheme);
    
    // 数据导入导出
    exportDataBtn.addEventListener('click', exportData);
    importDataBtn.addEventListener('click', importData);
    
    // 头部切换
    headerToggleBtn.addEventListener('click', toggleHeader);

    // 任务详情模态框事件
    closeModalBtn.addEventListener('click', closeModal);
    saveTaskBtn.addEventListener('click', saveTaskDetails);
    cancelTaskBtn.addEventListener('click', closeModal);
    
    // 删除确认模态框事件
    cancelDeleteBtn.addEventListener('click', closeDeleteConfirmModal);
    confirmDeleteBtn.addEventListener('click', () => {
        if (taskToDeleteId) {
            deleteTask(taskToDeleteId);
        }
    });
    
    // 清除已完成任务确认模态框事件
    cancelClearBtn.addEventListener('click', closeClearCompletedConfirmModal);
    confirmClearBtn.addEventListener('click', () => {
        clearCompletedTasks();
        closeClearCompletedConfirmModal();
    });
    
    // 通知相关事件监听器
    notificationBtn.addEventListener('click', openNotificationSettings);
    cancelNotificationBtn.addEventListener('click', closeNotificationSettings);
    saveNotificationBtn.addEventListener('click', saveNotificationSettings);

    requestPermissionBtn.addEventListener('click', requestNotificationPermission);
    testNotificationBtn.addEventListener('click', sendTestNotification);
    

    
    // 自定义时间复选框事件
    startCustomCheckbox.addEventListener('change', () => {
        startCustomHours.disabled = !startCustomCheckbox.checked;
    });
    
    dueCustomCheckbox.addEventListener('change', () => {
        dueCustomHours.disabled = !dueCustomCheckbox.checked;
    });

    // 点击模态框外部关闭
    window.addEventListener('click', (e) => {
        if (e.target === taskDetailModal) {
            closeModal();
        }
        if (e.target === deleteConfirmModal) {
            closeDeleteConfirmModal();
        }
        if (e.target === clearCompletedConfirmModal) {
            closeClearCompletedConfirmModal();
        }
        if (e.target === notificationModal) {
            closeNotificationSettings();
        }
    });

    // 键盘事件
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && taskDetailModal.style.display === 'block') {
            closeModal();
        }
    });
}

// 添加新任务
function addTask() {
    const title = newTaskInput.value.trim();
    if (title === '') return;

    const today = new Date();
    
    // 格式化为YYYY-MM-DDThh:mm，使用本地时间而非UTC时间
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const hours = String(today.getHours()).padStart(2, '0');
    const minutes = String(today.getMinutes()).padStart(2, '0');
    const formattedDate = `${year}-${month}-${day}T${hours}:${minutes}`;

    const newTask = {
        id: Date.now().toString(),
        title: title,
        completed: false,
        description: '',
        createdDate: formattedDate,
        startDate: '',
        dueDate: '',
        priority: 'medium',
        createdAt: today.toISOString()
    };

    // 添加任务动画效果
    const addTaskBtn = document.getElementById('add-task-btn');
    addTaskBtn.classList.add('pulse-animation');
    setTimeout(() => {
        addTaskBtn.classList.remove('pulse-animation');
    }, 500);

    tasks.unshift(newTask);
    saveTasksToLocalStorage();
    renderTasks();
    updateRemainingCount();
    newTaskInput.value = '';
    newTaskInput.focus();
    
    // 更新Service Worker的任务数据
    updateServiceWorkerTasks();
}

// 切换任务完成状态
function toggleTaskStatus(id) {
    const task = tasks.find(task => task.id === id);
    if (task) {
        task.completed = !task.completed;
        
        // 添加完成状态切换动画
        const taskElement = document.querySelector(`.task-item[data-id="${id}"]`);
        if (taskElement) {
            if (task.completed) {
                taskElement.style.transition = 'all 0.5s';
                taskElement.style.backgroundColor = '#f0f8ff';
                setTimeout(() => {
                    taskElement.style.backgroundColor = '';
                }, 600);
            } else {
                taskElement.style.transition = 'all 0.5s';
                taskElement.style.backgroundColor = '#f0fff0';
                setTimeout(() => {
                    taskElement.style.backgroundColor = '';
                }, 600);
            }
        }
        
        saveTasksToLocalStorage();
        renderTasks();
        updateRemainingCount();
        
        // 更新Service Worker的任务数据
        updateServiceWorkerTasks();
    }
}

// 显示删除确认模态框
function showDeleteConfirmation(id) {
    taskToDeleteId = id;
    deleteConfirmModal.style.display = 'block';
}

// 关闭删除确认模态框
function closeDeleteConfirmModal() {
    deleteConfirmModal.style.display = 'none';
    taskToDeleteId = null;
}

// 显示清除已完成任务确认对话框
function showClearCompletedConfirmation() {
    const completedTasks = tasks.filter(task => task.completed);
    if (completedTasks.length === 0) {
        alert('没有已完成的任务需要清除');
        return;
    }
    clearCompletedConfirmModal.style.display = 'block';
}

// 关闭清除已完成任务确认模态框
function closeClearCompletedConfirmModal() {
    clearCompletedConfirmModal.style.display = 'none';
}

// 删除任务
function deleteTask(id) {
    // 添加删除动画
    const taskElement = document.querySelector(`.task-item[data-id="${id}"]`);
    if (taskElement) {
        taskElement.style.transition = 'all 0.5s';
        taskElement.style.opacity = '0';
        taskElement.style.transform = 'translateX(30px)';
        
        setTimeout(() => {
            tasks = tasks.filter(task => task.id !== id);
            saveTasksToLocalStorage();
            renderTasks();
            updateRemainingCount();
            
            // 更新Service Worker的任务数据
            updateServiceWorkerTasks();
        }, 500);
    } else {
        tasks = tasks.filter(task => task.id !== id);
        saveTasksToLocalStorage();
        renderTasks();
        updateRemainingCount();
        
        // 更新Service Worker的任务数据
        updateServiceWorkerTasks();
    }
    
    // 关闭确认模态框
    closeDeleteConfirmModal();
}

// 开始编辑任务
function startEditTask(id) {
    editingTaskId = id;
    renderTasks();
}

// 保存编辑后的任务
function saveEditTask(id, newTitle) {
    if (newTitle.trim() === '') {
        deleteTask(id);
        return;
    }

    const task = tasks.find(task => task.id === id);
    if (task) {
        task.title = newTitle.trim();
        saveTasksToLocalStorage();
    }
    editingTaskId = null;
    renderTasks();
}

// 取消编辑任务
function cancelEditTask() {
    editingTaskId = null;
    renderTasks();
}

// 打开任务详情
function openTaskDetail(id) {
    const task = tasks.find(task => task.id === id);
    if (task) {
        currentDetailTaskId = id;
        
        // 使用requestAnimationFrame优化性能
        requestAnimationFrame(() => {
            detailTitle.value = task.title;
            detailDescription.value = task.description || '';
            detailCreatedDate.value = task.createdDate || '';
            detailStartDate.value = task.startDate || '';
            detailDueDate.value = task.dueDate || '';
            detailPriority.value = task.priority || 'medium';
            
            // 添加模态框打开动画
            taskDetailModal.style.display = 'block';
            const modalContent = document.querySelector('.modal-content');
            modalContent.classList.add('modal-open-animation');
            
            // 使用requestAnimationFrame优化动画性能
            requestAnimationFrame(() => {
                detailTitle.focus();
                // 设置标题输入框的宽度以显示全部内容
                detailTitle.style.width = '100%';
            });
            
            setTimeout(() => {
                modalContent.classList.remove('modal-open-animation');
            }, 300); // 减少动画时间以提高响应速度
        });
    }
}

// 保存任务详情
function saveTaskDetails() {
    if (!currentDetailTaskId) return;

    const title = detailTitle.value.trim();
    if (title === '') {
        deleteTask(currentDetailTaskId);
        closeModal();
        return;
    }

    const task = tasks.find(task => task.id === currentDetailTaskId);
    if (task) {
        task.title = title;
        task.description = detailDescription.value.trim();
        task.createdDate = detailCreatedDate.value;
        task.startDate = detailStartDate.value;
        task.dueDate = detailDueDate.value;
        task.priority = detailPriority.value;
        saveTasksToLocalStorage();
        renderTasks();
    }

    closeModal();
}

// 关闭模态框
function closeModal() {
    const modalContent = document.querySelector('.modal-content');
    modalContent.classList.add('modal-close-animation');
    
    // 使用requestAnimationFrame优化动画性能
    requestAnimationFrame(() => {
        setTimeout(() => {
            taskDetailModal.style.display = 'none';
            modalContent.classList.remove('modal-close-animation');
            currentDetailTaskId = null;
        }, 300); // 减少动画时间以提高响应速度
    });
}

// 清除已完成任务
function clearCompletedTasks() {
    tasks = tasks.filter(task => !task.completed);
    saveTasksToLocalStorage();
    renderTasks();
    updateRemainingCount();
    
    // 更新Service Worker的任务数据
    updateServiceWorkerTasks();
}

// 更新剩余任务数量
function updateRemainingCount() {
    const count = tasks.filter(task => !task.completed).length;
    remainingCount.textContent = count;
}

// 计算任务紧急程度
function getTaskUrgency(task) {
    // 如果任务已完成，返回'completed'
    if (task.completed) {
        return 'completed';
    }
    
    const now = new Date(); // 获取当前设备的实际时间
    
    // 如果有截止日期
    if (task.dueDate) {
        try {
            const dueDate = new Date(task.dueDate);
            
            // 检查截止日期是否有效
            if (isNaN(dueDate.getTime())) {
                console.warn('无效的截止日期:', task.dueDate);
            } else {
                // 使用当前时间直接比较
                if (now > dueDate) {
                    return 'overdue'; // 如果当前时间已经超过截止日期，返回'overdue'
                }
                
                // 计算距离截止日期的毫秒数
                const timeDiff = dueDate.getTime() - now.getTime();
                const daysUntilDue = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
                
                // 如果距离截止日期不足三天，返回'urgent'
                if (daysUntilDue <= 3 && daysUntilDue >= 0) {
                    return 'urgent';
                }
            }
        } catch (error) {
            console.error('处理截止日期时出错:', error, '任务:', task);
        }
    }
    
    // 如果有开始日期
    if (task.startDate) {
        try {
            const startDate = new Date(task.startDate);
            
            // 检查开始日期是否有效
            if (isNaN(startDate.getTime())) {
                console.warn('无效的开始日期:', task.startDate);
            } else {
                // 如果已经到达或超过开始日期，返回'started'
                if (now >= startDate) {
                    return 'started';
                }
            }
        } catch (error) {
            console.error('处理开始日期时出错:', error, '任务:', task);
        }
    }
    
    // 默认返回'normal'
    return 'normal';
}

// 根据筛选条件渲染任务
function renderTasks() {
    // 使用DocumentFragment优化DOM操作性能
    const fragment = document.createDocumentFragment();
    
    let filteredTasks = [];
    
    switch (currentFilter) {
        case 'active':
            filteredTasks = tasks.filter(task => !task.completed);
            break;
        case 'completed':
            filteredTasks = tasks.filter(task => task.completed);
            break;
        default:
            filteredTasks = [...tasks];
    }
    
    // 清空任务列表
    tasksList.innerHTML = '';
    
    // 使用requestAnimationFrame优化渲染性能
    requestAnimationFrame(() => {
        if (filteredTasks.length === 0) {
            const emptyMessage = document.createElement('li');
            emptyMessage.className = 'task-item empty-message';
            emptyMessage.textContent = currentFilter === 'completed' ? '没有已完成的任务' : 
                                      currentFilter === 'active' ? '没有待办任务' : '没有任务';
            tasksList.appendChild(emptyMessage);
            return;
        }
    
    filteredTasks.forEach(task => {
        const taskItem = document.createElement('li');
        taskItem.className = `task-item ${task.completed ? 'task-completed' : ''}`;
        taskItem.dataset.id = task.id;
        
        if (editingTaskId === task.id) {
            // 编辑模式
            const editInput = document.createElement('input');
            editInput.type = 'text';
            editInput.className = 'edit-task-input';
            editInput.value = task.title;
            editInput.autofocus = true;
            
            editInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    saveEditTask(task.id, editInput.value);
                }
            });
            
            editInput.addEventListener('blur', () => {
                saveEditTask(task.id, editInput.value);
            });
            
            taskItem.appendChild(editInput);
            setTimeout(() => editInput.focus(), 0);
        } else {
            // 显示模式
            // 创建任务状态复选框
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'task-checkbox';
            checkbox.checked = task.completed;
            
            // 添加紧急程度标识
            const urgency = getTaskUrgency(task);
            checkbox.classList.add(`urgency-${urgency}`);
            
            // 创建任务内容容器
            const taskContent = document.createElement('div');
            taskContent.className = 'task-content';
            
            // 添加过期提示
            if (urgency === 'overdue') {
                const overdueIndicator = document.createElement('span');
                overdueIndicator.className = 'overdue-indicator';
                overdueIndicator.textContent = '已过期';
                taskItem.classList.add('task-overdue');
                taskContent.appendChild(overdueIndicator);
            }
            
            checkbox.addEventListener('change', () => toggleTaskStatus(task.id));
            
            const taskTitle = document.createElement('div');
            taskTitle.className = 'task-title';
            taskTitle.textContent = task.title;
            taskTitle.title = task.title; // 添加title属性，鼠标悬停时显示完整标题
            taskTitle.addEventListener('click', () => openTaskDetail(task.id)); // 点击标题打开详情
            
            const taskDetails = document.createElement('div');
            taskDetails.className = 'task-details';
            
            if (task.createdDate) {
                const createdDate = document.createElement('div');
                createdDate.className = 'task-created-date';
                createdDate.innerHTML = `<i class="fas fa-calendar-plus"></i> 创建: ${formatDate(task.createdDate)}`;
                taskDetails.appendChild(createdDate);
            }
            
            if (task.startDate) {
                const startDate = document.createElement('div');
                startDate.className = 'task-start-date';
                startDate.innerHTML = `<i class="fas fa-play"></i> 开始: ${formatDate(task.startDate)}`;
                taskDetails.appendChild(startDate);
            }
            
            if (task.dueDate) {
                const dueDate = document.createElement('div');
                dueDate.className = 'task-due-date';
                dueDate.innerHTML = `<i class="far fa-calendar-alt"></i> 截止: ${formatDate(task.dueDate)}`;
                taskDetails.appendChild(dueDate);
            }
            
            const priority = document.createElement('div');
            priority.className = 'task-priority';
            priority.innerHTML = `<span class="priority-indicator priority-${task.priority}"></span> ${getPriorityText(task.priority)}`;
            taskDetails.appendChild(priority);
            
            taskContent.appendChild(taskTitle);
            taskContent.appendChild(taskDetails);
            
            const taskActions = document.createElement('div');
            taskActions.className = 'task-actions';
            
            const detailBtn = document.createElement('button');
            detailBtn.className = 'detail-btn';
            detailBtn.innerHTML = '<i class="fas fa-info-circle"></i>';
            detailBtn.title = '查看详情';
            detailBtn.addEventListener('click', () => openTaskDetail(task.id));
            
            const editBtn = document.createElement('button');
            editBtn.className = 'edit-btn';
            editBtn.innerHTML = '<i class="fas fa-edit"></i>';
            editBtn.title = '编辑';
            editBtn.addEventListener('click', () => startEditTask(task.id));
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'delete-btn';
            deleteBtn.innerHTML = '<i class="fas fa-trash-alt"></i>';
            deleteBtn.title = '删除';
            deleteBtn.addEventListener('click', () => showDeleteConfirmation(task.id));
            
            taskActions.appendChild(detailBtn);
            taskActions.appendChild(editBtn);
            taskActions.appendChild(deleteBtn);
            
            taskItem.appendChild(checkbox);
            taskItem.appendChild(taskContent);
            taskItem.appendChild(taskActions);
        }
        
        fragment.appendChild(taskItem);
    });
    
    // 一次性添加所有任务到DOM
    tasksList.appendChild(fragment);
    });
    
    updateRemainingCount();
}

// 格式化日期
function formatDate(dateString) {
    if (!dateString) return '';
    
    try {
        const date = new Date(dateString);
        
        // 检查日期是否有效
        if (isNaN(date.getTime())) {
            return '无效日期';
        }
        
        // 格式化为年月日时，例如：2023年9月14日 15:30
        const options = { 
            year: 'numeric', 
            month: 'numeric', 
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric'
        };
        return date.toLocaleString('zh-CN', options);
    } catch (error) {
        console.error('日期格式化错误:', error, '原始日期字符串:', dateString);
        return '日期格式错误';
    }
}

// 获取优先级文本
function getPriorityText(priority) {
    switch (priority) {
        case 'high': return '高';
        case 'medium': return '中';
        case 'low': return '低';
        default: return '中';
    }
}

// 导出数据功能
function exportData() {
    // 添加确认步骤
    const taskCount = tasks.length;
    const completedCount = tasks.filter(task => task.completed).length;
    const pendingCount = taskCount - completedCount;
    
    const confirmMessage = `确定要导出数据吗？\n\n当前数据统计：\n• 总任务数：${taskCount}\n• 已完成：${completedCount}\n• 待完成：${pendingCount}\n\n导出的文件将包含所有任务的详细信息。`;
    
    if (!confirm(confirmMessage)) {
        return; // 用户取消导出
    }
    
    // 创建一个包含所有任务的JSON文件
    const dataStr = JSON.stringify(tasks, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    // 创建一个下载链接
    const exportFileDefaultName = `待办事项_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.style.display = 'none';
    
    // 添加到文档并触发点击
    document.body.appendChild(linkElement);
    linkElement.click();
    
    // 清理DOM
    document.body.removeChild(linkElement);
    
    // 显示导出成功提示
    alert('数据导出成功！');
}

// 导入数据功能
function importData() {
    // 创建文件输入元素
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json';
    fileInput.style.display = 'none';
    
    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const importedTasks = JSON.parse(e.target.result);
                
                // 确认是否要替换当前数据
                if (confirm('是否要导入这些数据？这将替换当前所有任务数据。')) {
                    tasks = importedTasks;
                    saveTasksToLocalStorage();
                    renderTasks();
                    updateRemainingCount();
                    alert('数据导入成功！');
                }
            } catch (error) {
                alert('导入失败：无效的JSON文件格式');
                console.error('导入错误:', error);
            }
        };
        reader.readAsText(file);
    });
    
    // 添加到文档并触发点击
    document.body.appendChild(fileInput);
    fileInput.click();
    
    // 清理DOM
    setTimeout(() => {
        document.body.removeChild(fileInput);
    }, 1000);
}

// 初始化应用
// 通知相关函数

// 初始化通知功能
async function initNotifications() {
    // 注册Service Worker
    if ('serviceWorker' in navigator) {
        try {
            serviceWorkerRegistration = await navigator.serviceWorker.register('./sw.js');
            console.log('Service Worker注册成功');
            
            // 监听来自Service Worker的消息
            navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
            
            // 等待Service Worker激活
            await serviceWorkerRegistration.ready;
            
            // 发送初始任务数据到Service Worker
            setTimeout(() => {
                updateServiceWorkerTasks();
                updateServiceWorkerSettings();
            }, 1000);
            
        } catch (error) {
            console.error('Service Worker注册失败:', error);
        }
    } else {
        console.warn('浏览器不支持Service Worker');
    }
    
    // 加载通知设置
    loadNotificationSettings();
    
    // 检查通知权限状态
    updatePermissionStatus();
    
    // 开始定期检查通知（作为备用机制）
    startNotificationCheck();
}

// 打开通知设置模态框
function openNotificationSettings() {
    updatePermissionStatus();
    loadNotificationSettingsToUI();
    notificationModal.style.display = 'block';
}

// 关闭通知设置模态框
function closeNotificationSettings() {
    notificationModal.style.display = 'none';
}

// 更新权限状态显示
function updatePermissionStatus() {
    if (!('Notification' in window)) {
        permissionStatus.textContent = '此浏览器不支持通知功能';
        permissionStatus.className = 'permission-denied';
        requestPermissionBtn.style.display = 'none';
        testNotificationBtn.style.display = 'none';
        return;
    }
    
    const permission = Notification.permission;
    switch (permission) {
        case 'granted':
            permissionStatus.textContent = '通知权限已授予';
            permissionStatus.className = 'permission-granted';
            requestPermissionBtn.style.display = 'none';
            testNotificationBtn.style.display = 'inline-block';
            break;
        case 'denied':
            permissionStatus.textContent = '通知权限被拒绝，请在浏览器设置中手动启用';
            permissionStatus.className = 'permission-denied';
            requestPermissionBtn.style.display = 'none';
            testNotificationBtn.style.display = 'none';
            break;
        case 'default':
            permissionStatus.textContent = '需要授权通知权限';
            permissionStatus.className = 'permission-default';
            requestPermissionBtn.style.display = 'inline-block';
            testNotificationBtn.style.display = 'none';
            break;
    }
}

// 请求通知权限
async function requestNotificationPermission() {
    if (!('Notification' in window)) {
        alert('此浏览器不支持通知功能');
        return;
    }
    
    try {
        const permission = await Notification.requestPermission();
        updatePermissionStatus();
        
        if (permission === 'granted') {
            console.log('通知权限已授权');
            // 发送测试通知确认权限授权成功
            setTimeout(() => {
                new Notification('待办事项提醒', {
                    body: '通知权限已成功授权！您将收到任务提醒。',
                    icon: '/favicon.ico',
                    tag: 'permission-granted'
                });
            }, 500);
        }
    } catch (error) {
        console.error('请求通知权限失败:', error);
    }
}

// 加载通知设置到UI
function loadNotificationSettingsToUI() {
    const settings = notificationSettings;
    
    // 开始提醒设置
    startOneDayCheckbox.checked = settings.beforeStart.includes(24 * 60 * 60 * 1000);
    
    // 截止提醒设置
    dueThreeDaysCheckbox.checked = settings.beforeDue.includes(3 * 24 * 60 * 60 * 1000);
    dueOneDayCheckbox.checked = settings.beforeDue.includes(24 * 60 * 60 * 1000);
    dueTwoHoursCheckbox.checked = settings.beforeDue.includes(2 * 60 * 60 * 1000);
    
    // 检查自定义设置
    const customStartTimes = settings.beforeStart.filter(time => time !== 24 * 60 * 60 * 1000);
    const customDueTimes = settings.beforeDue.filter(time => 
        time !== 3 * 24 * 60 * 60 * 1000 && 
        time !== 24 * 60 * 60 * 1000 && 
        time !== 2 * 60 * 60 * 1000
    );
    
    if (customStartTimes.length > 0) {
        startCustomCheckbox.checked = true;
        startCustomHours.disabled = false;
        startCustomHours.value = Math.round(customStartTimes[0] / (60 * 60 * 1000));
    } else {
        startCustomCheckbox.checked = false;
        startCustomHours.disabled = true;
    }
    
    if (customDueTimes.length > 0) {
        dueCustomCheckbox.checked = true;
        dueCustomHours.disabled = false;
        dueCustomHours.value = Math.round(customDueTimes[0] / (60 * 60 * 1000));
    } else {
        dueCustomCheckbox.checked = false;
        dueCustomHours.disabled = true;
    }
}

// 保存通知设置
function saveNotificationSettings() {
    const newSettings = {
        beforeStart: [],
        beforeDue: []
    };
    
    // 开始提醒
    if (startOneDayCheckbox.checked) {
        newSettings.beforeStart.push(24 * 60 * 60 * 1000);
    }
    if (startCustomCheckbox.checked) {
        const hours = parseInt(startCustomHours.value) || 24;
        newSettings.beforeStart.push(hours * 60 * 60 * 1000);
    }
    
    // 截止提醒
    if (dueThreeDaysCheckbox.checked) {
        newSettings.beforeDue.push(3 * 24 * 60 * 60 * 1000);
    }
    if (dueOneDayCheckbox.checked) {
        newSettings.beforeDue.push(24 * 60 * 60 * 1000);
    }
    if (dueTwoHoursCheckbox.checked) {
        newSettings.beforeDue.push(2 * 60 * 60 * 1000);
    }
    if (dueCustomCheckbox.checked) {
        const hours = parseInt(dueCustomHours.value) || 12;
        newSettings.beforeDue.push(hours * 60 * 60 * 1000);
    }
    
    notificationSettings = newSettings;
    localStorage.setItem('notificationSettings', JSON.stringify(notificationSettings));
    
    // 更新Service Worker的通知设置
    updateServiceWorkerSettings();
    
    // 强制立即检查通知
    forceNotificationCheck();
    
    closeNotificationSettings();
    
    // 显示保存成功提示
    if (Notification.permission === 'granted') {
        new Notification('设置已保存', {
            body: '通知设置已成功保存',
            icon: '/favicon.ico'
        });
    }
}

// 加载通知设置
function loadNotificationSettings() {
    const saved = localStorage.getItem('notificationSettings');
    if (saved) {
        try {
            notificationSettings = JSON.parse(saved);
        } catch (error) {
            console.error('加载通知设置失败:', error);
        }
    }
    
    // 同步设置到Service Worker
    updateServiceWorkerSettings();
}

// 开始通知检查
function startNotificationCheck() {
    if (notificationCheckInterval) {
        clearInterval(notificationCheckInterval);
    }
    console.log('启动通知检查，每分钟检查一次');
    // 每分钟检查一次
    notificationCheckInterval = setInterval(checkNotifications, 60000);
    // 立即检查一次
    checkNotifications();
}

// 检查并发送通知
function checkNotifications() {
    if (Notification.permission !== 'granted') {
        console.log('通知权限未授权，跳过检查');
        return;
    }
    
    const now = new Date();
    const sentNotifications = JSON.parse(localStorage.getItem('sentNotifications') || '[]');
    
    console.log(`开始检查通知，当前时间: ${now.toLocaleString()}, 任务数量: ${tasks.length}`);
    
    // 记录最后检查时间
    localStorage.setItem('lastNotificationCheck', now.toISOString());
    
    tasks.forEach(task => {
        if (task.completed) return;
        
        const notifications = getNotificationsForTask(task, now);
        console.log(`任务 "${task.title}" 生成 ${notifications.length} 个通知`);
        
        notifications.forEach(notification => {
            if (shouldSendNotification(notification, now, sentNotifications)) {
                console.log(`发送通知: ${notification.message}`);
                sendNotification(notification);
                sentNotifications.push(notification.id);
            }
        });
    });
    
    // 清理过期的已发送通知记录（保留7天）
    const sevenDaysAgo = now.getTime() - (7 * 24 * 60 * 60 * 1000);
    const cleanedNotifications = sentNotifications.filter(id => {
        const timestamp = parseInt(id.split('-').pop());
        return timestamp > sevenDaysAgo;
    });
    
    localStorage.setItem('sentNotifications', JSON.stringify(cleanedNotifications));
}

// 为任务生成通知
function getNotificationsForTask(task, now) {
    const notifications = [];
    
    // 开始时间通知
    if (task.startDate) {
        const startDate = new Date(task.startDate);
        notificationSettings.beforeStart.forEach(beforeTime => {
            const notificationTime = new Date(startDate.getTime() - beforeTime);
            notifications.push({
                id: `${task.id}-start-${beforeTime}-${notificationTime.getTime()}`,
                taskId: task.id,
                taskTitle: task.title,
                type: 'start',
                time: notificationTime,
                message: `任务即将开始: ${task.title}`,
                beforeTime: beforeTime
            });
        });
    }
    
    // 截止时间通知
    if (task.dueDate) {
        const dueDate = new Date(task.dueDate);
        notificationSettings.beforeDue.forEach(beforeTime => {
            const notificationTime = new Date(dueDate.getTime() - beforeTime);
            notifications.push({
                id: `${task.id}-due-${beforeTime}-${notificationTime.getTime()}`,
                taskId: task.id,
                taskTitle: task.title,
                type: 'due',
                time: notificationTime,
                message: `任务即将到期: ${task.title}`,
                beforeTime: beforeTime
            });
        });
    }
    
    return notifications;
}

// 检查是否应该发送通知
function shouldSendNotification(notification, now, sentNotifications) {
    // 检查是否已发送
    if (sentNotifications.includes(notification.id)) {
        return false;
    }
    
    // 检查时间是否到达（允许5分钟误差）
    const timeDiff = notification.time.getTime() - now.getTime();
    return timeDiff <= 5 * 60 * 1000 && timeDiff >= -5 * 60 * 1000;
}

// 发送通知
function sendNotification(notification) {
    if (Notification.permission !== 'granted') {
        return;
    }
    
    const options = {
        body: notification.message,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: notification.id,
        requireInteraction: true,
        data: {
            taskId: notification.taskId,
            type: notification.type
        }
    };
    
    const notif = new Notification(`待办提醒 - ${notification.taskTitle}`, options);
    
    // 点击通知时聚焦到应用
    notif.onclick = function() {
        window.focus();
        this.close();
    };
    
    // 5秒后自动关闭
    setTimeout(() => {
        notif.close();
    }, 5000);
}

// 发送测试通知
function sendTestNotification() {
    if (Notification.permission !== 'granted') {
        alert('通知权限未授予，无法发送测试通知');
        return;
    }
    
    const options = {
        body: '这是一个测试通知，用于验证通知功能是否正常工作。',
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: 'test-notification',
        requireInteraction: true,
        data: {
            type: 'test'
        }
    };
    
    const notif = new Notification('待办事项 - 测试通知', options);
    
    // 点击通知时聚焦到应用
    notif.onclick = function() {
        window.focus();
        this.close();
    };
    
    // 5秒后自动关闭
    setTimeout(() => {
        notif.close();
    }, 5000);
    
    console.log('测试通知已发送');
}

// 处理来自Service Worker的消息
function handleServiceWorkerMessage(event) {
    if (event.data && event.data.type === 'NOTIFICATION_CLICKED') {
        // 处理通知点击
        const taskId = event.data.taskId;
        console.log('通知被点击，任务ID:', taskId);
        
        // 查找并高亮显示任务
        const taskElement = document.querySelector(`[data-id="${taskId}"]`);
        if (taskElement) {
            taskElement.scrollIntoView({ behavior: 'smooth' });
            taskElement.classList.add('highlighted');
            setTimeout(() => taskElement.classList.remove('highlighted'), 3000);
            
            // 如果任务不在当前筛选视图中，切换到显示该任务的视图
            const task = tasks.find(t => t.id == taskId);
            if (task) {
                if (task.completed && currentFilter !== 'completed' && currentFilter !== 'all') {
                    setFilter('completed');
                } else if (!task.completed && currentFilter === 'completed') {
                    setFilter('active');
                }
                
                // 打开任务详情
                setTimeout(() => openTaskDetail(taskId), 500);
            }
        }
    } else if (event.data && event.data.type === 'REQUEST_TASKS') {
        // Service Worker请求当前任务数据
        sendTasksToServiceWorker();
    }
}

// 设置筛选器
function setFilter(filter) {
    currentFilter = filter;
    
    // 更新按钮状态
    filterBtns.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.filter === filter) {
            btn.classList.add('active');
        }
    });
    
    renderTasks();
    updateRemainingCount();
}

// 发送当前任务到Service Worker
function sendTasksToServiceWorker() {
    if (serviceWorkerRegistration && serviceWorkerRegistration.active) {
        serviceWorkerRegistration.active.postMessage({
            type: 'TASKS_RESPONSE',
            tasks: tasks
        });
    }
}

// 更新Service Worker的任务数据
function updateServiceWorkerTasks() {
    if (serviceWorkerRegistration && serviceWorkerRegistration.active) {
        serviceWorkerRegistration.active.postMessage({
            type: 'UPDATE_TASKS',
            tasks: tasks
        });
    }
}

// 更新Service Worker的通知设置
function updateServiceWorkerSettings() {
    if (serviceWorkerRegistration && serviceWorkerRegistration.active) {
        serviceWorkerRegistration.active.postMessage({
            type: 'UPDATE_NOTIFICATION_SETTINGS',
            settings: notificationSettings
        });
    }
}

// 强制刷新Service Worker的数据
function refreshServiceWorkerData() {
    updateServiceWorkerTasks();
    updateServiceWorkerSettings();
}

// 强制立即检查通知
function forceNotificationCheck() {
    if (serviceWorkerRegistration && serviceWorkerRegistration.active) {
        serviceWorkerRegistration.active.postMessage({
            type: 'CHECK_NOTIFICATIONS_NOW'
        });
    }
}









document.addEventListener('DOMContentLoaded', () => {
    initApp();
    initNotifications();
    initPWAInstall();
});

// PWA安装功能
function initPWAInstall() {
    // 监听beforeinstallprompt事件
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        
        // 如果用户之前没有看过安装提示，则显示
        if (!installPromptShown) {
            showInstallPrompt();
        }
    });
    
    // 监听appinstalled事件
    window.addEventListener('appinstalled', () => {
        console.log('PWA已安装');
        hideInstallPrompt();
        localStorage.setItem('installPromptShown', 'true');
        deferredPrompt = null;
    });
}

function showInstallPrompt() {
    // 创建安装提示横幅
    const installBanner = document.createElement('div');
    installBanner.id = 'install-banner';
    installBanner.innerHTML = `
        <div class="install-banner-content">
            <div class="install-banner-text">
                <i class="fas fa-mobile-alt"></i>
                <span>将此应用添加到主屏幕，获得更好的使用体验！</span>
            </div>
            <div class="install-banner-actions">
                <button id="install-app-btn" class="install-btn">
                    <i class="fas fa-download"></i> 安装
                </button>
                <button id="dismiss-install-btn" class="dismiss-btn">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        </div>
    `;
    
    // 添加样式
    const style = document.createElement('style');
    style.textContent = `
        #install-banner {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            background: linear-gradient(135deg, #007bff, #0056b3);
            color: white;
            padding: 12px 16px;
            z-index: 10000;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
            transform: translateY(-100%);
            transition: transform 0.3s ease;
        }
        
        #install-banner.show {
            transform: translateY(0);
        }
        
        .install-banner-content {
            display: flex;
            align-items: center;
            justify-content: space-between;
            max-width: 1200px;
            margin: 0 auto;
            gap: 16px;
        }
        
        .install-banner-text {
            display: flex;
            align-items: center;
            gap: 12px;
            flex: 1;
        }
        
        .install-banner-text i {
            font-size: 1.2rem;
        }
        
        .install-banner-text span {
            font-size: 0.9rem;
            font-weight: 500;
        }
        
        .install-banner-actions {
            display: flex;
            gap: 8px;
        }
        
        .install-btn, .dismiss-btn {
            padding: 8px 16px;
            border: none;
            border-radius: 6px;
            cursor: pointer;
            font-size: 0.85rem;
            font-weight: 500;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            gap: 6px;
        }
        
        .install-btn {
            background: rgba(255, 255, 255, 0.2);
            color: white;
            border: 1px solid rgba(255, 255, 255, 0.3);
        }
        
        .install-btn:hover {
            background: rgba(255, 255, 255, 0.3);
        }
        
        .dismiss-btn {
            background: transparent;
            color: rgba(255, 255, 255, 0.8);
            padding: 8px;
            min-width: auto;
        }
        
        .dismiss-btn:hover {
            background: rgba(255, 255, 255, 0.1);
            color: white;
        }
        
        @media (max-width: 768px) {
            .install-banner-content {
                flex-direction: column;
                gap: 12px;
                text-align: center;
            }
            
            .install-banner-text span {
                font-size: 0.85rem;
            }
            
            .install-banner-actions {
                justify-content: center;
            }
        }
        
        @media (max-width: 480px) {
            #install-banner {
                padding: 10px 12px;
            }
            
            .install-banner-text span {
                font-size: 0.8rem;
            }
            
            .install-btn {
                padding: 6px 12px;
                font-size: 0.8rem;
            }
        }
    `;
    
    document.head.appendChild(style);
    document.body.appendChild(installBanner);
    
    // 显示动画
    setTimeout(() => {
        installBanner.classList.add('show');
    }, 100);
    
    // 绑定事件
    document.getElementById('install-app-btn').addEventListener('click', installApp);
    document.getElementById('dismiss-install-btn').addEventListener('click', dismissInstallPrompt);
    
    // 5秒后自动隐藏（如果用户没有操作）
    setTimeout(() => {
        if (document.getElementById('install-banner')) {
            dismissInstallPrompt();
        }
    }, 8000);
}

function hideInstallPrompt() {
    const banner = document.getElementById('install-banner');
    if (banner) {
        banner.remove();
    }
}

async function installApp() {
    if (!deferredPrompt) {
        // 如果没有安装提示，显示手动添加指导
        showManualInstallGuide();
        return;
    }
    
    try {
        // 显示安装提示
        deferredPrompt.prompt();
        
        // 等待用户响应
        const { outcome } = await deferredPrompt.userChoice;
        
        if (outcome === 'accepted') {
            console.log('用户接受了安装提示');
        } else {
            console.log('用户拒绝了安装提示');
        }
        
        // 清理
        deferredPrompt = null;
        hideInstallPrompt();
        localStorage.setItem('installPromptShown', 'true');
    } catch (error) {
        console.error('安装过程中出错:', error);
        showManualInstallGuide();
    }
}

function dismissInstallPrompt() {
    hideInstallPrompt();
    localStorage.setItem('installPromptShown', 'true');
}

function showManualInstallGuide() {
    // 创建手动安装指导模态框
    const modal = document.createElement('div');
    modal.id = 'manual-install-modal';
    modal.innerHTML = `
        <div class="manual-install-overlay">
            <div class="manual-install-content">
                <div class="manual-install-header">
                    <h3><i class="fas fa-mobile-alt"></i> 添加到主屏幕</h3>
                    <button class="close-manual-install">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="manual-install-body">
                    <div class="install-step">
                        <h4><i class="fab fa-chrome"></i> Chrome浏览器 (Android)</h4>
                        <ol>
                            <li>点击浏览器右上角的菜单按钮 (⋮)</li>
                            <li>选择"添加到主屏幕"或"安装应用"</li>
                            <li>确认安装，应用图标将出现在主屏幕上</li>
                        </ol>
                    </div>
                    <div class="install-step">
                        <h4><i class="fab fa-safari"></i> Safari浏览器 (iOS)</h4>
                        <ol>
                            <li>点击底部的分享按钮 <i class="fas fa-share"></i></li>
                            <li>向下滚动找到"添加到主屏幕"</li>
                            <li>点击"添加"，应用将添加到主屏幕</li>
                        </ol>
                    </div>
                    <div class="install-step">
                        <h4><i class="fas fa-desktop"></i> 桌面浏览器</h4>
                        <ol>
                            <li>在地址栏右侧查找安装图标 <i class="fas fa-plus"></i></li>
                            <li>点击安装图标并确认</li>
                            <li>或使用浏览器菜单中的"安装应用"选项</li>
                        </ol>
                    </div>
                    <div class="install-benefits">
                        <h4><i class="fas fa-star"></i> 安装后的优势</h4>
                        <ul>
                            <li>✓ 快速启动，无需打开浏览器</li>
                            <li>✓ 全屏体验，更像原生应用</li>
                            <li>✓ 离线访问，数据本地保存</li>
                            <li>✓ 更好的通知支持</li>
                        </ul>
                    </div>
                </div>
                <div class="manual-install-footer">
                    <button class="close-manual-install-btn">我知道了</button>
                </div>
            </div>
        </div>
    `;
    
    // 添加样式
    const style = document.createElement('style');
    style.textContent = `
        #manual-install-modal {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            z-index: 10001;
        }
        
        .manual-install-overlay {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        
        .manual-install-content {
            background: var(--container-bg, #ffffff);
            border-radius: 12px;
            max-width: 600px;
            width: 100%;
            max-height: 90vh;
            overflow-y: auto;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
            color: var(--text-color, #333);
        }
        
        .manual-install-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 20px 24px 16px;
            border-bottom: 1px solid var(--border-color, #e0e0e0);
        }
        
        .manual-install-header h3 {
            margin: 0;
            display: flex;
            align-items: center;
            gap: 10px;
            color: var(--text-color, #333);
        }
        
        .close-manual-install {
            background: none;
            border: none;
            font-size: 1.2rem;
            cursor: pointer;
            color: var(--text-color, #666);
            padding: 4px;
            border-radius: 4px;
        }
        
        .close-manual-install:hover {
            background: var(--hover-bg, #f0f0f0);
        }
        
        .manual-install-body {
            padding: 20px 24px;
        }
        
        .install-step {
            margin-bottom: 24px;
        }
        
        .install-step h4 {
            margin: 0 0 12px 0;
            display: flex;
            align-items: center;
            gap: 8px;
            color: var(--primary-color, #007bff);
        }
        
        .install-step ol, .install-step ul {
            margin: 8px 0;
            padding-left: 20px;
        }
        
        .install-step li {
            margin-bottom: 6px;
            line-height: 1.5;
        }
        
        .install-benefits {
            background: var(--task-item-bg, #f8f9fa);
            padding: 16px;
            border-radius: 8px;
            margin-top: 20px;
        }
        
        .install-benefits h4 {
            margin: 0 0 12px 0;
            color: var(--success-color, #28a745);
        }
        
        .install-benefits ul {
            list-style: none;
            padding: 0;
            margin: 0;
        }
        
        .install-benefits li {
            margin-bottom: 8px;
            color: var(--text-color, #333);
        }
        
        .manual-install-footer {
            padding: 16px 24px 20px;
            border-top: 1px solid var(--border-color, #e0e0e0);
            text-align: center;
        }
        
        .close-manual-install-btn {
            background: var(--btn-primary-bg, #007bff);
            color: white;
            border: none;
            padding: 10px 24px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 0.9rem;
            font-weight: 500;
        }
        
        .close-manual-install-btn:hover {
            background: var(--btn-primary-hover, #0056b3);
        }
        
        @media (max-width: 768px) {
            .manual-install-content {
                margin: 10px;
                max-height: 95vh;
            }
            
            .manual-install-header,
            .manual-install-body,
            .manual-install-footer {
                padding-left: 16px;
                padding-right: 16px;
            }
        }
    `;
    
    document.head.appendChild(style);
    document.body.appendChild(modal);
    
    // 绑定关闭事件
    const closeButtons = modal.querySelectorAll('.close-manual-install, .close-manual-install-btn');
    closeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            modal.remove();
        });
    });
    
    // 点击遮罩关闭
    modal.querySelector('.manual-install-overlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
            modal.remove();
        }
    });
}