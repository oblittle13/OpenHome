import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHousehold } from '@/contexts/HouseholdContext'
import { notificationService } from '@/services/notificationService'
import { taskService } from '@/services/taskService'
import { receiptService } from '@/services/receiptService'
import toast from 'react-hot-toast'
import styles from './SendReminderPage.module.css'

export function SendReminderPage() {
  const { currentHousehold, members } = useHousehold()
  const navigate = useNavigate()
  const [recipients, setRecipients] = useState<number[]>([])
  const [message, setMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [tasks, setTasks] = useState<{ id: number; title: string }[]>([])
  const [receipts, setReceipts] = useState<{ id: number; merchant: string; total_amount: number }[]>([])
  const [relatedTaskId, setRelatedTaskId] = useState<number | undefined>()
  const [relatedReceiptId, setRelatedReceiptId] = useState<number | undefined>()

  useEffect(() => {
    if (!currentHousehold) return
    Promise.all([
      taskService.getAll({ household: currentHousehold.id }).then(res => setTasks(res.results.filter((t: { status: string }) => ['todo', 'in_progress'].includes(t.status)).slice(0, 10))),
      receiptService.getAll({ household: currentHousehold.id }).then(res => setReceipts(res.results.slice(0, 10))),
    ])
  }, [currentHousehold])

  const toggleRecipient = (id: number) => setRecipients(prev => prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || recipients.length === 0 || !message.trim()) return
    setIsLoading(true)
    try {
      const data: { household: number; recipient_ids: number[]; message: string; related_task_id?: number; related_receipt_id?: number } = {
        household: currentHousehold.id,
        recipient_ids: recipients,
        message: message.trim(),
      }
      if (relatedTaskId) data.related_task_id = relatedTaskId
      if (relatedReceiptId) data.related_receipt_id = relatedReceiptId
      console.log('Sending reminder data:', JSON.stringify(data, null, 2))
      await notificationService.sendReminder(data)
      toast.success('Reminder sent!')
      navigate('/notifications')
    } catch (err: unknown) {
      console.error('Reminder error:', err)
      toast.error('Failed to send reminder')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <button className={styles.backBtn} onClick={() => navigate('/notifications')}>← Back</button>
      <h1>Send Reminder</h1>
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.field}>
          <label>Select Recipients</label>
          <div className={styles.memberList}>
            {members.map(m => (
              <label key={m.user_id} className={`${styles.member} ${recipients.includes(m.user_id) ? styles.selected : ''}`}>
                <input type="checkbox" checked={recipients.includes(m.user_id)} onChange={() => toggleRecipient(m.user_id)} className={styles.checkbox} />
                <span className={styles.avatar}>{m.full_name?.[0] || m.username[0]}</span>
                <span>{m.full_name || m.username}</span>
                <span className={styles.role}>{m.role}</span>
              </label>
            ))}
          </div>
        </div>
        <div className={styles.field}>
          <label>Message *</label>
          <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="What do you want to remind them about?" rows={4} required />
        </div>
        <div className={styles.field}>
          <label>Related Task (optional)</label>
          <select value={relatedTaskId ?? ''} onChange={e => setRelatedTaskId(e.target.value ? Number(e.target.value) : undefined)} className={styles.select}>
            <option value="0">-- None --</option>
            {tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </div>
        <div className={styles.field}>
          <label>Related Receipt (optional)</label>
          <select value={relatedReceiptId ?? ''} onChange={e => setRelatedReceiptId(e.target.value ? Number(e.target.value) : undefined)} className={styles.select}>
            <option value="0">-- None --</option>
            {receipts.map(r => <option key={r.id} value={r.id}>{r.merchant} - ${Number(r.total_amount).toFixed(2)}</option>)}
          </select>
        </div>
        <button type="submit" className={styles.submitBtn} disabled={isLoading || recipients.length === 0 || !message.trim()}>
          {isLoading ? 'Sending...' : 'Send Reminder'}
        </button>
      </form>
    </div>
  )
}