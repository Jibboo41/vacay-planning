import { isDayKey } from './timelineDetails';

interface CalendarView {
  span: number;
  date: string;
  offset: number;
  top: number;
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
