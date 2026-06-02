import { endOfDay, format, isSameDay, parseISO, startOfDay } from 'date-fns';
import type { CalendarEvent, Task } from '@/types';
import type { EventPosition } from './calendarTypes';

export function parseCalendarDate(value: string) {
  return parseISO(value);
}

export function getEventInterval(event: CalendarEvent) {
  const start = parseCalendarDate(event.start_time);
  const rawEnd = parseCalendarDate(event.end_time || event.start_time);
  const end = rawEnd.getTime() >= start.getTime() ? rawEnd : start;
  return { start, end };
}

export function getDayInterval(day: Date) {
  return {
    start: startOfDay(day),
    end: endOfDay(day),
  };
}

export function eventOverlapsDay(event: CalendarEvent, day: Date) {
  const { start, end } = getEventInterval(event);
  const range = getDayInterval(day);
  const startsOnDay = start.getTime() >= range.start.getTime() && start.getTime() <= range.end.getTime();
  return startsOnDay || (start.getTime() < range.end.getTime() && end.getTime() > range.start.getTime());
}

export function taskIsDueOnDay(task: Task, day: Date) {
  return Boolean(task.due_date && isSameDay(parseCalendarDate(task.due_date), day));
}

export function taskIsDueInRange(task: Task, start: Date, end: Date) {
  if (!task.due_date) return false;
  const dueDate = parseCalendarDate(task.due_date);
  return dueDate.getTime() >= start.getTime() && dueDate.getTime() <= end.getTime();
}

export function getTimedEventSegment(event: CalendarEvent, day: Date, hourHeight: number) {
  const { start, end } = getEventInterval(event);
  const dayRange = getDayInterval(day);
  const segmentStart = new Date(Math.max(start.getTime(), dayRange.start.getTime()));
  const segmentEnd = new Date(Math.min(end.getTime(), dayRange.end.getTime()));
  const startMinutes = (segmentStart.getTime() - dayRange.start.getTime()) / 60000;
  const durationMinutes = Math.max((segmentEnd.getTime() - segmentStart.getTime()) / 60000, 30);
  return {
    top: (startMinutes / 60) * hourHeight,
    height: Math.max((durationMinutes / 60) * hourHeight, 30),
    isMultiDay: !isSameDay(start, end),
    isStart: isSameDay(start, day),
    isEnd: isSameDay(end, day),
    start: segmentStart,
    end: segmentEnd,
  };
}

export function layoutTimedEvents(events: CalendarEvent[], day: Date, hourHeight: number): EventPosition[] {
  const segments = events
    .filter(event => !event.is_all_day && eventOverlapsDay(event, day))
    .map(event => {
      const segment = getTimedEventSegment(event, day, hourHeight);
      return {
        event,
        ...segment,
        startMs: segment.start.getTime(),
        endMs: segment.end.getTime(),
      };
    })
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);

  const positions: EventPosition[] = [];
  let group: typeof segments = [];
  let groupEnd = -Infinity;

  const flushGroup = () => {
    if (group.length === 0) return;
    const columnEnds: number[] = [];
    const assigned = group.map(segment => {
      const column = columnEnds.findIndex(end => end <= segment.startMs);
      const columnIndex = column === -1 ? columnEnds.length : column;
      columnEnds[columnIndex] = segment.endMs;
      return { ...segment, columnIndex };
    });
    const columnCount = Math.max(columnEnds.length, 1);
    assigned.forEach(segment => {
      const width = 100 / columnCount;
      positions.push({
        event: segment.event,
        top: segment.top,
        height: segment.height,
        left: segment.columnIndex * width,
        width,
        isMultiDay: segment.isMultiDay,
        isStart: segment.isStart,
        isEnd: segment.isEnd,
      });
    });
  };

  segments.forEach(segment => {
    if (group.length === 0 || segment.startMs < groupEnd) {
      group.push(segment);
      groupEnd = Math.max(groupEnd, segment.endMs);
      return;
    }
    flushGroup();
    group = [segment];
    groupEnd = segment.endMs;
  });

  flushGroup();
  return positions;
}

export function formatEventTime(event: CalendarEvent, day: Date) {
  if (event.is_all_day) return 'All day';
  const { start, end } = getEventInterval(event);
  const startsToday = isSameDay(start, day);
  const endsToday = isSameDay(end, day);
  if (!startsToday && !endsToday) return 'Continues';
  if (!startsToday) return `Until ${format(end, 'h:mm a')}`;
  if (!endsToday) return `${format(start, 'h:mm a')} onward`;
  return `${format(start, 'h:mm a')} - ${format(end, 'h:mm a')}`;
}
