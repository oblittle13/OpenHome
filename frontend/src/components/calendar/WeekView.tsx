import { useMemo } from 'react';
import { format, startOfWeek, eachDayOfInterval, isSameDay, addDays } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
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

export function WeekView({ currentDate, events, tasks, onEventClick, onTaskClick: _onTaskClick, onDayClick }: WeekViewProps) {
  const weekStart = startOfWeek(currentDate);
  const weekDays = useMemo(() => {
    return eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 6) });
  }, [weekStart]);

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

  const getEventPosition = (event: CalendarEvent) => {
    const start = new Date(event.start_time);
    const end = new Date(event.end_time);
    const startHour = start.getHours() + start.getMinutes() / 60;
    const endHour = end.getHours() + end.getMinutes() / 60;
    const top = startHour * DAY_HEIGHT;
    const height = Math.max((endHour - startHour) * DAY_HEIGHT, 24);
    return { top, height };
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
            const dayEvents = getEventsForDay(day);
            const isToday = isSameDay(day, new Date());
            return (
              <div
                key={day.toISOString()}
                className={`${styles.dayColumn} ${isToday ? styles.todayColumn : ''}`}
                onClick={() => onDayClick(day)}
              >
                <div className={styles.hoursGrid}>
                  {HOURS.map(hour => (
                    <div key={hour} className={styles.hourLine} style={{ top: hour * DAY_HEIGHT }} />
                  ))}
                </div>
                <div className={styles.eventsContainer}>
                  {dayEvents.map(event => {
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
                        title={event.title}
                      >
                        <span className={styles.eventTime}>
                          {event.is_all_day ? 'All Day' : format(new Date(event.start_time), 'h:mm a')}
                        </span>
                        <span className={styles.eventTitle}>{event.title}</span>
                      </div>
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