import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { calendarUpdate, changeCalendarDates, SNAP_MINUTES, type CalendarAction, type CalendarDates } from '../core/calendar';
import type { TimelineEntry } from '../core/timelineDetails';
import { useTripStore } from '../store/useTripStore';

interface DragPreview {
  entry: TimelineEntry;
  dates?: CalendarDates;
  error?: string;
  day: string;
  action: CalendarAction;
}

const snap = (minutes: number) => Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;

/** Keep writes out of pointermove. The store publishes a single optimistic update on release. */
export function useCalendarDrag() {
  const session = useRef<(() => void) | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<DragPreview | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => () => session.current?.(), []);
  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(''), 4000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  async function commit({ entry, dates, error, day }: DragPreview) {
    if (error) return setMessage(error);
    if (!dates || (entry.startDate === dates.startDate && entry.endDate === dates.endDate)) return;
    const { currentTripId, items, updateItem, setActiveDayKey } = useTripStore.getState();
    const current = items.find(item => item.id === entry.id);
    if (!current || current.startDate !== entry.startDate || current.endDate !== entry.endDate) {
      setMessage('This event changed. Please move it again.');
      return;
    }
    const saved = await updateItem(entry.id, calendarUpdate(items, entry, dates));
    if (currentTripId !== useTripStore.getState().currentTripId) return;
    if (saved) setActiveDayKey(day);
    else if (!useTripStore.getState().lastSaveError) setMessage('Couldn’t save the time change. Please try again.');
  }

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, entry: TimelineEntry, sourceDay: string, timed: boolean) {
    if (session.current || !event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    const button = event.currentTarget;
    const handle = (event.target as Element).closest<HTMLElement>('[data-edge], .cal-move');
    // On phones, swiping the body scrolls the schedule. Only a grip starts a drag.
    if (event.pointerType === 'touch' && !handle) return;
    const scroll = button.closest<HTMLElement>('.cal-scroll')!;
    const column = scroll.querySelector<HTMLElement>('.cal-day')!;
    const edge = handle?.dataset.edge;
    const action: CalendarAction = edge === 'start' || edge === 'end' ? edge : 'move';
    const { pointerId, clientX: startX, clientY: startY } = event;
    const initialTop = column.getBoundingClientRect().top;
    let x = startX, y = startY, frame = 0;
    let started = false;
    let preview: DragPreview | null = null;
    let lastDelta: number | null = null;
    button.setPointerCapture(pointerId);

    function position() {
      const bounds = scroll.getBoundingClientRect();
      const header = scroll.querySelector('.cal-head')!.getBoundingClientRect();
      const flexible = scroll.querySelector('.cal-flexible')?.getBoundingClientRect();
      const top = flexible?.bottom ?? header.bottom;
      const rect = column.getBoundingClientRect();
      const left = bounds.left + scroll.querySelector('.cal-gutter')!.clientWidth;
      const target = Array.from(scroll.querySelectorAll<HTMLElement>('.cal-date')).find(el => {
        const box = el.getBoundingClientRect();
        return box.left <= x && box.right > x;
      });
      const adjacent = action === 'move' && document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-adjacent-day]')?.dataset.adjacentDay;
      const day = adjacent || target?.dataset.date;
      if (!day || (!adjacent && (x < left || x > bounds.right || y < (action === 'move' ? header.top : top) || y > bounds.bottom))) {
        preview = null;
        setDrag({ entry, action, day: '', error: 'Drop inside the calendar or release to cancel.' });
        return;
      }
      const perPixel = 1440 / rect.height;
      let delta: number | null;
      if (adjacent || (action === 'move' && y < top)) {
        delta = null;
      } else if (timed) {
        // Keep the exact grab offset, including when scrolling or grabbing a continuation.
        delta = snap((y - startY + initialTop - rect.top) * perPixel);
      } else {
        delta = Math.max(0, Math.min(1440 - SNAP_MINUTES, snap((y - rect.top) * perPixel)));
      }
      if (day === preview?.day && lastDelta === delta) return;
      lastDelta = delta;
      try {
        const dates = changeCalendarDates(entry, action, sourceDay, day, delta);
        preview = { entry, action, day, dates };
      } catch (cause) {
        preview = { entry, action, day, error: cause instanceof Error ? cause.message : 'Invalid date.' };
      }
      setDrag(preview);
    }

    function autoScroll() {
      const bounds = scroll.getBoundingClientRect();
      const top = (scroll.querySelector('.cal-flexible') ?? scroll.querySelector('.cal-head')!).getBoundingClientRect().bottom;
      const left = bounds.left + scroll.querySelector('.cal-gutter')!.clientWidth;
      const edge = 36;
      const dx = x > bounds.right - edge && x > startX ? 8 : x < left + edge && x < startX ? -8 : 0;
      const dy = y > bounds.bottom - edge && y > startY ? 8 : y < top + edge && y < startY ? -8 : 0;
      if ((dx || dy) && x >= left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom) {
        scroll.scrollBy(dx, y < top ? 0 : dy);
      }
      frame = requestAnimationFrame(autoScroll);
    }

    function move(pointer: PointerEvent) {
      if (pointer.pointerId !== pointerId) return;
      x = pointer.clientX;
      y = pointer.clientY;
      if (!started) {
        if (Math.hypot(x - startX, y - startY) < 5) return;
        started = true;
        suppressClick.current = true;
        setMessage('');
        scroll.addEventListener('scroll', position);
        frame = requestAnimationFrame(autoScroll);
      }
      position();
    }

    function end() {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('blur', end);
      button.removeEventListener('lostpointercapture', end);
      scroll.removeEventListener('scroll', position);
      cancelAnimationFrame(frame);
      session.current = null;
      setDrag(null);
    }
    function cancel(pointer: PointerEvent) {
      if (pointer.pointerId === pointerId) end();
    }
    function escape(key: KeyboardEvent) {
      if (key.key === 'Escape') end();
    }
    function drop(pointer: PointerEvent) {
      if (pointer.pointerId !== pointerId) return;
      if (started) move(pointer);
      end();
      if (preview) void commit(preview);
    }

    session.current = end;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape);
    window.addEventListener('blur', end);
    button.addEventListener('lostpointercapture', end);
  }

  return { drag, startDrag, message, suppressClick };
}
