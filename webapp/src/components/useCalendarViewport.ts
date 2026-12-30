import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { calendarViewport, type CalendarDay } from '../core/calendar';
import { dayWheelGesture, readCalendarView, saveCalendarView } from '../core/calendarView';
import { useTripStore } from '../store/useTripStore';

function measure(scroll: HTMLElement) {
  const gutter = scroll.querySelector('.cal-gutter')!.clientWidth;
  const column = scroll.querySelector('.cal-date')!.getBoundingClientRect().width;
  return { column, width: scroll.clientWidth - gutter };
}

function startHour(days: CalendarDay[]) {
  const events = days.flatMap(day => day.timed);
  const starts = events.filter(event => !event.fromPrevious).map(event => event.start);
  if (!starts.length) return events.length ? 0 : 8;
  return Math.max(0, Math.floor(Math.min(...starts) / 60) - 1);
}

export function useCalendarViewport(days: CalendarDay[], tripId: string | null, hourHeight: number) {
  // CalendarScreen is keyed by trip. Read once, before the grid lays out its columns.
  const [saved] = useState(() => readCalendarView(tripId));
  const [span, setSpan] = useState(() => saved?.span ?? (window.innerWidth < 650 ? 1 : window.innerWidth < 1100 ? 3 : 7));
  const activeDayKey = useTripStore(state => state.activeDayKey);
  const setActiveDayKey = useTripStore(state => state.setActiveDayKey);
  const selected = Math.max(0, days.findIndex(day => day.dateKey === activeDayKey));
  const selectedDate = days[selected]?.dateKey;
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ first: 0, last: span - 1 });
  const initialized = useRef<HTMLDivElement | null>(null);
  const columnWidth = useRef(0);

  const remember = useEffectEvent(() => {
    const el = scroller.current;
    if (!el || !tripId || !selectedDate || !columnWidth.current) return;
    // Measure from the selected date in columns so resizing or inserting earlier days
    // doesn't move the user to a different date or discard a partially visible day.
    const offset = span === 1 ? 0 : el.scrollLeft / columnWidth.current - selected;
    saveCalendarView(tripId, { span, date: selectedDate, offset, top: Math.max(0, el.scrollTop) });
  });

  useLayoutEffect(() => {
    window.addEventListener('pagehide', remember);
    return () => {
      window.removeEventListener('pagehide', remember);
      remember();
    };
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || span !== 1 || days.length < 2) return;
    const step = dayWheelGesture();
    // Native snapping handles touch. Wheel momentum can skip several snap points.
    function onWheel(event: WheelEvent) {
      if (!el || el.dataset.drag || event.ctrlKey || event.defaultPrevented || !event.cancelable) return;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (!horizontal && !event.shiftKey) return;
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
        event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? el.clientWidth : 1;
      const direction = step((horizontal ? event.deltaX : event.deltaY) * unit, event.timeStamp);
      if (!direction) return;
      const { column } = measure(el);
      el.scrollTo({
        left: (Math.round(el.scrollLeft / column) + direction) * column,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [span, days.length]);

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    const { column, width } = measure(el);
    const { first, last, active } = calendarViewport(days.length, column, width, el.scrollLeft, selected);
    if (view.first !== first || view.last !== last) setView({ first, last });
    if (!el.dataset.drag && active !== selected) setActiveDayKey(days[active].dateKey);
  }

  function jump(index: number) {
    const el = scroller.current;
    if (!el || !days[index]) return;
    const { column } = measure(el);
    el.scrollLeft = column * index;
    setActiveDayKey(days[index].dateKey);
  }

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (initialized.current !== el) {
      initialized.current = el;
      const index = saved ? days.findIndex(day => day.dateKey === saved.date) : -1;
      if (saved && index >= 0) {
        columnWidth.current = measure(el).column;
        el.scrollLeft = (index + (span === 1 ? 0 : saved.offset)) * columnWidth.current;
        el.scrollTop = saved.top;
        if (activeDayKey !== saved.date) {
          setActiveDayKey(saved.date);
          return;
        }
      } else {
        const first = Math.min(selected, Math.max(0, days.length - span));
        el.scrollTop = startHour(days.slice(first, first + span)) * hourHeight;
      }
    }
    if (activeDayKey !== selectedDate) setActiveDayKey(selectedDate);

    // Realign after a zoom or resize, but leave partial columns alone while swiping.
    const reveal = () => {
      const { column, width } = measure(el);
      const visible = () => calendarViewport(days.length, column, width, el.scrollLeft, selected);
      if (column !== columnWidth.current || visible().active !== selected) {
        columnWidth.current = column;
        el.scrollLeft = selected * column;
      }
      const { first, last } = visible();
      setView(view => view.first === first && view.last === last ? view : { first, last });
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeDayKey, selectedDate, selected, days, span, hourHeight, setActiveDayKey, saved]);

  return { scroller, span, setSpan, selected, selectedDate, ...view, jump, onScroll };
}
