import { useMemo } from 'react';
import { format, startOfWeek, eachDayOfInterval, isSameDay, isSameMonth, addDays } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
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
  const weekStart = startOfWeek(currentDate);
  const twoWeeks = useMemo(() => {
    return eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 13) });
  }, [weekStart]);

  const firstWeek = twoWeeks.slice(0, 7);
  const secondWeek = twoWeeks.slice(7, 14);

  const getEventsForDay = (day: Date) => {
    return events.filter(event => {
      const eventStart = new Date(event.start_time);
      const eventEnd = new Date(event.end_time);
      const dayStart = new Date(day);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(day);
      dayEnd.setHours(23, 59, 59, 999);
      return (eventStart >= dayStart && eventStart <= dayEnd) ||
             (eventEnd >= dayStart && eventEnd <= dayEnd) ||
             (eventStart <= dayStart && eventEnd >= dayEnd);
    });
  };

  const getTasksForDay = (day: Date) => {
    return tasks.filter(task => task.due_date && isSameDay(new Date(task.due_date), day));
  };

  const renderWeek = (days: Date[], weekIndex: number) => (
    <div key={weekIndex} className={styles.week}>
      {days.map(day => {
        const dayEvents = getEventsForDay(day);
        const dayTasks = getTasksForDay(day);
        const isToday = isSameDay(day, new Date());
        const isCurrentMonth = isSameMonth(day, currentDate);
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
              {dayTasks.slice(0, 2).map(task => (
                <button
                  key={task.id}
                  className={`${styles.taskItem} ${task.is_completed ? styles.completed : ''}`}
                  title={task.title}
                  onClick={e => { e.stopPropagation(); onTaskClick(task); }}
                >
                  <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 11l3 3L22 4" />
                    <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                  </svg>
                  <span>{task.title}</span>
                </button>
              ))}
              {dayEvents.slice(0, 2 - dayTasks.length).map(event => (
                <div
                  key={event.id}
                  className={styles.eventItem}
                  style={{ borderLeftColor: event.color }}
                  onClick={e => { e.stopPropagation(); onEventClick(event); }}
                  title={event.title}
                >
                  <span className={styles.eventDot} style={{ backgroundColor: event.color }} />
                  <span>{event.title}</span>
                </div>
              ))}
              {(dayEvents.length + dayTasks.length) > 2 && (
                <div className={styles.moreCount}>
                  +{dayEvents.length + dayTasks.length - 2}
                </div>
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