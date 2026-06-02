import { useMemo } from 'react';
import { format, startOfWeek, eachDayOfInterval, isSameDay, addDays } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
import { eventOverlapsDay, formatEventTime, layoutTimedEvents, taskIsDueOnDay } from './calendarUtils';
import styles from './WeekView.module.css';

interface WeekViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  tasks: Task[];
  onEventClick: (event: CalendarEvent) => void;
  onTaskClick: (task: Task) => void;
  onDayClick: (date: Date) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const DAY_HEIGHT = 60;

export function WeekView({ currentDate, events, tasks, onEventClick, onTaskClick, onDayClick }: WeekViewProps) {
  const weekDays = useMemo(() => {
    const weekStart = startOfWeek(currentDate);
    return eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 6) });
  }, [currentDate]);

  const getEventsForDay = (day: Date) => {
    return events.filter(event => eventOverlapsDay(event, day));
  };

  const getTasksForDay = (day: Date) => {
    return tasks.filter(task => taskIsDueOnDay(task, day));
  };

  const formatHour = (hour: number) => {
    if (hour === 0) return '12 AM';
    if (hour === 12) return '12 PM';
    return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.timeGutter} />
        {weekDays.map(day => {
          const isToday = isSameDay(day, new Date());
          const tasks_ = getTasksForDay(day);
          return (
            <div key={day.toISOString()} className={`${styles.dayHeader} ${isToday ? styles.today : ''}`}>
              <span className={styles.dayName}>{format(day, 'EEE')}</span>
              <span className={`${styles.dayNumber} ${isToday ? styles.todayNumber : ''}`}>
                {format(day, 'd')}
              </span>
              {tasks_.length > 0 && (
                <div className={styles.taskCount}>{tasks_.length} task{tasks_.length > 1 ? 's' : ''}</div>
              )}
            </div>
          );
        })}
      </div>
      <div className={styles.allDayRow}>
        <div className={styles.allDayLabel}>All day</div>
        {weekDays.map(day => {
          const dayEvents = getEventsForDay(day).filter(event => event.is_all_day);
          const dayTasks = getTasksForDay(day);
          const visibleEvents = dayEvents.slice(0, 2);
          const visibleTasks = dayTasks.slice(0, Math.max(0, 3 - visibleEvents.length));
          const hiddenCount = dayEvents.length + dayTasks.length - visibleEvents.length - visibleTasks.length;
          return (
            <div
              key={day.toISOString()}
              className={styles.allDayCell}
              onClick={() => onDayClick(day)}
            >
              {visibleEvents.map(event => (
                <button
                  type="button"
                  key={event.id}
                  className={styles.allDayEvent}
                  style={{ borderLeftColor: event.color, backgroundColor: event.color + '20' }}
                  onClick={e => { e.stopPropagation(); onEventClick(event); }}
                  title={event.title}
                >
                  <span>{event.title}</span>
                </button>
              ))}
              {visibleTasks.map(task => (
                <button
                  type="button"
                  key={task.id}
                  className={`${styles.taskPill} ${task.is_completed ? styles.completed : ''}`}
                  onClick={e => { e.stopPropagation(); onTaskClick(task); }}
                  title={task.title}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {task.is_completed ? (
                      <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                    ) : (
                      <circle cx="12" cy="12" r="10" />
                    )}
                  </svg>
                  <span>{task.title}</span>
                </button>
              ))}
              {hiddenCount > 0 && (
                <button
                  type="button"
                  className={styles.morePill}
                  onClick={e => { e.stopPropagation(); onDayClick(day); }}
                >
                  +{hiddenCount} more
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className={styles.body}>
        <div className={styles.timeColumn}>
          {HOURS.map(hour => (
            <div key={hour} className={styles.timeSlot} style={{ height: DAY_HEIGHT }}>
              {hour % 1 === 0 && <span className={styles.timeLabel}>{formatHour(hour)}</span>}
            </div>
          ))}
        </div>
        <div className={styles.daysGrid}>
          {weekDays.map(day => {
            const positionedEvents = layoutTimedEvents(getEventsForDay(day), day, DAY_HEIGHT);
            const isToday = isSameDay(day, new Date());
            return (
              <div
                key={day.toISOString()}
                className={`${styles.dayColumn} ${isToday ? styles.todayColumn : ''}`}
                onClick={() => onDayClick(day)}
                style={{ minHeight: DAY_HEIGHT * 24 }}
              >
                <div className={styles.hoursGrid}>
                  {HOURS.map(hour => (
                    <div key={hour} className={styles.hourLine} style={{ top: hour * DAY_HEIGHT }} />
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
                          left: `calc(${left}% + 4px)`,
                          width: `calc(${width}% - 8px)`,
                          backgroundColor: event.color + '20',
                          borderLeftColor: event.color,
                        }}
                        onClick={e => { e.stopPropagation(); onEventClick(event); }}
                        title={event.title}
                      >
                        <span className={styles.eventTime}>
                          {formatEventTime(event, day)}
                        </span>
                        <span className={styles.eventTitle}>
                          {!isStart && <span className={styles.continueMark}>...</span>}
                          {event.title}
                          {!isEnd && <span className={styles.continueMark}> ...</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
