import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  calendarChange, calendarSelection, calendarTitle, calendarUndoUpdate, calendarUpdate, changeCalendarDates,
  slotMinute, snapMinutes, type CalendarAction, type CalendarDates,
} from '../core/calendar';
import { isDayKey, type TimelineEntry } from '../core/timelineDetails';
import { useTripStore } from '../store/useTripStore';

interface DragPreview {
  entry: TimelineEntry;
  dates?: ReturnType<typeof changeCalendarDates>;
  error?: string;
  day: string;
  action: CalendarAction;
}

interface RecentChange {
  tripId: string;
  sourceDay: string;
  title: string;
  action: CalendarAction;
  change: ReturnType<typeof calendarChange>;
}

export function gridMinute(rect: DOMRect, y: number) {
  return (y - rect.top) * 1440 / rect.height;
}

/** Share pointer capture, scrolling and cancellation between existing events and empty slots. */
export function useCalendarDrag(onSelect: (dates: CalendarDates) => void) {
  const session = useRef<(() => void) | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<DragPreview | null>(null);
  const [selection, setSelection] = useState<CalendarDates | null>(null);
  const [message, setMessage] = useState('');
  const [recent, setRecent] = useState<RecentChange | null>(null);
  const dismissUndo = useCallback(() => setRecent(null), []);
  const operation = useRef(0);
  useEffect(() => () => {
    session.current?.();
    operation.current++;
  }, []);
  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(''), 4000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  async function commit({ entry, dates, error, day, action }: DragPreview, sourceDay: string) {
    if (error) return setMessage(error);
    if (!dates || (entry.startDate === dates.startDate && entry.endDate === dates.endDate)) return;
    const { currentTripId, items, updateItem, setActiveDayKey } = useTripStore.getState();
    const current = items.find(item => item.id === entry.id);
    if (!currentTripId || !current || current.startDate !== entry.startDate || current.endDate !== entry.endDate ||
        (dates.activityBooking && current.activityBooking !== entry.activityBooking)) {
      setMessage('This event changed. Please move it again.');
      return;
    }
    const update = calendarUpdate(items, entry, dates);
    const change = calendarChange(current, update);
    // A slower write must not replace the undo for a more recent drag.
    const request = ++operation.current;
    setRecent(null);
    const saved = await updateItem(entry.id, update);
    if (request !== operation.current || currentTripId !== useTripStore.getState().currentTripId) return;
    if (saved) {
      setActiveDayKey(day);
      setRecent({ tripId: currentTripId, sourceDay, title: calendarTitle(entry), action, change });
    } else if (!useTripStore.getState().lastSaveError) setMessage('Couldn’t save the time change. Please try again.');
  }

  async function undo() {
    if (!recent || session.current) return;
    const { tripId, sourceDay, action, change } = recent;
    const { currentTripId, items, updateItem, setActiveDayKey } = useTripStore.getState();
    setRecent(null);
    if (currentTripId !== tripId) return;
    const restore = calendarUndoUpdate(items.find(item => item.id === change.id), change);
    if (!restore) {
      setMessage('This event changed. Undo is no longer available.');
      return;
    }
    const request = ++operation.current;
    const saved = await updateItem(change.id, restore);
    if (request !== operation.current || tripId !== useTripStore.getState().currentTripId) return;
    if (saved) {
      setActiveDayKey(sourceDay);
      setMessage(action === 'move' ? 'Move undone' : 'Resize undone');
    } else {
      // The store rolls a failed write back. Allow a retry while the change still matches.
      setRecent(recent);
    }
  }

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, sourceDay: string, entry?: TimelineEntry, timed = false) {
    if (session.current || !event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    const button = event.currentTarget;
    const handle = (event.target as Element).closest<HTMLElement>('[data-edge], .cal-move');
    // On phones, swiping the body scrolls the schedule. Only a grip starts a drag.
    if (entry && event.pointerType === 'touch' && !handle) return;
    const scroll = button.closest<HTMLElement>('.cal-scroll')!;
    const column = scroll.querySelector<HTMLElement>('.cal-day')!;
    const edge = handle?.dataset.edge;
    const action: CalendarAction = edge === 'start' || edge === 'end' ? edge : 'move';
    const { pointerId, clientX: startX, clientY: startY } = event;
    const singleDay = scroll.dataset.span === '1';
    const startLeft = scroll.scrollLeft;
    const touchDay = singleDay && event.pointerType === 'touch';
    let minX = startX, maxX = startX;
    const initial = column.getBoundingClientRect();
    const anchor = { day: sourceDay, minute: gridMinute(initial, startY) };
    const holdToSelect = !entry && event.pointerType === 'touch';
    let holdTimer = 0;
    let x = startX, y = startY, frame = 0;
    let started = false;
    let preview: DragPreview | null = null;
    let range: CalendarDates | null = null;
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
      const adjacent = entry && action === 'move' && document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-adjacent-day]')?.dataset.adjacentDay;
      const day = adjacent || target?.dataset.date;
      if (!entry) {
        const inside = day && isDayKey(day) && x >= left && x <= bounds.right && y >= top && y <= bounds.bottom;
        const next = inside ? calendarSelection(anchor, { day, minute: gridMinute(rect, y) }) : null;
        if (next?.startDate !== range?.startDate || next?.endDate !== range?.endDate) {
          range = next;
          setSelection(range);
        }
        return;
      }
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
        delta = snapMinutes((y - startY + initial.top - rect.top) * perPixel);
      } else {
        delta = slotMinute(gridMinute(rect, y));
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
      // The move grip sits inside the scroll zone. Require a deliberate approach
      // to the edge so a vertical drag on the grip can't move to another date.
      const right = touchDay ? x - minX >= edge : x > startX;
      const leftward = touchDay ? maxX - x >= edge : x < startX;
      const dx = x > bounds.right - edge && right ? 8 : x < left + edge && leftward ? -8 : 0;
      const dy = y > bounds.bottom - edge && y > startY ? 8 : y < top + edge && y < startY ? -8 : 0;
      if ((dx || dy) && x >= left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom) {
        scroll.scrollBy(dx, y < top ? 0 : dy);
      }
      frame = requestAnimationFrame(autoScroll);
    }

    function begin() {
      started = true;
      suppressClick.current = true;
      setMessage('');
      scroll.addEventListener('scroll', position);
      frame = requestAnimationFrame(autoScroll);
      position();
    }

    function move(pointer: PointerEvent) {
      if (pointer.pointerId !== pointerId) return;
      x = pointer.clientX;
      y = pointer.clientY;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      if (!started) {
        if (Math.hypot(x - startX, y - startY) < (holdToSelect ? 9 : 5)) return;
        // A normal finger swipe scrolls. Holding first reserves the gesture for selection.
        if (holdToSelect) return end();
        // Day view handles sideways swipes itself, including over a resize strip.
        if (edge && touchDay && Math.abs(x - startX) > Math.abs(y - startY)) return end();
        return begin();
      }
      position();
    }

    function preventScroll(touch: TouchEvent) {
      if (started && touch.cancelable) touch.preventDefault();
    }

    function end() {
      clearTimeout(holdTimer);
      window.removeEventListener('touchmove', preventScroll);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('blur', end);
      button.removeEventListener('lostpointercapture', end);
      scroll.removeEventListener('scroll', position);
      cancelAnimationFrame(frame);
      // A successful move selects its destination after saving. Until then,
      // keep the original day aligned, including on cancellation.
      if (started && singleDay && scroll.scrollLeft !== startLeft) scroll.scrollLeft = startLeft;
      session.current = null;
      setDrag(null);
      setSelection(null);
    }
    function cancel(pointer: PointerEvent) {
      if (pointer.pointerId === pointerId) end();
    }
    function escape(key: KeyboardEvent) {
      if (key.key === 'Escape') end();
    }
    function drop(pointer: PointerEvent) {
      if (pointer.pointerId !== pointerId) return;
      if (started || !entry) move(pointer);
      if (session.current !== end) return;
      end();
      if (!entry) {
        const dates = started ? range : calendarSelection(anchor);
        if (dates) onSelect(dates);
      } else if (preview) void commit(preview, sourceDay);
    }

    session.current = end;
    if (holdToSelect) {
      window.addEventListener('touchmove', preventScroll, { passive: false });
      holdTimer = window.setTimeout(begin, 350);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape);
    window.addEventListener('blur', end);
    button.addEventListener('lostpointercapture', end);
  }

  return { drag, selection, startDrag, message, suppressClick, recent, undo, dismissUndo };
}
