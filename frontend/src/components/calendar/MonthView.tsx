import { useMemo } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, startOfWeek, endOfWeek, isSameDay, isSameMonth } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
import { eventOverlapsDay, taskIsDueOnDay } from './calendarUtils';
import styles from './MonthView.module.css';

interface MonthViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  tasks: Task[];
  onEventClick: (event: CalendarEvent) => void;
  onTaskClick: (task: Task) => void;
  onDayClick: (date: Date) => void;
}

export function MonthView({ currentDate, events, tasks, onEventClick, onTaskClick, onDayClick }: MonthViewProps) {
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [currentDate]);

  const weeks = useMemo(() => {
    const result: Date[][] = [];
    for (let i = 0; i < calendarDays.length; i += 7) {
      result.push(calendarDays.slice(i, i + 7));
    }
    return result;
  }, [calendarDays]);

  const getEventsForDay = (day: Date) => {
    return events.filter(event => eventOverlapsDay(event, day));
  };

  const getTasksForDay = (day: Date) => {
    return tasks.filter(task => taskIsDueOnDay(task, day));
  };

  return (
    <div className={styles.container}>
      <div className={styles.weekdays}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className={styles.weekday}>{day}</div>
        ))}
      </div>
      <div className={styles.grid}>
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className={styles.week}>
            {week.map(day => {
              const dayEvents = getEventsForDay(day);
              const dayTasks = getTasksForDay(day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isToday = isSameDay(day, new Date());
              const totalItems = dayEvents.length + dayTasks.length;
              const maxVisible = 3;
              const visibleTasks = dayTasks.slice(0, maxVisible);
              const visibleEvents = dayEvents.slice(0, Math.max(0, maxVisible - visibleTasks.length));

              return (
                <div
                  key={day.toISOString()}
                  className={`${styles.day} ${!isCurrentMonth ? styles.otherMonth : ''} ${isToday ? styles.today : ''}`}
                  onClick={() => onDayClick(day)}
                >
                  <div className={styles.dayHeader}>
                    <span className={styles.dayNumber}>{format(day, 'd')}</span>
                  </div>
                  <div className={styles.dayContent}>
                    {visibleTasks.map(task => (
                      <button
                        type="button"
                        key={task.id}
                        className={`${styles.taskItem} ${task.is_completed ? styles.completed : ''}`}
                        onClick={e => { e.stopPropagation(); onTaskClick(task); }}
                        title={task.title}
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          {task.is_completed ? (
                            <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                          ) : (
                            <circle cx="12" cy="12" r="10" />
                          )}
                        </svg>
                        <span className={styles.itemText}>{task.title}</span>
                      </button>
                    ))}
                    {visibleEvents.map(event => (
                      <button
                        type="button"
                        key={event.id}
                        className={styles.eventItem}
                        style={{ backgroundColor: event.color + '20', borderLeftColor: event.color }}
                        onClick={e => { e.stopPropagation(); onEventClick(event); }}
                        title={event.title}
                      >
                        <span className={styles.eventDot} style={{ backgroundColor: event.color }} />
                        <span className={styles.itemText}>{event.title}</span>
                      </button>
                    ))}
                    {totalItems > maxVisible && (
                      <button
                        type="button"
                        className={styles.moreItems}
                        onClick={e => { e.stopPropagation(); onDayClick(day); }}
                      >
                        +{totalItems - maxVisible} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
