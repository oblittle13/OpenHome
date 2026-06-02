import { useMemo } from 'react';
import { format, startOfWeek, eachDayOfInterval, isSameDay, isSameMonth, addDays } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
import { eventOverlapsDay, taskIsDueOnDay } from './calendarUtils';
import styles from './TwoWeekView.module.css';

interface TwoWeekViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  tasks: Task[];
  onEventClick: (event: CalendarEvent) => void;
  onTaskClick: (task: Task) => void;
  onDayClick: (date: Date) => void;
}

export function TwoWeekView({ currentDate, events, tasks, onEventClick, onTaskClick, onDayClick }: TwoWeekViewProps) {
  const twoWeeks = useMemo(() => {
    const weekStart = startOfWeek(currentDate);
    return eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 13) });
  }, [currentDate]);

  const firstWeek = twoWeeks.slice(0, 7);
  const secondWeek = twoWeeks.slice(7, 14);

  const getEventsForDay = (day: Date) => {
    return events.filter(event => eventOverlapsDay(event, day));
  };

  const getTasksForDay = (day: Date) => {
    return tasks.filter(task => taskIsDueOnDay(task, day));
  };

  const renderWeek = (days: Date[], weekIndex: number) => (
    <div key={weekIndex} className={styles.week}>
      {days.map(day => {
        const dayEvents = getEventsForDay(day);
        const dayTasks = getTasksForDay(day);
        const isToday = isSameDay(day, new Date());
        const isCurrentMonth = isSameMonth(day, currentDate);
        const maxVisible = 2;
        const visibleTasks = dayTasks.slice(0, maxVisible);
        const visibleEvents = dayEvents.slice(0, Math.max(0, maxVisible - visibleTasks.length));
        return (
          <div
            key={day.toISOString()}
            className={`${styles.day} ${isToday ? styles.today : ''} ${!isCurrentMonth ? styles.otherMonth : ''}`}
            onClick={() => onDayClick(day)}
          >
            <div className={styles.dayHeader}>
              <span className={styles.dayName}>{format(day, 'EEE')}</span>
              <span className={`${styles.dayNumber} ${isToday ? styles.todayNumber : ''}`}>
                {format(day, 'd')}
              </span>
            </div>
            <div className={styles.dayContent}>
              {visibleTasks.map(task => (
                <button
                  type="button"
                  key={task.id}
                  className={`${styles.taskItem} ${task.is_completed ? styles.completed : ''}`}
                  title={task.title}
                  onClick={e => { e.stopPropagation(); onTaskClick(task); }}
                >
                  <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {task.is_completed ? (
                      <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                    ) : (
                      <circle cx="12" cy="12" r="10" />
                    )}
                  </svg>
                  <span>{task.title}</span>
                </button>
              ))}
              {visibleEvents.map(event => (
                <button
                  type="button"
                  key={event.id}
                  className={styles.eventItem}
                  style={{ borderLeftColor: event.color }}
                  onClick={e => { e.stopPropagation(); onEventClick(event); }}
                  title={event.title}
                >
                  <span className={styles.eventDot} style={{ backgroundColor: event.color }} />
                  <span>{event.title}</span>
                </button>
              ))}
              {(dayEvents.length + dayTasks.length) > maxVisible && (
                <button
                  type="button"
                  className={styles.moreCount}
                  onClick={e => { e.stopPropagation(); onDayClick(day); }}
                >
                  +{dayEvents.length + dayTasks.length - maxVisible}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className={styles.container}>
      <div className={styles.weekDays}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className={styles.weekDay}>{day}</div>
        ))}
      </div>
      <div className={styles.grid}>
        {renderWeek(firstWeek, 0)}
        {renderWeek(secondWeek, 1)}
      </div>
    </div>
  );
}
