import { useMemo } from 'react';
import { format, isSameDay, isToday } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
import styles from './DayDetailModal.module.css';

interface DayDetailModalProps {
  date: Date;
  events: CalendarEvent[];
  tasks: Task[];
  onClose: () => void;
  onEventClick: (event: CalendarEvent) => void;
  onTaskClick: (task: Task) => void;
  onCreateEvent: () => void;
  canCreate: boolean;
}

export function DayDetailModal({
  date,
  events,
  tasks,
  onClose,
  onEventClick,
  onTaskClick,
  onCreateEvent,
  canCreate,
}: DayDetailModalProps) {
  const dayEvents = useMemo(() => {
    return events.filter(event => {
      const eventStart = new Date(event.start_time);
      const eventEnd = new Date(event.end_time);
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);
      return (
        (eventStart >= dayStart && eventStart <= dayEnd) ||
        (eventEnd >= dayStart && eventEnd <= dayEnd) ||
        (eventStart <= dayStart && eventEnd >= dayEnd)
      );
    });
  }, [events, date]);

  const dayTasks = useMemo(() => {
    return tasks.filter(task => task.due_date && isSameDay(new Date(task.due_date), date));
  }, [tasks, date]);

  const allDayEvents = dayEvents.filter(e => e.is_all_day);
  const timedEvents = dayEvents.filter(e => !e.is_all_day);

  const sortedEvents = useMemo(() => {
    return [...timedEvents].sort((a, b) =>
      new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
    );
  }, [timedEvents]);

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <div className={styles.dayInfo}>
              <span className={styles.dayName}>{format(date, 'EEEE')}</span>
              <span className={`${styles.dayNumber} ${isToday(date) ? styles.todayNumber : ''}`}>
                {format(date, 'MMMM d, yyyy')}
              </span>
            </div>
            <div className={styles.summary}>
              <span className={styles.summaryItem}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                {dayEvents.length} event{dayEvents.length !== 1 ? 's' : ''}
              </span>
              {dayTasks.length > 0 && (
                <span className={styles.summaryItem}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 11l3 3L22 4" />
                    <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                  </svg>
                  {dayTasks.length} task{dayTasks.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>
          <div className={styles.headerActions}>
            {canCreate && (
              <button className={styles.createBtn} onClick={onCreateEvent}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                New Event
              </button>
            )}
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className={styles.content}>
          {allDayEvents.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>All Day</h3>
              <div className={styles.itemsList}>
                {allDayEvents.map(event => (
                  <button
                    key={event.id}
                    className={styles.eventItem}
                    style={{ borderLeftColor: event.color }}
                    onClick={() => onEventClick(event)}
                  >
                    <span className={styles.eventDot} style={{ backgroundColor: event.color }} />
                    <div className={styles.itemContent}>
                      <span className={styles.itemTitle}>{event.title}</span>
                      {event.assigned_to_name && (
                        <span className={styles.itemMeta}>{event.assigned_to_name}</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {sortedEvents.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Events</h3>
              <div className={styles.itemsList}>
                {sortedEvents.map(event => (
                  <button
                    key={event.id}
                    className={styles.eventItem}
                    style={{ borderLeftColor: event.color }}
                    onClick={() => onEventClick(event)}
                  >
                    <div className={styles.eventTime}>
                      <span>{format(new Date(event.start_time), 'h:mm a')}</span>
                      <span className={styles.timeSeparator}>-</span>
                      <span>{format(new Date(event.end_time), 'h:mm a')}</span>
                    </div>
                    <div className={styles.itemContent}>
                      <span className={styles.itemTitle}>{event.title}</span>
                      {event.assigned_to_name && (
                        <span className={styles.itemMeta}>{event.assigned_to_name}</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {dayTasks.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Tasks Due</h3>
              <div className={styles.itemsList}>
                {dayTasks.map(task => (
                    <button
                      key={task.id}
                      className={`${styles.taskItem} ${task.is_completed ? styles.completed : ''}`}
                      onClick={() => onTaskClick(task)}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        {task.is_completed ? (
                          <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                        ) : (
                          <><circle cx="12" cy="12" r="10" /><path d="M12 8v4l3 3" /></>
                        )}
                      </svg>
                      <div className={styles.itemContent}>
                        <span className={styles.itemTitle}>{task.title}</span>
                        {task.assigned_to_name && (
                          <span className={styles.itemMeta}>{task.assigned_to_name}</span>
                        )}
                      </div>
                      <span className={`${styles.priorityBadge} ${styles[task.priority]}`}>
                        {task.priority}
                      </span>
                    </button>
                  ))}
              </div>
            </section>
          )}

          {dayEvents.length === 0 && dayTasks.length === 0 && (
            <div className={styles.empty}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" />
              </svg>
              <p>No events or tasks scheduled</p>
              {canCreate && (
                <button className={styles.emptyCreateBtn} onClick={onCreateEvent}>
                  Create an Event
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}