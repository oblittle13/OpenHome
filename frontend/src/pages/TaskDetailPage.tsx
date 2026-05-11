import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { taskService } from '@/services/taskService'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import type { Task } from '@/types'
import styles from './TaskDetailPage.module.css'

export function TaskDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [task, setTask] = useState<Awaited<ReturnType<typeof taskService.getById>> | null>(null)
  const [blockerTasks, setBlockerTasks] = useState<Task[]>([])
  const [comments, setComments] = useState<{ id: number; author_name: string; content: string; created_at: string }[]>([])
  const [newComment, setNewComment] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    const fetch = async () => {
      setIsLoading(true)
      try {
        const data = await taskService.getById(parseInt(id))
        setTask(data)
        if (data.blocked_by && data.blocked_by.length > 0) {
          const fetched = await Promise.all(data.blocked_by.map(id => taskService.getById(id)))
          setBlockerTasks(fetched)
        }
      } catch {
        toast.error('Task not found')
        navigate('/tasks')
      } finally {
        setIsLoading(false)
      }
    }
    fetch()
  }, [id, navigate])

  const handleStatusChange = async (newStatus: string) => {
    if (!task) return
    try {
      const updated = await taskService.update(task.id, { status: newStatus as never })
      setTask(updated)
      toast.success(`Status updated to ${newStatus}`)
    } catch {}
  }

  const handleComplete = async () => {
    if (!task) return
    try {
      const updated = await taskService.complete(task.id)
      setTask(updated)
      toast.success('Task completed!')
    } catch {}
  }

  const handleReopen = async () => {
    if (!task) return
    try {
      const updated = await taskService.reopen(task.id)
      setTask(updated)
      toast.success('Task reopened')
    } catch {}
  }

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!task || !newComment.trim()) return
    try {
      const comment = await taskService.addComment(task.id, newComment)
      setComments(prev => [...prev, comment])
      setNewComment('')
      toast.success('Comment added')
    } catch {}
  }

  if (isLoading) return <div className={styles.loading}>Loading...</div>
  if (!task) return <div className={styles.error}>Task not found</div>

  return (
    <div className={styles.page}>
      <button className={styles.backBtn} onClick={() => navigate('/tasks')}>← Back to Tasks</button>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <h1>{task.title}</h1>
          <span className={`${styles.status} ${styles[task.status]}`}>{task.status.replace('_', ' ')}</span>
        </div>
        {task.is_overdue && <div className={styles.overdueWarning}>⚠️ This task is overdue</div>}
      </div>

      <div className={styles.grid}>
        <div className={styles.mainContent}>
          {task.description && (
            <div className={styles.section}>
              <h3>Description</h3>
              <p>{task.description}</p>
            </div>
          )}

          <div className={styles.section}>
            <h3>Comments</h3>
            <form onSubmit={handleAddComment} className={styles.commentForm}>
              <textarea value={newComment} onChange={e => setNewComment(e.target.value)} placeholder="Add a comment..." rows={3} className={styles.textarea} />
              <button type="submit" className={styles.submitBtn} disabled={!newComment.trim()}>Add Comment</button>
            </form>
            {comments.length === 0 && <p className={styles.noComments}>No comments yet</p>}
          </div>
        </div>

        <div className={styles.sidebar}>
          <div className={styles.card}>
            <h3>Actions</h3>
            {task.is_completed ? (
              <button className={styles.actionBtn} onClick={handleReopen}>↩️ Reopen Task</button>
            ) : (
              <button className={`${styles.actionBtn} ${styles.complete}`} onClick={handleComplete}>✓ Complete Task</button>
            )}
            <button className={styles.actionBtn} onClick={() => navigate(`/tasks/${id}/edit`)}>✏️ Edit Task</button>
          </div>

          <div className={styles.card}>
            <h3>Details</h3>
            <div className={styles.detail}><span>Status</span><select value={task.status} onChange={e => handleStatusChange(e.target.value)} className={styles.select}><option value="backlog">Backlog</option><option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="blocked">Blocked</option><option value="done">Done</option><option value="canceled">Canceled</option></select></div>
            <div className={styles.detail}><span>Priority</span><span className={`${styles.priority} ${styles[task.priority]}`}>{task.priority}</span></div>
            {task.assigned_to_name && <div className={styles.detail}><span>Assigned to</span><span>{task.assigned_to_name}</span></div>}
            {task.due_date && <div className={styles.detail}><span>Due</span><span className={task.is_overdue ? styles.overdue : ''}>{format(new Date(task.due_date), 'PPp')}</span></div>}
            {task.created_at && <div className={styles.detail}><span>Created</span><span>{format(new Date(task.created_at), 'PP')}</span></div>}
            {blockerTasks.length > 0 && (
              <div className={styles.detail}><span>Blocked by</span>
                <div className={styles.blockerList}>
                  {blockerTasks.map(b => (
                    <span key={b.id} className={`${styles.blocker} ${styles[b.status]}`} onClick={() => navigate(`/tasks/${b.id}`)}>{b.title}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}