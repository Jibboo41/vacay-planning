import { useLayoutEffect, useRef, useState } from 'react';
import { calendarViewport, type CalendarDay } from '../core/calendar';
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

export function useCalendarViewport(days: CalendarDay[], span: number, hourHeight: number) {
  const activeDayKey = useTripStore(state => state.activeDayKey);
  const setActiveDayKey = useTripStore(state => state.setActiveDayKey);
  const selected = Math.max(0, days.findIndex(day => day.dateKey === activeDayKey));
  const selectedDate = days[selected]?.dateKey;
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ first: 0, last: span - 1 });
  const initialized = useRef<HTMLDivElement | null>(null);
  const columnWidth = useRef(0);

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
    if (activeDayKey !== selectedDate) setActiveDayKey(selectedDate);
    if (initialized.current !== el) {
      const first = Math.min(selected, Math.max(0, days.length - span));
      el.scrollTop = startHour(days.slice(first, first + span)) * hourHeight;
      initialized.current = el;
    }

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
  }, [activeDayKey, selectedDate, selected, days, span, hourHeight, setActiveDayKey]);

  return { scroller, selected, selectedDate, ...view, jump, onScroll };
}
