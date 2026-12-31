import { isDayKey } from './timelineDetails';

interface CalendarView {
  span: number;
  date: string;
  offset: number;
  top: number;
}

type SwipePoint = { clientX: number; clientY: number };

/** A swipe must stay close to horizontal for its entire path, even if it curves back. */
export function daySwipe({ clientX, clientY }: SwipePoint, columnWidth: number) {
  const minimum = Math.min(200, Math.max(116, columnWidth * 0.4));
  let cancelled = false;
  return (point: SwipePoint) => {
    const dx = clientX - point.clientX;
    const dy = Math.abs(clientY - point.clientY);
    // Allow a little initial finger jitter, then reject diagonal or vertical travel.
    if (dy > 32 || (dy >= 10 && dy * 3 > Math.abs(dx))) cancelled = true;
    if (cancelled || Math.abs(dx) < minimum || Math.abs(dx) < 4 * dy) return 0;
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
