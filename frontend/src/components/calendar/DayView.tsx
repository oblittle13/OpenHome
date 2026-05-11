import { useMemo } from 'react';
import { format, isSameDay } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
import styles from './DayView.module.css';

interface DayViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  tasks: Task[];
  onEventClick: (event: CalendarEvent) => void;
  onTaskClick: (task: Task) => void;
  onDayClick: (date: Date) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 60;

export function DayView({ currentDate, events, tasks, onEventClick, onTaskClick, onDayClick }: DayViewProps) {
  const isToday = isSameDay(currentDate, new Date());

  const dayEvents = useMemo(() => {
    return events.filter(event => {
      const eventStart = new Date(event.start_time);
      const eventEnd = new Date(event.end_time);
      const dayStart = new Date(currentDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(currentDate);
      dayEnd.setHours(23, 59, 59, 999);
      return (eventStart >= dayStart && eventStart <= dayEnd) ||
             (eventEnd >= dayStart && eventEnd <= dayEnd) ||
             (eventStart <= dayStart && eventEnd >= dayEnd);
    });
  }, [events, currentDate]);

  const dayTasks = useMemo(() => {
    return tasks.filter(task => task.due_date && isSameDay(new Date(task.due_date), currentDate));
  }, [tasks, currentDate]);

  const getEventPosition = (event: CalendarEvent) => {
    const start = new Date(event.start_time);
    const end = new Date(event.end_time);
    const startHour = start.getHours() + start.getMinutes() / 60;
    const endHour = end.getHours() + end.getMinutes() / 60;
    const top = startHour * HOUR_HEIGHT;
    const height = Math.max((endHour - startHour) * HOUR_HEIGHT, 30);
    return { top, height };
  };

  const formatHour = (hour: number) => {
    if (hour === 0) return '12:00 AM';
    if (hour === 12) return '12:00 PM';
    return hour < 12 ? `${hour}:00 AM` : `${hour - 12}:00 PM`;
  };

  const allDayEvents = dayEvents.filter(e => e.is_all_day);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.dayInfo}>
          <span className={styles.dayName}>{format(currentDate, 'EEEE')}</span>
          <span className={`${styles.dayNumber} ${isToday ? styles.todayNumber : ''}`}>
            {format(currentDate, 'MMMM d, yyyy')}
          </span>
        </div>
        <div className={styles.summary}>
          <span className={styles.summaryItem}>{dayEvents.length} event{dayEvents.length !== 1 ? 's' : ''}</span>
          <span className={styles.summaryItem}>{dayTasks.length} task{dayTasks.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {allDayEvents.length > 0 && (
        <div className={styles.alldaySection}>
          <div className={styles.sectionLabel}>All Day</div>
          <div className={styles.alldayEvents}>
            {allDayEvents.map(event => (
              <div
                key={event.id}
                className={styles.alldayEvent}
                style={{ backgroundColor: event.color + '20', borderLeftColor: event.color }}
                onClick={() => onEventClick(event)}
              >
                <span className={styles.eventTitle}>{event.title}</span>
                {event.assigned_to_name && (
                  <span className={styles.eventAssignee}>{event.assigned_to_name}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={styles.body}>
        <div className={styles.timeColumn}>
          {HOURS.map(hour => (
            <div key={hour} className={styles.timeSlot} style={{ height: HOUR_HEIGHT }}>
              <span className={styles.timeLabel}>{formatHour(hour)}</span>
            </div>
          ))}
        </div>
        <div className={styles.contentColumn} onClick={() => onDayClick(currentDate)}>
          <div className={styles.hoursGrid}>
            {HOURS.map(hour => (
              <div key={hour} className={styles.hourLine} style={{ top: hour * HOUR_HEIGHT }} />
            ))}
          </div>
          <div className={styles.eventsContainer}>
            {dayEvents.filter(e => !e.is_all_day).map(event => {
              const { top, height } = getEventPosition(event);
              return (
                <div
                  key={event.id}
                  className={styles.eventBlock}
                  style={{
                    top,
                    height,
                    backgroundColor: event.color + '20',
                    borderLeftColor: event.color,
                  }}
                  onClick={e => { e.stopPropagation(); onEventClick(event); }}
                >
                  <div className={styles.eventHeader}>
                    <span className={styles.eventTime}>
                      {format(new Date(event.start_time), 'h:mm a')} - {format(new Date(event.end_time), 'h:mm a')}
                    </span>
                    {event.assigned_to_name && (
                      <span className={styles.eventAssignee}>{event.assigned_to_name}</span>
                    )}
                  </div>
                  <span className={styles.eventTitle}>{event.title}</span>
                  {event.description && (
                    <p className={styles.eventDescription}>{event.description}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {dayTasks.length > 0 && (
        <div className={styles.tasksSection}>
          <div className={styles.sectionLabel}>Due Today</div>
          <div className={styles.tasksList}>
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
                <span className={styles.taskTitle}>{task.title}</span>
                <span className={`${styles.taskPriority} ${styles[task.priority]}`}>
                  {task.priority}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}