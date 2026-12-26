import { formatTimelineDayLabel, isDayKey, timelineDayKey, type DayGroup, type TimelineEntry } from './timelineDetails';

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

function minutes(value?: string) {
  if (!value?.includes('T')) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getHours() * 60 + date.getMinutes();
}

// Count calendar days, independent of daylight saving changes.
function dayOffset(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / 86_400_000;
}

function nextDate(key: string) {
  return new Date(Date.parse(key) + 86_400_000).toISOString().slice(0, 10);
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
      const start = minutes(entry._renderDate);
      const endDate = timelineDayKey(entry.endDate || '');
      const splitStay = (entry.type === 'hotel' || entry.type === 'rental-car') &&
        endDate && timelineDayKey(entry.startDate) !== endDate;
      if (start === null || !isDayKey(dateKey)) {
        dayFor(dateKey).flexible.push(entry);
        if (!splitStay && isDayKey(dateKey) && isDayKey(endDate) && endDate > dateKey) {
          for (const day of days.values()) {
            if (day.dateKey > dateKey && day.dateKey <= endDate) day.flexible.push(entry);
          }
        }
        continue;
      }

      // Overnight stays already have separate check-in and checkout entries on the timeline.
      const endTime = minutes(entry.endDate);
      const marker = splitStay && (entry._isCheckout || endTime !== null);
      const explicitEnd = endTime !== null && isDayKey(endDate) ? dayOffset(dateKey, endDate) * DAY + endTime : null;
      const estimated = !marker && explicitEnd === null;
      const end = marker ? start : Math.max(start, explicitEnd ?? start + DEFAULT_DURATION_MINUTES);
      const addBlock = (key: string, offset: number) => {
        dayFor(key).timed.push({
          entry, start: Math.max(0, start - offset), end: Math.min(DAY, end - offset),
          estimated, fromPrevious: offset > 0, toNext: end > offset + DAY, column: 0, columns: 1,
        });
      };
      addBlock(dateKey, 0);
      if (end <= DAY) continue;
      if (estimated) dayFor(nextDate(dateKey));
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
