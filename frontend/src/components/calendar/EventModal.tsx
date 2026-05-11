import { useState, useEffect, useMemo } from 'react';
import { format, isPast, isFuture, isToday } from 'date-fns';
import type { CalendarEvent, HouseholdMember } from '@/types';
import type { CalendarFormData } from './calendarTypes';
import styles from './EventModal.module.css';

interface EventModalProps {
  event?: CalendarEvent | null;
  initialDate?: Date | null;
  members: HouseholdMember[];
  onClose: () => void;
  onCreate: (data: CalendarFormData) => Promise<void>;
  onUpdate: (id: number, data: Partial<CalendarEvent>) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

const PRESET_COLORS = [
  '#6366F1', '#8B5CF6', '#EC4899', '#EF4444', '#F97316', '#EAB308', '#22C55E', '#14B8A6', '#3B82F6', '#6B7280'
];

export function EventModal({ event, initialDate, members, onClose, onCreate, onUpdate, onDelete }: EventModalProps) {
  const [form, setForm] = useState<CalendarFormData>({
    title: '',
    description: '',
    location: '',
    start_time: '',
    end_time: '',
    is_all_day: false,
    assigned_to: '',
    color: '#6366F1',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);

  const eventStartDate = useMemo(() => event ? new Date(event.start_time) : null, [event]);
  const eventEndDate = useMemo(() => event ? new Date(event.end_time) : null, [event]);
  const isPastEvent = useMemo(() => {
    if (!eventEndDate) return false;
    return isPast(eventEndDate) && !isToday(eventEndDate);
  }, [eventEndDate]);
  const isFutureEvent = useMemo(() => {
    if (!eventStartDate) return false;
    return isFuture(eventStartDate) || isToday(eventStartDate);
  }, [eventStartDate]);
  const canEdit = isFutureEvent;
  const canDelete = isFutureEvent;

  useEffect(() => {
    setShowEditForm(false);
    if (event) {
      setForm({
        title: event.title,
        description: event.description || '',
        location: event.location || '',
        start_time: event.start_time.slice(0, 16),
        end_time: event.end_time.slice(0, 16),
        is_all_day: event.is_all_day,
        assigned_to: event.assigned_to?.toString() || '',
        color: event.color,
      });
    } else if (initialDate) {
      const dateStr = format(initialDate, "yyyy-MM-dd'T'HH:mm");
      setForm(prev => ({
        ...prev,
        start_time: dateStr,
        end_time: dateStr,
      }));
    }
  }, [event, initialDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.start_time) return;
    setIsSubmitting(true);
    try {
      if (event) {
        await onUpdate(event.id, {
          title: form.title,
          description: form.description || undefined,
          location: form.location || undefined,
          start_time: form.start_time,
          end_time: form.end_time || form.start_time,
          is_all_day: form.is_all_day,
          assigned_to: form.assigned_to ? parseInt(form.assigned_to) : undefined,
          color: form.color,
        });
      } else {
        await onCreate(form);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!event) return;
    setIsSubmitting(true);
    try {
      await onDelete(event.id);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAllDayChange = (checked: boolean) => {
    setForm(prev => {
      if (checked) {
        const dateStr = prev.start_time ? prev.start_time.split('T')[0] + 'T00:00' : '';
        return { ...prev, is_all_day: true, end_time: dateStr };
      }
      return { ...prev, is_all_day: false };
    });
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.header}>
          <h2>
            {!event ? 'Create Event' : showEditForm ? 'Edit Event' : 'Event Details'}
          </h2>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {event && !showDeleteConfirm && !showEditForm ? (
          <div className={styles.eventView}>
            <div className={styles.eventHeader} style={{ borderLeftColor: event.color }}>
              <div className={styles.eventStatus}>
                {isPastEvent && <span className={styles.pastBadge}>Past Event</span>}
                {isFutureEvent && !isPastEvent && <span className={styles.upcomingBadge}>Upcoming</span>}
              </div>
              <div className={styles.eventTitle}>{event.title}</div>
              {event.description && <p className={styles.eventDescription}>{event.description}</p>}
              <div className={styles.eventMeta}>
                <span className={styles.eventTime}>
                  {event.is_all_day ? 'All Day' : `${format(eventStartDate!, 'MMM d, yyyy h:mm a')} - ${format(eventEndDate!, 'h:mm a')}`}
                </span>
                {event.location && (
                  <span className={styles.eventLocation}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 1118 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    {event.location}
                  </span>
                )}
                {event.assigned_to_name && (
                  <span className={styles.eventAssignee}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    {event.assigned_to_name}
                  </span>
                )}
              </div>
            </div>
            <div className={styles.viewActions}>
              {canDelete && (
                <button className={styles.deleteBtn} onClick={() => setShowDeleteConfirm(true)}>Delete</button>
              )}
              {canEdit && (
                <button className={styles.editBtn} onClick={() => setShowEditForm(true)}>Edit</button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.field}>
              <label htmlFor="title">Title *</label>
              <input
                type="text"
                id="title"
                value={form.title}
                onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="Event title"
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                value={form.description}
                onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                placeholder="Add description"
                rows={3}
              />
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label htmlFor="start_time">Start *</label>
                <input
                  type={form.is_all_day ? 'date' : 'datetime-local'}
                  id="start_time"
                  value={form.start_time}
                  onChange={e => setForm(p => ({ ...p, start_time: e.target.value }))}
                  required
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="end_time">End</label>
                <input
                  type={form.is_all_day ? 'date' : 'datetime-local'}
                  id="end_time"
                  value={form.end_time}
                  onChange={e => setForm(p => ({ ...p, end_time: e.target.value }))}
                  min={form.start_time}
                />
              </div>
            </div>

            <div className={styles.checkboxRow}>
              <label className={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={form.is_all_day}
                  onChange={e => handleAllDayChange(e.target.checked)}
                />
                <span>All day event</span>
              </label>
            </div>

            <div className={styles.field}>
              <label htmlFor="location">Location</label>
              <input
                type="text"
                id="location"
                value={form.location}
                onChange={e => setForm(p => ({ ...p, location: e.target.value }))}
                placeholder="Add location"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="assigned_to">Assign to</label>
              <select
                id="assigned_to"
                value={form.assigned_to}
                onChange={e => setForm(p => ({ ...p, assigned_to: e.target.value }))}
              >
                <option value="">Unassigned</option>
                {members.map(m => (
                  <option key={m.user_id} value={m.user_id}>{m.full_name}</option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label>Color</label>
              <div className={styles.colorGrid}>
                {PRESET_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    className={`${styles.colorSwatch} ${form.color === color ? styles.colorSelected : ''}`}
                    style={{ background: color }}
                    onClick={() => setForm(p => ({ ...p, color }))}
                    aria-label={`Select color ${color}`}
                  />
                ))}
                <input
                  type="color"
                  value={form.color}
                  onChange={e => setForm(p => ({ ...p, color: e.target.value }))}
                  className={styles.colorInput}
                />
              </div>
            </div>

            <div className={styles.actions}>
              {event && canDelete && (
                <button
                  type="button"
                  className={styles.dangerBtn}
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={isSubmitting}
                >
                  Delete
                </button>
              )}
              <div className={styles.actionGroup}>
                <button type="button" className={styles.cancelBtn} onClick={onClose}>Cancel</button>
                <button type="submit" className={styles.submitBtn} disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : event ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </div>
          </form>
        )}

        {showDeleteConfirm && (
          <div className={styles.deleteConfirm}>
            <p>Are you sure you want to delete "{event?.title}"?</p>
            <div className={styles.confirmActions}>
              <button className={styles.cancelBtn} onClick={() => setShowDeleteConfirm(false)}>Cancel</button>
              <button className={styles.confirmDeleteBtn} onClick={handleDelete} disabled={isSubmitting}>
                Delete Event
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}