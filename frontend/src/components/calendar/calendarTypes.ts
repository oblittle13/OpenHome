import type { CalendarEvent } from '@/types';

export type CalendarView = 'day' | 'week' | '2week' | 'month';

export interface CalendarFormData {
  title: string;
  description: string;
  location: string;
  start_time: string;
  end_time: string;
  is_all_day: boolean;
  assigned_to: string;
  color: string;
}

export interface EventPosition {
  top: number;
  height: number;
  left: number;
  width: number;
  event: CalendarEvent;
  isMultiDay: boolean;
  isStart: boolean;
  isEnd: boolean;
}