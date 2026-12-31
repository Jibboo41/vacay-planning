import { isDayKey } from './timelineDetails';

interface CalendarView {
  span: number;
  date: string;
  offset: number;
  top: number;
}

type SwipePoint = { clientX: number; clientY: number };

/** Once the finger starts scrolling hours, a sideways drift can't change the date. */
export function daySwipe({ clientX, clientY }: SwipePoint) {
  let vertical = false;
  return (point: SwipePoint) => {
    const dx = clientX - point.clientX;
    const dy = Math.abs(clientY - point.clientY);
    if (dy >= 12 && dy >= Math.abs(dx)) vertical = true;
    if (vertical || Math.abs(dx) < 80 || Math.abs(dx) < 2 * dy) return 0;
    return Math.sign(dx);
  };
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
    if (view && [1, 3, 7].includes(view.span) && isDayKey(view.date) &&
        Number.isFinite(view.offset) && Number.isFinite(view.top) && view.top >= 0) return view;
  } catch { /* Missing or unavailable session storage uses the normal starting view. */ }
}

export function saveCalendarView(tripId: string, view: CalendarView) {
  try {
    sessionStorage.setItem(`vacay:calendar:${tripId}`, JSON.stringify(view));
  } catch { /* Navigation still works when the browser blocks storage. */ }
}
