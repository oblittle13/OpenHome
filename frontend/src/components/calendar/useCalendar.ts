import { useState, useEffect, useCallback, useMemo } from 'react';
import { calendarService } from '@/services/calendarService';
import { taskService } from '@/services/taskService';
import { format, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import toast from 'react-hot-toast';
import type { CalendarEvent, Task } from '@/types';
import type { CalendarView, CalendarFormData } from './calendarTypes';

export type FilterType = 'all' | 'events' | 'tasks';
export type SortBy = 'default' | 'created_by' | 'assigned_to';

interface UseCalendarOptions {
  householdId: number | null;
}

export function useCalendar({ householdId }: UseCalendarOptions) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>('month');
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

  const fetchEvents = useCallback(async () => {
    if (!householdId) return;
    setIsLoading(true);
    try {
      const dateStr = format(currentDate, 'yyyy-MM-dd');
      let data: CalendarEvent[];

      switch (view) {
        case 'day':
          data = await calendarService.getDay(dateStr, householdId);
          break;
        case 'week':
          data = await calendarService.getWeek(dateStr, householdId);
          break;
        case '2week':
          data = await calendarService.getAgenda(
            dateStr,
            format(addDays(currentDate, 13), 'yyyy-MM-dd'),
            householdId
          );
          break;
        case 'month':
        default:
          data = await calendarService.getMonth(
            currentDate.getFullYear(),
            currentDate.getMonth() + 1,
            householdId
          );
          break;
      }
      setEvents(data);
    } catch {
      toast.error('Failed to load events');
    } finally {
      setIsLoading(false);
    }
  }, [currentDate, view, householdId]);

  const fetchTasks = useCallback(async () => {
    if (!householdId) return;
    try {
      const data = await taskService.getAll({ household: householdId });
      setTasks(data.results.filter((t: Task) => t.due_date));
    } catch {
      // Ignore errors
    }
  }, [householdId]);

  useEffect(() => {
    fetchEvents();
    fetchTasks();
  }, [fetchEvents, fetchTasks]);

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
        default: {
          const start = startOfWeek(prev);
          return addDays(start, -7);
        }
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
        default: {
          const end = endOfWeek(prev);
          return addDays(end, 1);
        }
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
      await calendarService.create({
        household: householdId,
        title: data.title,
        description: data.description || undefined,
        location: data.location || undefined,
        start_time: data.start_time,
        end_time: data.end_time || data.start_time,
        is_all_day: data.is_all_day,
        assigned_to: data.assigned_to ? parseInt(data.assigned_to) : undefined,
        color: data.color,
      });
      toast.success('Event created!');
      closeCreateModal();
      fetchEvents();
    } catch {
      toast.error('Failed to create event');
    }
  }, [householdId, closeCreateModal, fetchEvents]);

  const handleUpdateEvent = useCallback(async (id: number, data: Partial<CalendarEvent>) => {
    try {
      await calendarService.update(id, data);
      toast.success('Event updated!');
      closeEventModal();
      fetchEvents();
    } catch {
      toast.error('Failed to update event');
    }
  }, [closeEventModal, fetchEvents]);

  const handleDeleteEvent = useCallback(async (id: number) => {
    try {
      await calendarService.delete(id);
      toast.success('Event deleted!');
      closeEventModal();
      fetchEvents();
    } catch {
      toast.error('Failed to delete event');
    }
  }, [closeEventModal, fetchEvents]);

  const handleCompleteTask = useCallback(async (taskId: number) => {
    try {
      await taskService.update(taskId, { status: 'done' });
      toast.success('Task completed!');
      closeTaskModal();
      fetchTasks();
    } catch {
      toast.error('Failed to complete task');
    }
  }, [closeTaskModal, fetchTasks]);

  const getDateRange = useCallback(() => {
    switch (view) {
      case 'day':
        return { start: currentDate, end: currentDate };
      case 'week':
        return { start: startOfWeek(currentDate), end: endOfWeek(currentDate) };
      case '2week':
        return { start: startOfWeek(currentDate), end: addDays(startOfWeek(currentDate), 13) };
      case 'month':
      default:
        return { start: startOfMonth(currentDate), end: endOfMonth(currentDate) };
    }
  }, [currentDate, view]);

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