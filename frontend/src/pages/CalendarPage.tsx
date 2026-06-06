import { useEffect } from 'react';
import { useHousehold } from '@/contexts/HouseholdContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { addDays, format, isSameMonth, isSameYear, startOfWeek } from 'date-fns';
import {
  useCalendar,
  EventModal,
  DayDetailModal,
  TaskModal,
  MonthView,
  WeekView,
  TwoWeekView,
  DayView,
} from '@/components/calendar';
import type { CalendarView, FilterType, SortBy } from '@/components/calendar';
import styles from './CalendarPage.module.css';

const VIEW_LABELS: Record<CalendarView, string> = {
  day: 'Day',
  week: 'Week',
  '2week': '2 Weeks',
  month: 'Month',
};

const FILTER_LABELS: Record<FilterType, string> = {
  all: 'All',
  events: 'Events',
  tasks: 'Tasks',
};

export function CalendarPage() {
  const { currentHousehold, members } = useHousehold();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManage = currentHousehold?.current_user_role !== 'viewer';

  const {
    currentDate,
    view,
    setView,
    selectedDate,
    selectedEvent,
    selectedTask,
    showEventModal,
    showCreateModal,
    showTaskModal,
    showDayDetailModal,
    events,
    tasks,
    allEvents,
    allTasks,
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
  } = useCalendar({ householdId: currentHousehold?.id || null });

  useEffect(() => {
    if (searchParams.get('new') === '1' && currentHousehold && canManage) {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [canManage, currentHousehold, openCreateModal, searchParams, setSearchParams]);

  const handleDayClick = (date: Date) => {
    openDayDetailModal(date);
  };

  const handleCreateFromDayDetail = () => {
    closeDayDetailModal();
    openCreateModal(selectedDate || undefined);
  };

  const renderView = () => {
    switch (view) {
      case 'day':
        return (
          <DayView
            currentDate={currentDate}
            events={events}
            tasks={tasks}
            onEventClick={openEventModal}
            onTaskClick={openTaskModal}
            onDayClick={handleDayClick}
          />
        );
      case 'week':
        return (
          <WeekView
            currentDate={currentDate}
            events={events}
            tasks={tasks}
            onEventClick={openEventModal}
            onTaskClick={openTaskModal}
            onDayClick={handleDayClick}
          />
        );
      case '2week':
        return (
          <TwoWeekView
            currentDate={currentDate}
            events={events}
            tasks={tasks}
            onEventClick={openEventModal}
            onTaskClick={openTaskModal}
            onDayClick={handleDayClick}
          />
        );
      case 'month':
      default:
        return (
          <MonthView
            currentDate={currentDate}
            events={events}
            tasks={tasks}
            onEventClick={openEventModal}
            onTaskClick={openTaskModal}
            onDayClick={handleDayClick}
          />
        );
    }
  };

  const getDateTitle = () => {
    const formatRange = (start: Date, end: Date) => {
      if (isSameMonth(start, end) && isSameYear(start, end)) {
        return `${format(start, 'MMM d')} - ${format(end, 'd, yyyy')}`;
      }
      if (isSameYear(start, end)) {
        return `${format(start, 'MMM d')} - ${format(end, 'MMM d, yyyy')}`;
      }
      return `${format(start, 'MMM d, yyyy')} - ${format(end, 'MMM d, yyyy')}`;
    };

    switch (view) {
      case 'day':
        return format(currentDate, 'EEEE, MMMM d, yyyy');
      case 'week':
        return formatRange(startOfWeek(currentDate), addDays(startOfWeek(currentDate), 6));
      case '2week':
        return formatRange(startOfWeek(currentDate), addDays(startOfWeek(currentDate), 13));
      case 'month':
      default:
        return format(currentDate, 'MMMM yyyy');
    }
  };

  if (!currentHousehold) {
    return (
      <div className={styles.page}>
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
          </div>
          <h1>Calendar</h1>
          <p>Select or create a household before scheduling events.</p>
          <button type="button" className={styles.createBtn} onClick={() => navigate('/household/settings')}>
            Household Settings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <h1>Calendar</h1>
          <div className={styles.viewToggle}>
            {(Object.keys(VIEW_LABELS) as CalendarView[]).map(v => (
              <button
                key={v}
                className={view === v ? styles.active : ''}
                onClick={() => setView(v)}
              >
                {VIEW_LABELS[v]}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.controls}>
          <button onClick={navigatePrevious} aria-label="Previous">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <button onClick={navigateNext} aria-label="Next">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
          <span className={styles.currentPeriod}>{getDateTitle()}</span>
          <button className={styles.todayBtn} onClick={goToToday}>Today</button>
          {canManage && <button className={styles.createBtn} onClick={() => openCreateModal()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New Event
          </button>}
        </div>
        <div className={styles.filters}>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Show</span>
            <div className={styles.filterToggle}>
              {(Object.keys(FILTER_LABELS) as FilterType[]).map(f => (
                <button
                  key={f}
                  className={filterType === f ? styles.active : ''}
                  onClick={() => setFilterType(f)}
                >
                  {FILTER_LABELS[f]}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.filterGroup}>
            <select
              className={styles.sortSelect}
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortBy)}
            >
              <option value="default">Default Order</option>
              <option value="created_by">Sort by Creator</option>
              <option value="assigned_to">Sort by Assignee</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <span>Loading calendar...</span>
        </div>
      ) : (
        renderView()
      )}

      {showEventModal && (
        <EventModal
          event={selectedEvent}
          members={members}
          onClose={closeEventModal}
          onCreate={handleCreateEvent}
          onUpdate={handleUpdateEvent}
          onDelete={handleDeleteEvent}
          canManage={canManage}
        />
      )}

      {showCreateModal && (
        <EventModal
          initialDate={selectedDate}
          members={members}
          onClose={closeCreateModal}
          onCreate={handleCreateEvent}
          onUpdate={handleUpdateEvent}
          onDelete={handleDeleteEvent}
          canManage={canManage}
        />
      )}

      {showTaskModal && selectedTask && (
        <TaskModal
          task={selectedTask}
          onClose={closeTaskModal}
          onEdit={canManage ? (task) => {
            closeTaskModal();
            navigate(`/tasks/${task.id}/edit`);
          } : undefined}
          onComplete={canManage ? handleCompleteTask : undefined}
        />
      )}

      {showDayDetailModal && selectedDate && (
        <DayDetailModal
          date={selectedDate}
          events={allEvents}
          tasks={allTasks}
          onClose={closeDayDetailModal}
          onEventClick={(event) => {
            closeDayDetailModal();
            openEventModal(event);
          }}
          onTaskClick={(task) => {
            closeDayDetailModal();
            openTaskModal(task);
          }}
          onCreateEvent={handleCreateFromDayDetail}
          canCreate={canManage}
        />
      )}
    </div>
  );
}
