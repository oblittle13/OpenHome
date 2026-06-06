import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useHousehold } from '@/contexts/HouseholdContext'
import { taskService } from '@/services/taskService'
import toast from 'react-hot-toast'
import type { Task } from '@/types'
import styles from './TaskCreatePage.module.css'

export function TaskCreatePage() {
  const { id } = useParams()
  const { currentHousehold, members } = useHousehold()
  const navigate = useNavigate()
  const isEditing = Boolean(id)

  const [form, setForm] = useState({
    title: '', description: '', status: 'todo', priority: 'medium',
    due_date: '', assigned_to: '', estimated_duration: '', tags: '',
  })
  const [createRecurring, setCreateRecurring] = useState(false)
  const [recurring, setRecurring] = useState({ frequency: 'monthly', interval: '1', end_date: '' })
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [blockerTasks, setBlockerTasks] = useState<Task[]>([])
  const [blockedBy, setBlockedBy] = useState<number[]>([])
  const canEdit = currentHousehold?.current_user_role !== 'viewer'

  useEffect(() => {
    if (form.status === 'blocked' && currentHousehold) {
      taskService.getAll({ household: currentHousehold.id }).then(res => {
        setBlockerTasks(res.results.filter(t => t.id !== (id ? parseInt(id) : undefined) && t.status !== 'done' && t.status !== 'canceled'))
      })
    }
  }, [form.status, currentHousehold, id])

  useEffect(() => {
    if (isEditing && id) {
      taskService.getById(parseInt(id)).then(task => {
        setForm(f => ({ ...f, title: task.title, description: task.description || '', status: task.status, priority: task.priority, due_date: task.due_date ? task.due_date.slice(0, 16) : '', assigned_to: task.assigned_to ? String(task.assigned_to) : '', estimated_duration: task.estimated_duration ? String(task.estimated_duration) : '', tags: task.tags?.join(', ') || '' }))
        if (task.blocked_by && task.blocked_by.length > 0) setBlockedBy(task.blocked_by)
      }).catch(() => {
        toast.error('Task not found')
        navigate('/tasks')
      })
    }
  }, [isEditing, id, navigate])

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!form.title.trim()) newErrors.title = 'Title is required'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate() || !currentHousehold || !canEdit) return
    setIsLoading(true)
    try {
      const data: Record<string, unknown> = {
        household: currentHousehold.id,
        title: form.title.trim(),
        description: form.description,
        status: form.status,
        priority: form.priority,
        due_date: form.due_date || null,
        assigned_to: form.assigned_to ? parseInt(form.assigned_to) : null,
        blocked_by_ids: form.status === 'blocked' ? blockedBy : [],
        tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean),
      }
      if (form.estimated_duration) data.estimated_duration = parseInt(form.estimated_duration)
      if (createRecurring) {
        data.create_recurring = true
        data.recurring_data = {
          title: form.title.trim(),
          description: form.description,
          frequency: recurring.frequency,
          interval: parseInt(recurring.interval),
          start_date: form.due_date || new Date().toISOString(),
          end_date: recurring.end_date ? `${recurring.end_date}T23:59:00` : null,
          household: currentHousehold.id,
          priority: form.priority,
        }
      }
      if (isEditing) {
        await taskService.update(parseInt(id!), data as Parameters<typeof taskService.update>[1])
        toast.success('Task updated!')
      } else {
        await taskService.create(data as Parameters<typeof taskService.create>[0])
        toast.success('Task created!')
      }
      navigate('/tasks')
    } catch {
      toast.error('Failed to save task')
    } finally {
      setIsLoading(false)
    }
  }

  if (!currentHousehold) {
    return <div className={styles.page}><h1>No household selected</h1><button className={styles.submitBtn} onClick={() => navigate('/household/settings')}>Household Settings</button></div>
  }

  if (!canEdit) {
    return <div className={styles.page}><h1>Read-only access</h1><p className={styles.hint}>Viewers can review tasks but cannot create or edit them.</p><button className={styles.submitBtn} onClick={() => navigate('/tasks')}>Back to Tasks</button></div>
  }

  return (
    <div className={styles.page}>
      <button className={styles.backBtn} onClick={() => navigate('/tasks')}>← Back</button>
      <h1>{isEditing ? 'Edit Task' : 'Create Task'}</h1>
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.field}>
          <label>Title *</label>
          <input type="text" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="Task title" className={errors.title ? styles.inputError : ''} />
          {errors.title && <span className={styles.error}>{errors.title}</span>}
        </div>
        <div className={styles.field}>
          <label>Description</label>
          <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Task description" rows={4} />
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label>Status</label>
            <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
              <option value="backlog">Backlog</option><option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="blocked">Blocked</option><option value="done">Done</option><option value="canceled">Canceled</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Priority</label>
            <select value={form.priority} onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
            </select>
          </div>
        </div>
        {form.status === 'blocked' && (
          <div className={styles.field}>
            <label>Blocked By (select tasks that must complete first)</label>
            <select multiple value={blockedBy.map(String)} onChange={e => setBlockedBy(Array.from(e.target.selectedOptions, o => parseInt(o.value)))} className={styles.multiSelect}>
              {blockerTasks.length === 0 && <option disabled>No available tasks to select</option>}
              {blockerTasks.map(t => <option key={t.id} value={t.id}>{t.title} ({t.status})</option>)}
            </select>
            <small className={styles.hint}>Hold Ctrl/Cmd to select multiple tasks</small>
          </div>
        )}
        <div className={styles.row}>
          <div className={styles.field}>
            <label>Due Date</label>
            <input type="datetime-local" value={form.due_date} onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))} />
          </div>
          <div className={styles.field}>
            <label>Assign To</label>
            <select value={form.assigned_to} onChange={e => setForm(p => ({ ...p, assigned_to: e.target.value }))}>
              <option value="">Unassigned</option>
              {members.map(m => <option key={m.user_id} value={m.user_id}>{m.full_name}</option>)}
            </select>
          </div>
        </div>
        <div className={styles.field}>
          <label>Estimated Duration (minutes)</label>
          <input type="number" value={form.estimated_duration} onChange={e => setForm(p => ({ ...p, estimated_duration: e.target.value }))} placeholder="e.g. 60" min="0" />
        </div>
        <div className={styles.field}>
          <label>Tags</label>
          <input type="text" value={form.tags} onChange={e => setForm(p => ({ ...p, tags: e.target.value }))} placeholder="chores, weekly, outside" />
          <small className={styles.hint}>Separate tags with commas</small>
        </div>
        {!isEditing && (
          <div className={styles.recurringSection}>
            <label className={styles.checkbox}>
              <input type="checkbox" checked={createRecurring} onChange={e => setCreateRecurring(e.target.checked)} />
              Make this a recurring task
            </label>
            {createRecurring && (
              <div className={styles.recurringFields}>
                <div className={styles.row}>
                  <div className={styles.field}>
                    <label>Frequency</label>
                    <select value={recurring.frequency} onChange={e => setRecurring(p => ({ ...p, frequency: e.target.value }))}>
                      <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="custom">Custom</option>
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label>Interval</label>
                    <input type="number" value={recurring.interval} onChange={e => setRecurring(p => ({ ...p, interval: e.target.value }))} min="1" />
                  </div>
                </div>
                <div className={styles.field}>
                  <label>End Date (optional)</label>
                  <input type="date" value={recurring.end_date} onChange={e => setRecurring(p => ({ ...p, end_date: e.target.value }))} />
                </div>
              </div>
            )}
          </div>
        )}
        <button type="submit" className={styles.submitBtn} disabled={isLoading}>
          {isLoading ? 'Saving...' : isEditing ? 'Update Task' : 'Create Task'}
        </button>
      </form>
    </div>
  )
}
