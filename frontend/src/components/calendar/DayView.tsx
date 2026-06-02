import { useMemo } from 'react';
import { format, isSameDay } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
import { eventOverlapsDay, formatEventTime, layoutTimedEvents, taskIsDueOnDay } from './calendarUtils';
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
    return events.filter(event => eventOverlapsDay(event, currentDate));
  }, [events, currentDate]);

  const dayTasks = useMemo(() => {
    return tasks.filter(task => taskIsDueOnDay(task, currentDate));
  }, [tasks, currentDate]);

  const formatHour = (hour: number) => {
    if (hour === 0) return '12:00 AM';
    if (hour === 12) return '12:00 PM';
    return hour < 12 ? `${hour}:00 AM` : `${hour - 12}:00 PM`;
  };

  const allDayEvents = dayEvents.filter(e => e.is_all_day);
  const positionedEvents = layoutTimedEvents(dayEvents, currentDate, HOUR_HEIGHT);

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
              <button
                type="button"
                key={event.id}
                className={styles.alldayEvent}
                style={{ backgroundColor: event.color + '20', borderLeftColor: event.color }}
                onClick={() => onEventClick(event)}
              >
                <span className={styles.eventTitle}>{event.title}</span>
                {event.assigned_to_name && (
                  <span className={styles.eventAssignee}>{event.assigned_to_name}</span>
                )}
              </button>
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
        <div className={styles.contentColumn} onClick={() => onDayClick(currentDate)} style={{ minHeight: HOUR_HEIGHT * 24 }}>
          <div className={styles.hoursGrid}>
            {HOURS.map(hour => (
              <div key={hour} className={styles.hourLine} style={{ top: hour * HOUR_HEIGHT }} />
            ))}
          </div>
          <div className={styles.eventsContainer}>
            {positionedEvents.map(({ event, top, height, left, width, isStart, isEnd }) => {
              return (
                <button
                  type="button"
                  key={event.id}
                  className={styles.eventBlock}
                  style={{
                    top,
                    height,
                    left: `calc(${left}% + 8px)`,
                    width: `calc(${width}% - 16px)`,
                    backgroundColor: event.color + '20',
                    borderLeftColor: event.color,
                  }}
                  onClick={e => { e.stopPropagation(); onEventClick(event); }}
                >
                  <div className={styles.eventHeader}>
                    <span className={styles.eventTime}>
                      {formatEventTime(event, currentDate)}
                    </span>
                    {event.assigned_to_name && (
                      <span className={styles.eventAssignee}>{event.assigned_to_name}</span>
                    )}
                  </div>
                  <span className={styles.eventTitle}>
                    {!isStart && <span className={styles.continueMark}>...</span>}
                    {event.title}
                    {!isEnd && <span className={styles.continueMark}> ...</span>}
                  </span>
                  {event.description && (
                    <p className={styles.eventDescription}>{event.description}</p>
                  )}
                </button>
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
                type="button"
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
