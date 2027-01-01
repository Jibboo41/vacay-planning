import type { ItineraryItem } from './models';

export const MAX_DAY_DESCRIPTION_LENGTH = 1000;

export function isDayKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const fullDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const shortDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const tripRange = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function formatTimelineDayLabel(dayKey: string, compact = false): string {
  if (!isDayKey(dayKey)) return 'Date TBD';
  return (compact ? shortDay : fullDay).format(new Date(`${dayKey}T12:00:00Z`));
}

export function formatTripRange(items: ItineraryItem[], descriptions: Record<string, string>): string {
  const days = timelineDates(items.flatMap(item => [timelineDayKey(item.startDate), timelineDayKey(item.endDate ?? '')]), descriptions);
  if (!days.length) return '';
  return tripRange.formatRange(new Date(days[0]), new Date(days[days.length - 1]));
}

export function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function timelineDayKey(dateString: string) {
  if (!dateString?.includes('T')) return dateString || '';
  const date = new Date(dateString);
  return Number.isNaN(date.getTime()) ? dateString.split('T')[0] : localDayKey(date);
}

export function hasCoordinates({ location }: Pick<ItineraryItem, 'location'>) {
  return Number.isFinite(location?.latitude) && Number.isFinite(location?.longitude);
}

export interface TimelineEntry extends ItineraryItem {
  _isCheckout?: boolean;
  _renderDate: string;
}

export interface DayGroup {
  dateKey: string;
  label: string;
  items: TimelineEntry[];
}

export function timelineEntryId(item: TimelineEntry) {
  return item.id + (item._isCheckout ? (item.type === 'rental-car' ? '-return' : '-checkout') : '');
}

export function timelineOrder(entry: TimelineEntry) {
  return (entry._isCheckout ? entry.endSortOrder : undefined) ?? entry.sortOrder ?? 0;
}

export function groupTimeline(items: ItineraryItem[], descriptions: Record<string, string>, filters: string[]): DayGroup[] {
  const days = timelineDates(items.flatMap(item => [timelineDayKey(item.startDate), timelineDayKey(item.endDate ?? '')]), descriptions);
  const groups = new Map<string, DayGroup>();
  function groupFor(dateKey: string) {
    if (!groups.has(dateKey)) groups.set(dateKey, { dateKey, label: formatTimelineDayLabel(dateKey), items: [] });
    return groups.get(dateKey)!;
  }
  days.forEach(groupFor);
  for (const item of items) {
    if (!filters.includes(item.type)) continue;
    const start = timelineDayKey(item.startDate);
    groupFor(start).items.push({ ...item, _renderDate: item.startDate });
    if ((item.type === 'hotel' || item.type === 'rental-car') && item.endDate && start !== timelineDayKey(item.endDate)) {
      groupFor(timelineDayKey(item.endDate)).items.push({ ...item, _isCheckout: true, _renderDate: item.endDate });
    }
  }
  for (const group of groups.values()) {
    group.items.sort((a, b) => timelineOrder(a) - timelineOrder(b) || a._renderDate.localeCompare(b._renderDate));
  }
  return [...groups.values()];
}

function normalizeSearch(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function searchTimeline(groups: DayGroup[], descriptions: Record<string, string>, query: string) {
  const matches: { dateKey: string; title: string; label: string; entryId?: string }[] = [];
  if (!query.trim()) return matches;
  const terms = normalizeSearch(query.trim()).split(/\s+/);
  const match = (...values: (string | undefined)[]) => {
    const text = normalizeSearch(values.join(' '));
    return terms.every(term => text.includes(term));
  };
  for (const { dateKey, label, items } of groups) {
    const plan = descriptions[dateKey];
    if (plan && match(plan, label, dateKey)) matches.push({ dateKey, label, title: plan });
    for (const item of items) {
      if (match(item.title, item.type, item.location.name, item.location.address, item.description, item.importantNotes, item.confirmationNumber, label, dateKey)) {
        matches.push({ dateKey, label, title: item.title, entryId: timelineEntryId(item) });
      }
    }
  }
  return matches;
}

/** Descriptions belong to calendar dates, independently of item order or filters. */
export function timelineDates(itemDates: string[], descriptions: Record<string, string>): string[] {
  const dates = new Set(itemDates.filter(isDayKey));
  Object.entries(descriptions).forEach(([date, text]) => {
    if (text.trim() && isDayKey(date)) dates.add(date);
  });
  const sorted = [...dates].sort();
  if (sorted.length < 2) return sorted;
  const first = new Date(`${sorted[0]}T12:00:00Z`);
  const last = new Date(`${sorted.at(-1)}T12:00:00Z`);
  // Avoid creating thousands of empty rows for malformed or unusually long itineraries.
  if ((last.getTime() - first.getTime()) / 86_400_000 > 366) return sorted;
  for (const date = first; date <= last; date.setUTCDate(date.getUTCDate() + 1)) {
    dates.add(date.toISOString().slice(0, 10));
  }
  return [...dates].sort();
}

export function validateImageUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'https:' && !url.username && !url.password && trimmed.length <= 4096) return url.href;
  } catch { /* Return one consistent validation message. */ }
  throw new Error('Use a complete HTTPS image link, or choose a photo from your device.');
}
