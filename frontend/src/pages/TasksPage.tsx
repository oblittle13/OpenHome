import { useState, useEffect, useDeferredValue } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHousehold } from '@/contexts/HouseholdContext'
import { taskService } from '@/services/taskService'
import { format } from 'date-fns'
import type { Task } from '@/types'
import toast from 'react-hot-toast'
import styles from './TasksPage.module.css'

const STATUS_LABELS: Record<string, string> = { backlog: 'Backlog', todo: 'To Do', in_progress: 'In Progress', blocked: 'Blocked', done: 'Done', canceled: 'Canceled' }
const STATUS_COLORS: Record<string, string> = { backlog: 'var(--color-status-backlog)', todo: 'var(--color-status-todo)', in_progress: 'var(--color-status-in-progress)', blocked: 'var(--color-status-blocked)', done: 'var(--color-status-done)', canceled: 'var(--color-status-canceled)' }

export function TasksPage() {
  const { currentHousehold, members } = useHousehold()
  const navigate = useNavigate()
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const canEdit = currentHousehold?.current_user_role !== 'viewer'

  useEffect(() => {
    if (!currentHousehold) {
      setTasks([])
      setIsLoading(false)
      return
    }
    const fetchTasks = async () => {
      setIsLoading(true)
      try {
        const data = await taskService.getAll({ household: currentHousehold.id, status: statusFilter || undefined, priority: priorityFilter || undefined, assigned_to: assigneeFilter ? parseInt(assigneeFilter) : undefined, search: deferredSearch || undefined })
        setTasks(data.results)
      } catch {
        setTasks([])
        toast.error('Failed to load tasks')
      } finally {
        setIsLoading(false)
      }
    }
    fetchTasks()
  }, [currentHousehold, statusFilter, priorityFilter, assigneeFilter, deferredSearch])

  const handleComplete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      const task = await taskService.complete(id)
      setTasks(prev => prev.map(t => t.id === id ? task : t))
      toast.success('Task completed')
    } catch {
      toast.error('Failed to complete task')
    }
  }

  const groupedTasks = tasks.reduce((acc, task) => {
    const status = task.status
    if (!acc[status]) acc[status] = []
    acc[status].push(task)
    return acc
  }, {} as Record<string, Task[]>)

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Tasks</h1>
          <p className={styles.subtitle}>{tasks.length} task{tasks.length !== 1 ? 's' : ''}</p>
        </div>
        {canEdit && <button className={styles.createButton} onClick={() => navigate('/tasks/new')}>+ New Task</button>}
      </div>

      <div className={styles.filters}>
        <input aria-label="Search tasks" type="search" placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)} className={styles.searchInput} />
        <select aria-label="Filter by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={styles.select}>
          <option value="">All Statuses</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="Filter by priority" value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} className={styles.select}>
          <option value="">All Priorities</option>
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
        </select>
        <select aria-label="Filter by assignee" value={assigneeFilter} onChange={e => setAssigneeFilter(e.target.value)} className={styles.select}>
          <option value="">All Assignees</option>
          {members.map(m => <option key={m.user_id} value={m.user_id}>{m.full_name}</option>)}
        </select>
      </div>

      {isLoading ? (
        <div className={styles.loading}>Loading tasks...</div>
      ) : !currentHousehold ? (
        <div className={styles.empty}>
          <p>Create or select a household to manage tasks.</p>
          <button className={styles.createButtonSmall} onClick={() => navigate('/household/settings')}>Household Settings</button>
        </div>
      ) : tasks.length === 0 ? (
        <div className={styles.empty}>
          <p>No tasks match the current filters.</p>
          {canEdit && <button className={styles.createButtonSmall} onClick={() => navigate('/tasks/new')}>+ Create Task</button>}
        </div>
      ) : (
        <div className={styles.columns}>
          {Object.entries(STATUS_LABELS).map(([status, label]) => {
            const statusTasks = groupedTasks[status] || []
            return (
              <div key={status} className={styles.column}>
                <div className={styles.columnHeader} style={{ borderTopColor: STATUS_COLORS[status] }}>
                  <span className={styles.columnTitle}>{label}</span>
                  <span className={styles.columnCount}>{statusTasks.length}</span>
                </div>
                <div className={styles.taskList}>
                  {statusTasks.map(task => (
                    <div
                      key={task.id}
                      className={styles.taskCard}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/tasks/${task.id}`)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          navigate(`/tasks/${task.id}`)
                        }
                      }}
                    >
                      <div className={styles.taskHeader}>
                        <span className={`${styles.priority} ${styles[task.priority]}`} />
                        <span className={styles.taskTitle}>{task.title}</span>
                      </div>
                      <div className={styles.taskMeta}>
                        {task.assigned_to_name && <span className={styles.assignee}>{task.assigned_to_name}</span>}
                        {task.due_date && <span className={`${styles.due} ${task.is_overdue ? styles.overdue : ''}`}>{format(new Date(task.due_date), 'MMM d')}</span>}
                        {task.blocked_by && task.blocked_by.length > 0 && (
                          <span className={styles.blockedBy} title={`Blocked by ${task.blocked_by.length} task${task.blocked_by.length > 1 ? 's' : ''}`}>
                            {task.blocked_by.length} blocker{task.blocked_by.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      {canEdit && !task.is_completed && (
                        <button className={styles.completeBtn} onClick={e => handleComplete(task.id, e)} title="Mark complete" aria-label={`Mark ${task.title} complete`}>✓</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
