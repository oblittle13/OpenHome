import { format, isPast, isToday, isFuture } from 'date-fns';
import type { Task } from '@/types';
import styles from './TaskModal.module.css';

interface TaskModalProps {
  task: Task;
  onClose: () => void;
  onEdit?: (task: Task) => void;
  onComplete?: (taskId: number) => void;
}

const PRIORITY_LABELS: Record<string, string> = {
  low: 'Low Priority',
  medium: 'Medium Priority',
  high: 'High Priority',
  urgent: 'Urgent',
};

const STATUS_LABELS: Record<string, string> = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  blocked: 'Blocked',
  done: 'Done',
  canceled: 'Canceled',
};

export function TaskModal({ task, onClose, onEdit, onComplete }: TaskModalProps) {
  const isOverdue = task.due_date && isPast(new Date(task.due_date)) && !isToday(new Date(task.due_date)) && !task.is_completed;
  const canEdit = isFuture(new Date(task.due_date || 0)) || isToday(new Date(task.due_date || 0)) || !task.due_date;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.header}>
          <h2>Task Details</h2>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.taskHeader}>
            <div className={styles.badges}>
              <span className={`${styles.statusBadge} ${styles[task.status]}`}>
                {STATUS_LABELS[task.status]}
              </span>
              <span className={`${styles.priorityBadge} ${styles[task.priority]}`}>
                {PRIORITY_LABELS[task.priority]}
              </span>
              {isOverdue && <span className={styles.overdueBadge}>Overdue</span>}
              {task.is_completed && <span className={styles.completedBadge}>Completed</span>}
            </div>
            <h3 className={styles.taskTitle}>{task.title}</h3>
            {task.description && (
              <p className={styles.taskDescription}>{task.description}</p>
            )}
          </div>

          <div className={styles.details}>
            {task.due_date && (
              <div className={styles.detailRow}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                <span className={styles.detailLabel}>Due Date</span>
                <span className={`${styles.detailValue} ${isOverdue ? styles.overdue : ''}`}>
                  {format(new Date(task.due_date), 'MMMM d, yyyy')}
                </span>
              </div>
            )}
            {task.assigned_to_name && (
              <div className={styles.detailRow}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span className={styles.detailLabel}>Assigned to</span>
                <span className={styles.detailValue}>{task.assigned_to_name}</span>
              </div>
            )}
            {task.estimated_duration && (
              <div className={styles.detailRow}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
                <span className={styles.detailLabel}>Estimated</span>
                <span className={styles.detailValue}>{task.estimated_duration} min</span>
              </div>
            )}
            {task.household_name && (
              <div className={styles.detailRow}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
                <span className={styles.detailLabel}>Household</span>
                <span className={styles.detailValue}>{task.household_name}</span>
              </div>
            )}
            {(task.tags?.length ?? 0) > 0 && (
              <div className={styles.tagsRow}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z" />
                  <line x1="7" y1="7" x2="7.01" y2="7" />
                </svg>
                <span className={styles.detailLabel}>Tags</span>
                <div className={styles.tags}>
                  {task.tags?.map(tag => (
                    <span key={tag} className={styles.tag}>{tag}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {task.is_recurring_instance && task.recurring_rule && (
            <div className={styles.recurringNote}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
              </svg>
              Part of a recurring task
            </div>
          )}
        </div>

        <div className={styles.footer}>
          <button className={styles.closeFooterBtn} onClick={onClose}>Close</button>
          {onEdit && canEdit && (
            <button className={styles.editBtn} onClick={() => onEdit(task)}>Edit Task</button>
          )}
          {onComplete && !task.is_completed && (
            <button className={styles.completeBtn} onClick={() => onComplete(task.id)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
              </svg>
              Mark Complete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}