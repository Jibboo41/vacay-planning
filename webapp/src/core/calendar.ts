import { formatTimelineDayLabel, groupTimeline, isDayKey, timelineDayKey, timelineOrder, type DayGroup, type TimelineEntry } from './timelineDetails';
import type { ItineraryItem } from './models';
import { rescheduleBooking, supportsActivityBooking, validateActivityBooking } from './activityBooking';

const DEFAULT_DURATION_MINUTES = 150;
const DAY = 24 * 60;

export interface CalendarBlock {
  entry: TimelineEntry;
  start: number;
  end: number;
  estimated: boolean;
  fromPrevious: boolean;
  toNext: boolean;
  column: number;
  columns: number;
}

export interface CalendarDay {
  dateKey: string;
  label: string;
  flexible: TimelineEntry[];
  timed: CalendarBlock[];
}

/** Keep the selected date while its column is in view, allowing partial columns. */
export function calendarViewport(count: number, column: number, width: number, scrollLeft: number, selected: number) {
  const clamp = (index: number) => Math.min(count - 1, Math.max(0, index));
  const first = clamp(Math.round(scrollLeft / column));
  const last = Math.max(first, clamp(Math.round((scrollLeft + width) / column) - 1));
  return { first, last, active: selected >= first && selected <= last ? selected : first };
}

export function calendarMinutes(value?: string) {
  if (!value?.includes('T')) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getHours() * 60 + date.getMinutes();
}

// Count calendar days, independent of daylight saving changes.
function dayOffset(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / 86_400_000;
}

export function adjacentDate(key: string, direction: 1 | -1) {
  if (!isDayKey(key)) return undefined;
  return dateAt(key, direction * DAY).slice(0, 10);
}

export function splitStay(item: ItineraryItem) {
  return (item.type === 'hotel' || item.type === 'rental-car') && !!item.endDate &&
    timelineDayKey(item.startDate) !== timelineDayKey(item.endDate);
}

// Treat each displayed date as a 24-hour clock, even over a daylight saving boundary.
function dateAt(key: string, minute: number) {
  return new Date(Date.parse(key) + minute * 60_000).toISOString().slice(0, 19);
}

/** Suggest an end using the same wall-clock duration as the calendar grid. */
export function defaultEndFields(startDate: string, startTime: string, endDate = '') {
  if (!startTime || !isDayKey(startDate)) return { date: endDate || startDate, time: '' };
  const [hour, minute] = startTime.split(':').map(Number);
  const end = dateAt(startDate, hour * 60 + minute + DEFAULT_DURATION_MINUTES);
  // A same-day date alone must not turn an overnight suggestion into an end before the start.
  return { date: endDate > startDate ? endDate : end.slice(0, 10), time: end.slice(11, 16) };
}

export function calendarEnd(item: ItineraryItem) {
  const start = calendarMinutes(item.startDate);
  if (start === null || !isDayKey(timelineDayKey(item.startDate)) || splitStay(item) || calendarMinutes(item.endDate) !== null) return item.endDate;
  return dateAt(timelineDayKey(item.startDate), start + DEFAULT_DURATION_MINUTES);
}

export type CalendarAction = 'move' | 'start' | 'end';
export type CalendarDates = Pick<ItineraryItem, 'startDate' | 'endDate'>;
type CalendarAdjustment = CalendarDates & Pick<ItineraryItem, 'activityBooking'>;
export const SNAP_MINUTES = 15;
export const snapMinutes = (minutes: number) => Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
export const slotMinute = (minutes: number) => Math.max(0, Math.min(DAY - SNAP_MINUTES, snapMinutes(minutes)));

export interface CalendarPoint { day: string; minute: number }

/** Only a range sets an explicit end. The bottom grid line is next day's midnight. */
export function calendarSelection(anchor: CalendarPoint, focus?: CalendarPoint): CalendarDates {
  const at = ({ day, minute }: CalendarPoint) => dateAt(day, Math.max(0, Math.min(DAY, snapMinutes(minute))));
  if (focus) {
    const a = at(anchor);
    const b = at(focus);
    if (a !== b) return a < b ? { startDate: a, endDate: b } : { startDate: b, endDate: a };
  }
  return { startDate: dateAt(anchor.day, slotMinute(anchor.minute)) };
}

/** Clip the live selection to the hours visible in one calendar column. */
export function selectionBlock(selection: CalendarDates, day: string) {
  const { startDate, endDate } = selection;
  const first = startDate.slice(0, 10);
  const last = endDate?.slice(0, 10) ?? first;
  if (day < first || day > last) return;
  // These are wall-clock values from dateAt, including on a daylight saving boundary.
  const minutes = (value: string) => Number(value.slice(11, 13)) * 60 + Number(value.slice(14, 16));
  const start = day === first ? minutes(startDate) : 0;
  const end = !endDate ? start + SNAP_MINUTES : day === last ? minutes(endDate) : DAY;
  if (end > start) return { start, end };
}

/** The delta is relative to the grabbed segment, including for overnight events. */
export function changeCalendarDates(
  entry: TimelineEntry, action: CalendarAction, sourceDay: string, targetDay: string, minuteDelta: number | null,
): CalendarAdjustment {
  const { startDate, endDate } = entry;
  if (!isDayKey(sourceDay) || !isDayKey(targetDay)) throw new Error('Choose a valid date.');
  const days = dayOffset(sourceDay, targetDay);
  const delta = days * DAY + (minuteDelta ?? 0);
  const shift = (value: string, withTime = false) => {
    const minute = calendarMinutes(value);
    if (minute === null && !withTime) return dateAt(timelineDayKey(value), days * DAY).slice(0, 10);
    return dateAt(timelineDayKey(value), (minute ?? 0) + delta);
  };
  if (!delta && (minuteDelta === null || calendarMinutes(entry._renderDate) !== null)) return { startDate, endDate };
  const dates: CalendarAdjustment = { startDate, endDate };
  if (splitStay(entry)) {
    // A checkout/return is its own stop, not a continuation of a multi-day block.
    if (entry._isCheckout && endDate) dates.endDate = shift(endDate, minuteDelta !== null);
    else dates.startDate = shift(startDate, minuteDelta !== null);
  } else if (action === 'move') {
    dates.startDate = shift(startDate, minuteDelta !== null);
    if (endDate) {
      // Placing an untimed start on the clock must not add those hours to a known end.
      const dayChange = dayOffset(timelineDayKey(startDate), timelineDayKey(dates.startDate));
      const endMinute = calendarMinutes(endDate);
      if (endMinute === null || calendarMinutes(startDate) === null) {
        const shifted = dateAt(timelineDayKey(endDate), dayChange * DAY + (endMinute ?? 0));
        dates.endDate = endMinute === null ? shifted.slice(0, 10) : shifted;
      } else dates.endDate = shift(endDate);
    }
  } else {
    // Resizing an estimate fixes both endpoints, even when moving only the start.
    const end = calendarEnd(entry);
    if (!end || calendarMinutes(startDate) === null) throw new Error('Set a start time first.');
    if (action === 'start') dates.startDate = shift(startDate);
    dates.endDate = action === 'end' ? shift(end) : end;
  }
  const start = timelineDayKey(dates.startDate);
  const end = timelineDayKey(dates.endDate || '');
  const a = calendarMinutes(dates.startDate);
  const b = calendarMinutes(dates.endDate);
  const instant = action === 'move' && !splitStay(entry) && startDate === endDate && calendarMinutes(startDate) !== null;
  if (end && (end < start || (end === start && a !== null && b !== null && b <= a && !instant))) {
    throw new Error('The end must be after the start.');
  }
  if (start !== timelineDayKey(startDate) && supportsActivityBooking(entry.type) && entry.activityBooking) {
    const booking = rescheduleBooking(entry.activityBooking, dates.startDate);
    validateActivityBooking(booking, dates.startDate);
    if (booking !== entry.activityBooking) dates.activityBooking = booking;
  }
  return dates;
}

/** Share a time neighbor's sort order so the timeline's time tie-breaker places
 * the moved event without reordering any other manually arranged stops. */
export function calendarOrder(items: ItineraryItem[], value: string) {
  if (!items.some(item => item.sortOrder || item.endSortOrder)) return 0;
  const day = groupTimeline(items, {}, items.map(item => item.type)).find(group => group.dateKey === timelineDayKey(value));
  const timed = day?.items.filter(item => calendarMinutes(item._renderDate) !== null) ?? [];
  const neighbor = timed.find(item => item._renderDate >= value) ?? timed.at(-1);
  return neighbor ? timelineOrder(neighbor) : 0;
}

type CalendarTiming = CalendarAdjustment & Pick<ItineraryItem, 'sortOrder' | 'endSortOrder'>;

export function calendarUpdate(items: ItineraryItem[], entry: TimelineEntry, dates: CalendarAdjustment): CalendarTiming {
  const value = entry._isCheckout ? dates.endDate : dates.startDate;
  if (!value || value === entry._renderDate) return dates;
  const order = calendarOrder(items.filter(item => item.id !== entry.id), value);
  if (order === timelineOrder(entry)) return dates;
  if (entry._isCheckout) return { ...dates, endSortOrder: order };
  const update: CalendarTiming = { ...dates, sortOrder: order };
  if (splitStay(entry) && entry.endSortOrder == null) update.endSortOrder = timelineOrder(entry);
  return update;
}

/** Keep only the fields a drag can change. Explicit undefined clears a previously
 * missing end time or manual order when merged by the trip store. */
export function calendarChange(item: ItineraryItem, update: CalendarTiming) {
  const { id, type, startDate, endDate, sortOrder, endSortOrder } = item;
  const before = { startDate, endDate, sortOrder, endSortOrder };
  const previousBookBy = update.activityBooking && item.activityBooking?.bookBy;
  return { id, type, before, after: { ...before, ...update }, previousBookBy };
}

export function calendarUndoUpdate(item: ItineraryItem | undefined, change: ReturnType<typeof calendarChange>): CalendarTiming | null {
  const { id, type, before, after, previousBookBy } = change;
  if (!item || item.id !== id || item.type !== type ||
      item.startDate !== after.startDate || item.endDate !== after.endDate ||
      item.sortOrder !== after.sortOrder || item.endSortOrder !== after.endSortOrder) return null;
  // Restore only a deadline this drag changed. Keep subsequent booking edits.
  if (timelineDayKey(before.startDate) !== timelineDayKey(after.startDate) &&
      supportsActivityBooking(type) && item.activityBooking) {
    const current = item.activityBooking;
    const booking = previousBookBy && current.status === 'not-booked' && current.bookBy === after.activityBooking?.bookBy
      ? { ...current, bookBy: previousBookBy } : current;
    try { validateActivityBooking(booking, before.startDate); }
    catch { return null; }
    if (booking !== current) return { ...before, activityBooking: booking };
  }
  return before;
}

export function calendarTitle(entry: TimelineEntry) {
  if (entry.type === 'hotel') return `${entry._isCheckout ? 'Check-out' : 'Check-in'} · ${entry.title}`;
  if (entry.type === 'rental-car') return `${entry._isCheckout ? 'Return' : 'Pick-up'} · ${entry.title}`;
  return entry.title;
}

/** Reserve enough room for the label on a short event, without changing its time. */
export const MIN_BLOCK_MINUTES = 30;

function arrange(blocks: CalendarBlock[]) {
  blocks.sort((a, b) => a.start - b.start || b.end - a.end);
  let laneEnds: number[] = [];
  let groupStart = 0;
  function finishGroup(until: number) {
    for (let i = groupStart; i < until; i++) blocks[i].columns = laneEnds.length;
    groupStart = until;
    laneEnds = [];
  }
  blocks.forEach((block, index) => {
    if (laneEnds.every(end => end <= block.start)) finishGroup(index);
    const free = laneEnds.findIndex(end => end <= block.start);
    block.column = free < 0 ? laneEnds.length : free;
    laneEnds[block.column] = Math.max(block.end, block.start + MIN_BLOCK_MINUTES);
  });
  finishGroup(blocks.length);
}

/** Project the filtered timeline onto local clock times. Never write inferred times to the trip. */
export function buildCalendar(groups: DayGroup[]): CalendarDay[] {
  const days = new Map<string, CalendarDay>();
  function dayFor(dateKey: string) {
    if (!days.has(dateKey)) days.set(dateKey, { dateKey, label: formatTimelineDayLabel(dateKey), flexible: [], timed: [] });
    return days.get(dateKey)!;
  }
  for (const group of groups) dayFor(group.dateKey);

  for (const { dateKey, items } of groups) {
    for (const entry of items) {
      const start = calendarMinutes(entry._renderDate);
      const endDate = timelineDayKey(entry.endDate || '');
      const stay = splitStay(entry);
      if (start === null || !isDayKey(dateKey)) {
        dayFor(dateKey).flexible.push(entry);
        if (!stay && isDayKey(dateKey) && isDayKey(endDate) && endDate > dateKey) {
          for (const day of days.values()) {
            if (day.dateKey > dateKey && day.dateKey <= endDate) day.flexible.push(entry);
          }
        }
        continue;
      }

      // Overnight stays already have separate check-in and checkout entries on the timeline.
      const endTime = calendarMinutes(entry.endDate);
      const explicitEnd = endTime !== null && isDayKey(endDate) ? dayOffset(dateKey, endDate) * DAY + endTime : null;
      const estimated = !stay && explicitEnd === null;
      const end = stay ? start : Math.max(start, explicitEnd ?? start + DEFAULT_DURATION_MINUTES);
      const addBlock = (key: string, offset: number) => {
        dayFor(key).timed.push({
          entry, start: Math.max(0, start - offset), end: Math.min(DAY, end - offset),
          estimated, fromPrevious: offset > 0, toNext: end > offset + DAY, column: 0, columns: 1,
        });
      };
      addBlock(dateKey, 0);
      if (end <= DAY) continue;
      if (estimated) dayFor(adjacentDate(dateKey, 1)!);
      // Iterate existing trip dates to respect the timeline's limit on malformed date ranges.
      for (const day of days.values()) {
        const offset = dayOffset(dateKey, day.dateKey) * DAY;
        if (offset > 0 && offset < end) addBlock(day.dateKey, offset);
      }
    }
  }
  for (const day of days.values()) arrange(day.timed);
  return [...days.values()].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}
