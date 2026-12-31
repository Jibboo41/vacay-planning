import { useContext, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { MobileLayoutContext } from '../app/layout';
import { calendarViewport, type CalendarDay } from '../core/calendar';
import { calendarSpan, daySwipe, dayWheelGesture, readCalendarView, saveCalendarView } from '../core/calendarView';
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

export function useCalendarViewport(days: CalendarDay[], tripId: string | null, hourHeight: number, dragging: boolean) {
  // CalendarScreen is keyed by trip. Read once, before the grid lays out its columns.
  const [saved] = useState(() => readCalendarView(tripId));
  const mobile = useContext(MobileLayoutContext);
  const [preferredSpan, setSpan] = useState(() => saved?.span ?? (window.innerWidth < 650 ? 1 : window.innerWidth < 1100 ? 3 : 7));
  const span = calendarSpan(preferredSpan, mobile);
  const activeDayKey = useTripStore(state => state.activeDayKey);
  const setActiveDayKey = useTripStore(state => state.setActiveDayKey);
  const selected = Math.max(0, days.findIndex(day => day.dateKey === activeDayKey));
  const selectedDate = days[selected]?.dateKey;
  // A vertical pan can restore an old horizontal offset on mobile. Keep Day
  // view one column wide and expose adjacent drop targets only during a drag.
  const singleColumn = mobile && span === 1 && !dragging;
  const gridDays = singleColumn ? days.slice(selected, selected + 1) : days;
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ first: 0, last: span - 1 });
  const initialized = useRef<HTMLDivElement | null>(null);
  const columnWidth = useRef(0);

  const remember = useEffectEvent(() => {
    const el = scroller.current;
    if (!el || !tripId || !selectedDate || !columnWidth.current) return;
    // Measure from the selected date in columns so resizing or inserting earlier days
    // doesn't move the user to a different date or discard a partially visible day.
    const keepOffset = span !== 1 && measure(el).column === columnWidth.current;
    const offset = keepOffset ? el.scrollLeft / columnWidth.current - selected : 0;
    saveCalendarView(tripId, { span: preferredSpan, date: selectedDate, offset, top: Math.max(0, el.scrollTop) });
  });

  useLayoutEffect(() => {
    window.addEventListener('pagehide', remember);
    return () => {
      window.removeEventListener('pagehide', remember);
      remember();
    };
  }, []);

  function jump(index: number) {
    const el = scroller.current;
    if (!el || !days[index]) return;
    if (!singleColumn) el.scrollLeft = measure(el).column * index;
    setActiveDayKey(days[index].dateKey);
  }

  const scrollDay = useEffectEvent((direction: number) => {
    const el = scroller.current;
    if (!el || !direction) return;
    if (mobile) return jump(selected + direction);
    const { column } = measure(el);
    el.scrollTo({
      left: (Math.round(el.scrollLeft / column) + direction) * column,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  });

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || span !== 1 || days.length < 2) return;
    const step = dayWheelGesture();
    const onWheel = (event: WheelEvent) => {
      if (el.dataset.drag || event.ctrlKey || event.defaultPrevented || !event.cancelable) return;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (!horizontal && !event.shiftKey) return;
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
        event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? el.clientWidth : 1;
      scrollDay(step((horizontal ? event.deltaX : event.deltaY) * unit, event.timeStamp));
    };

    let swipe: ReturnType<typeof daySwipe> | undefined;
    let startTop = 0;
    const cancelSwipe = () => { swipe = undefined; };
    const onTouchStart = (event: TouchEvent) => {
      const grip = event.target instanceof Element && event.target.closest('.cal-move');
      startTop = el.scrollTop;
      swipe = !grip && event.touches.length === 1
        ? daySwipe(event.touches[0], measure(el).column, event.timeStamp) : undefined;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (el.dataset.drag || event.touches.length !== 1) cancelSwipe();
      else swipe?.(event.touches[0]);
    };
    const onTouchEnd = (event: TouchEvent) => {
      const direction = swipe?.(event.changedTouches[0], event.timeStamp);
      cancelSwipe();
      if (!direction || el.scrollTop !== startTop || el.dataset.drag || event.defaultPrevented) return;
      if (event.cancelable) event.preventDefault();
      scrollDay(direction);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', cancelSwipe);
    // Scrolling (including the nested Any time row) claims the entire touch sequence.
    el.addEventListener('scroll', cancelSwipe, true);
    el.addEventListener('pointercancel', cancelSwipe);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', cancelSwipe);
      el.removeEventListener('scroll', cancelSwipe, true);
      el.removeEventListener('pointercancel', cancelSwipe);
    };
  }, [span, days.length]);

  function onScroll() {
    const el = scroller.current;
    if (!el || singleColumn) return;
    const { column, width } = measure(el);
    const { first, last, active } = calendarViewport(days.length, column, width, el.scrollLeft, selected);
    if (view.first !== first || view.last !== last) setView({ first, last });
    if (!el.dataset.drag && active !== selected) setActiveDayKey(days[active].dateKey);
  }

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (initialized.current !== el) {
      initialized.current = el;
      const index = saved ? days.findIndex(day => day.dateKey === saved.date) : -1;
      if (saved && index >= 0) {
        columnWidth.current = measure(el).column;
        if (!singleColumn) el.scrollLeft = (index + (span === 1 ? 0 : saved.offset)) * columnWidth.current;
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
    if (singleColumn) {
      columnWidth.current = measure(el).column;
      return;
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
  }, [activeDayKey, selectedDate, selected, days, span, singleColumn, hourHeight, setActiveDayKey, saved]);

  // A layout switch renders the new calendar before the previous one's cleanup.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || activeDayKey !== selectedDate) return;
    remember();
    el.addEventListener('scrollend', remember);
    return () => el.removeEventListener('scrollend', remember);
  }, [preferredSpan, selectedDate, activeDayKey]);

  const { first, last } = singleColumn ? { first: selected, last: selected } : view;
  return { scroller, mobile, span, setSpan, selected, selectedDate, gridDays, first, last, jump, onScroll };
}
