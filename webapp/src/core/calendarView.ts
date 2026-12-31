import { isDayKey } from './timelineDetails';

interface CalendarView {
  span: number;
  date: string;
  offset: number;
  top: number;
}

type SwipePoint = { clientX: number; clientY: number };

/** Recognize a horizontal swipe or a shorter flick, once per touch on release. */
export function daySwipe({ clientX, clientY }: SwipePoint, columnWidth: number, startedAt?: number) {
  const minimum = Math.min(88, Math.max(56, columnWidth * 0.2));
  let cancelled = false;
  return (point: SwipePoint, time?: number) => {
    const dx = clientX - point.clientX;
    const distance = Math.abs(dx);
    const dy = Math.abs(clientY - point.clientY);
    // Once a gesture goes vertical or diagonal, curving sideways cannot change days.
    // A natural thumb arc can drift farther vertically on a longer swipe.
    if (dy >= 14 && distance < 2.25 * dy) cancelled = true;
    if (cancelled || distance < 2.5 * dy) return 0;
    // Browsers may round both timestamps to the same value for a fast flick.
    const flick = startedAt !== undefined && time !== undefined &&
      time >= startedAt && time - startedAt <= 160 && distance >= 44;
    if (distance < minimum && !flick) return 0;
    return Math.sign(dx);
  };
}

export function calendarSpan(preference: number, mobile: boolean) {
  if (preference === 1) return 1;
  if (mobile) return 2;
  return preference === 2 ? 3 : preference;
}

/** Count the small deltas and trailing momentum from a trackpad swipe as one day. */
export function dayWheelGesture() {
  let lastTime = 0;
  let distance = 0;
  let stepped = false;
  return (delta: number, time: number) => {
    if (time - lastTime > 180) {
      distance = 0;
      stepped = false;
    }
    lastTime = time;
    distance += delta;
    if (stepped || Math.abs(distance) < 48) return 0;
    stepped = true;
    return Math.sign(distance);
  };
}

export function readCalendarView(tripId: string | null): CalendarView | undefined {
  if (!tripId) return;
  try {
    const view = JSON.parse(sessionStorage.getItem(`vacay:calendar:${tripId}`) ?? 'null');
    if (view && [1, 2, 3, 7].includes(view.span) && isDayKey(view.date) &&
        Number.isFinite(view.offset) && Number.isFinite(view.top) && view.top >= 0) return view;
  } catch { /* Missing or unavailable session storage uses the normal starting view. */ }
}

export function saveCalendarView(tripId: string, view: CalendarView) {
  try {
    sessionStorage.setItem(`vacay:calendar:${tripId}`, JSON.stringify(view));
  } catch { /* Navigation still works when the browser blocks storage. */ }
}
