import { useState, useEffect, useCallback, useMemo } from 'react';
import { calendarService } from '@/services/calendarService';
import { taskService } from '@/services/taskService';
import { format, addDays, addHours, addMonths, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfDay, endOfDay } from 'date-fns';
import toast from 'react-hot-toast';
import type { CalendarEvent, Task } from '@/types';
import type { CalendarView, CalendarFormData } from './calendarTypes';
import { taskIsDueInRange } from './calendarUtils';

export type FilterType = 'all' | 'events' | 'tasks';
export type SortBy = 'default' | 'created_by' | 'assigned_to';

interface UseCalendarOptions {
  householdId: number | null;
}

export function useCalendar({ householdId }: UseCalendarOptions) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>(() => window.innerWidth <= 640 ? 'day' : 'month');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showDayDetailModal, setShowDayDetailModal] = useState(false);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [filterType, setFilterType] = useState<FilterType>('all');
  const [sortBy, setSortBy] = useState<SortBy>('default');

  const getDateRange = useCallback(() => {
    switch (view) {
      case 'day':
        return { start: startOfDay(currentDate), end: endOfDay(currentDate) };
      case 'week':
        return { start: startOfWeek(currentDate), end: endOfWeek(currentDate) };
      case '2week': {
        const start = startOfWeek(currentDate);
        return { start, end: endOfDay(addDays(start, 13)) };
      }
      case 'month':
      default: {
        const monthStart = startOfMonth(currentDate);
        const monthEnd = endOfMonth(currentDate);
        return { start: startOfWeek(monthStart), end: endOfWeek(monthEnd) };
      }
    }
  }, [currentDate, view]);

  const fetchCalendarData = useCallback(async () => {
    if (!householdId) {
      setEvents([]);
      setTasks([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const range = getDateRange();
      const start = format(range.start, "yyyy-MM-dd'T'HH:mm:ss");
      const end = format(range.end, "yyyy-MM-dd'T'HH:mm:ss");
      const [eventData, taskData] = await Promise.all([
        calendarService.getAgenda(start, end, householdId),
        taskService.getAll({
          household: householdId,
          due_date_from: start,
          due_date_to: end,
        }),
      ]);
      setEvents(eventData);
      setTasks(taskData.results.filter((task: Task) => taskIsDueInRange(task, range.start, range.end)));
    } catch {
      toast.error('Failed to load calendar');
    } finally {
      setIsLoading(false);
    }
  }, [getDateRange, householdId]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  const filteredEvents = useMemo(() => {
    if (filterType === 'tasks') return [];
    return events;
  }, [events, filterType]);

  const filteredTasks = useMemo(() => {
    if (filterType === 'events') return [];
    const sorted = [...tasks];

    if (sortBy === 'created_by') {
      sorted.sort((a, b) => (a.created_by || 0) - (b.created_by || 0));
    } else if (sortBy === 'assigned_to') {
      sorted.sort((a, b) => (a.assigned_to || 0) - (b.assigned_to || 0));
    }

    return sorted;
  }, [tasks, sortBy, filterType]);

  const navigatePrevious = useCallback(() => {
    setCurrentDate(prev => {
      switch (view) {
        case 'day':
          return addDays(prev, -1);
        case 'week':
          return addDays(prev, -7);
        case '2week':
          return addDays(prev, -14);
        case 'month':
        default:
          return addMonths(prev, -1);
      }
    });
  }, [view]);

  const navigateNext = useCallback(() => {
    setCurrentDate(prev => {
      switch (view) {
        case 'day':
          return addDays(prev, 1);
        case 'week':
          return addDays(prev, 7);
        case '2week':
          return addDays(prev, 14);
        case 'month':
        default:
          return addMonths(prev, 1);
      }
    });
  }, [view]);

  const goToToday = useCallback(() => {
    setCurrentDate(new Date());
  }, []);

  const openDayDetailModal = useCallback((date: Date) => {
    setSelectedDate(date);
    setShowDayDetailModal(true);
  }, []);

  const closeDayDetailModal = useCallback(() => {
    setShowDayDetailModal(false);
  }, []);

  const openCreateModal = useCallback((date?: Date) => {
    setSelectedDate(date || new Date());
    setShowCreateModal(true);
  }, []);

  const openEventModal = useCallback((event: CalendarEvent) => {
    setSelectedEvent(event);
    setShowEventModal(true);
  }, []);

  const openTaskModal = useCallback((task: Task) => {
    setSelectedTask(task);
    setShowTaskModal(true);
  }, []);

  const closeEventModal = useCallback(() => {
    setShowEventModal(false);
    setSelectedEvent(null);
  }, []);

  const closeTaskModal = useCallback(() => {
    setShowTaskModal(false);
    setSelectedTask(null);
  }, []);

  const closeCreateModal = useCallback(() => {
    setShowCreateModal(false);
    setSelectedDate(null);
  }, []);

  const handleCreateEvent = useCallback(async (data: CalendarFormData) => {
    if (!householdId || !data.title || !data.start_time) return;
    try {
      const endTime = data.end_time && new Date(data.end_time) > new Date(data.start_time)
        ? data.end_time
        : format(addHours(new Date(data.start_time), 1), "yyyy-MM-dd'T'HH:mm:ss");
      await calendarService.create({
        household: householdId,
        title: data.title,
        description: data.description || undefined,
        location: data.location || undefined,
        start_time: data.start_time,
        end_time: endTime,
        is_all_day: data.is_all_day,
        assigned_to: data.assigned_to ? parseInt(data.assigned_to) : undefined,
        color: data.color,
      });
      toast.success('Event created!');
      closeCreateModal();
      fetchCalendarData();
    } catch {
      toast.error('Failed to create event');
    }
  }, [householdId, closeCreateModal, fetchCalendarData]);

  const handleUpdateEvent = useCallback(async (id: number, data: Partial<CalendarEvent>) => {
    try {
      await calendarService.update(id, data);
      toast.success('Event updated!');
      closeEventModal();
      fetchCalendarData();
    } catch {
      toast.error('Failed to update event');
    }
  }, [closeEventModal, fetchCalendarData]);

  const handleDeleteEvent = useCallback(async (id: number) => {
    try {
      await calendarService.delete(id);
      toast.success('Event deleted!');
      closeEventModal();
      fetchCalendarData();
    } catch {
      toast.error('Failed to delete event');
    }
  }, [closeEventModal, fetchCalendarData]);

  const handleCompleteTask = useCallback(async (taskId: number) => {
    try {
      await taskService.complete(taskId);
      toast.success('Task completed!');
      closeTaskModal();
      fetchCalendarData();
    } catch {
      toast.error('Failed to complete task');
    }
  }, [closeTaskModal, fetchCalendarData]);

  return {
    currentDate,
    setCurrentDate,
    view,
    setView,
    selectedDate,
    setSelectedDate,
    selectedEvent,
    selectedTask,
    showEventModal,
    showCreateModal,
    showTaskModal,
    showDayDetailModal,
    events: filteredEvents,
    tasks: filteredTasks,
    allEvents: events,
    allTasks: tasks,
    isLoading,
    filterType,
    setFilterType,
    sortBy,
    setSortBy,
    navigatePrevious,
    navigateNext,
    goToToday,
    openDayDetailModal,
    closeDayDetailModal,
    openCreateModal,
    openEventModal,
    openTaskModal,
    closeEventModal,
    closeTaskModal,
    closeCreateModal,
    handleCreateEvent,
    handleUpdateEvent,
    handleDeleteEvent,
    handleCompleteTask,
    getDateRange,
  };
}
