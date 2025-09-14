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

// 初始化应用
function initApp() {
    loadTasksFromLocalStorage();
    renderTasks();
    updateRemainingCount();
    setupEventListeners();
    setupTouchSupport(); // 添加触摸支持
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
    clearCompletedBtn.addEventListener('click', clearCompletedTasks);

    // 模态框事件
    closeModalBtn.addEventListener('click', closeModal);
    saveTaskBtn.addEventListener('click', saveTaskDetails);
    cancelTaskBtn.addEventListener('click', closeModal);

    // 点击模态框外部关闭
    window.addEventListener('click', (e) => {
        if (e.target === taskDetailModal) {
            closeModal();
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
    const formattedDate = today.toISOString().split('T')[0]; // 格式化为YYYY-MM-DD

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
    }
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
        }, 500);
    } else {
        tasks = tasks.filter(task => task.id !== id);
        saveTasksToLocalStorage();
        renderTasks();
        updateRemainingCount();
    }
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
}

// 更新剩余任务数量
function updateRemainingCount() {
    const count = tasks.filter(task => !task.completed).length;
    remainingCount.textContent = count;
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
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'task-checkbox';
            checkbox.checked = task.completed;
            checkbox.addEventListener('change', () => toggleTaskStatus(task.id));
            
            const taskContent = document.createElement('div');
            taskContent.className = 'task-content';
            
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
            deleteBtn.addEventListener('click', () => deleteTask(task.id));
            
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
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN');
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

// 初始化应用
document.addEventListener('DOMContentLoaded', initApp);