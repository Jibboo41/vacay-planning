import { describe, expect, it } from 'vitest';
import {
  formatTimelineDayLabel, formatTripRange, groupTimeline, hasCoordinates, isDayKey, localDayKey,
  searchTimeline, timelineDates, timelineEntryId, validateImageUrl,
} from '../src/core/timelineDetails';

describe('calendar descriptions', () => {
  it('shows the saved year and its actual weekday for future travel dates', () => {
    expect(formatTimelineDayLabel('2026-06-26')).toBe('Fri, Jun 26, 2026');
    expect(formatTimelineDayLabel('2027-06-26')).toBe('Sat, Jun 26, 2027');
    expect(formatTimelineDayLabel('2027-06-25')).toBe('Fri, Jun 25, 2027');
    expect(formatTimelineDayLabel('2027-02-29')).toBe('Date TBD');
  });
  it('includes unplanned days between arrival and checkout', () => {
    expect(timelineDates(['2026-10-17', '2026-10-20'], {})).toEqual(['2026-10-17', '2026-10-18', '2026-10-19', '2026-10-20']);
  });
  it('keeps descriptions visible after the last item on that date moves away', () => {
    expect(timelineDates(['2026-10-18'], { '2026-10-17': 'Arrive and settle in.' })).toEqual(['2026-10-17', '2026-10-18']);
  });
  it('handles leap days and year boundaries without timezone shifts', () => {
    expect(timelineDates(['2028-02-28', '2028-03-01'], {})).toEqual(['2028-02-28', '2028-02-29', '2028-03-01']);
    expect(timelineDates(['2026-12-31', '2027-01-01'], {})).toEqual(['2026-12-31', '2027-01-01']);
  });
  it('rejects invalid dates and avoids unbounded empty-day creation', () => {
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('2026-02-29')).toBe(false);
    expect(timelineDates(['2020-01-01', 'bad', '2026-01-01'], {})).toHaveLength(2);
    expect(timelineDates([], { 'invalid': 'bad', '2026-10-17': '' })).toEqual([]);
  });
});

describe('item image links', () => {
  it('allows empty values and normalizes HTTPS links', () => {
    expect(validateImageUrl('  ')).toBe('');
    expect(validateImageUrl(' https://example.com/a photo.jpg ')).toBe('https://example.com/a%20photo.jpg');
  });
  it.each(['http://example.com/photo.jpg', 'javascript:alert(1)', 'data:image/svg+xml,test', 'https://user:password@example.com/a', 'photo.jpg'])('rejects unsafe or incomplete link %s', value => {
    expect(() => validateImageUrl(value)).toThrow();
  });
});

describe('timeline navigation', () => {
  const hotel = {
    id: 'hotel', type: 'hotel' as const, title: 'Left Bank', startDate: '2026-12-31T15:30:00', endDate: '2027-01-02T11:00:00',
    confirmationNumber: 'PAR-123', location: { name: 'Hôtel des Arts', address: 'Rue de la Seine', latitude: 0, longitude: 1 },
    description: 'Ask about breakfast', sortOrder: 2, endSortOrder: 0,
  };
  const dinner = { ...hotel, type: 'food' as const, id: 'dinner', title: 'Dinner', startDate: '2027-01-02T18:00:00',
    endDate: undefined, sortOrder: 1, description: 'Request a window table', confirmationNumber: undefined };
  const plans = { '2027-01-01': 'Explore Montmartre' };
  const groups = groupTimeline([dinner, hotel], plans, ['hotel', 'food']);

  it('formats compact dates, full years, date-only trips and local days', () => {
    expect(formatTimelineDayLabel('2027-07-02', true)).toBe('Fri, Jul 2');
    expect(formatTimelineDayLabel('2027-07-02')).toBe('Fri, Jul 2, 2027');
    expect(formatTripRange([hotel], {})).toMatch(/Dec 31, 2026.*Jan 2, 2027/);
    expect(formatTripRange([], plans)).toBe('Jan 1, 2027');
    expect(formatTripRange([], {})).toBe('');
    expect(localDayKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('keeps empty days, checkout ordering and unique rental returns', () => {
    expect(groups.map(group => group.items.map(timelineEntryId))).toEqual([['hotel'], [], ['hotel-checkout', 'dinner']]);
    const rental = groupTimeline([{ ...hotel, type: 'rental-car', id: 'car' }], {}, ['rental-car']);
    expect(timelineEntryId(rental[2].items[0])).toBe('car-return');
    expect(groupTimeline([{ ...hotel, endDate: '2026-12-31T20:00:00' }], {}, ['hotel'])[0].items).toHaveLength(1);
  });

  it('finds accents, addresses, confirmations, notes and plans without changing the source', () => {
    expect(searchTimeline(groups, plans, ' hotel   SEINE left ').map(hit => hit.entryId)).toEqual(['hotel', 'hotel-checkout']);
    expect(searchTimeline(groups, plans, 'par-123').map(hit => hit.entryId)).toEqual(['hotel', 'hotel-checkout']);
    expect(searchTimeline(groups, plans, 'WINDOW')[0].entryId).toBe('dinner');
    expect(searchTimeline(groups, plans, 'montmartre')).toEqual([{ title: 'Explore Montmartre', dateKey: '2027-01-01', label: 'Fri, Jan 1, 2027' }]);
    expect(searchTimeline(groups, plans, '   ')).toEqual([]);
    expect(searchTimeline(groupTimeline([hotel], plans, []), plans, 'par-123')).toEqual([]);
    expect(groups[2].items).toHaveLength(2);
  });

  it('accepts locations at zero longitude or latitude and rejects missing coordinates', () => {
    expect(hasCoordinates(hotel)).toBe(true);
    expect(hasCoordinates({ ...hotel, location: { ...hotel.location, longitude: null } })).toBe(false);
  });

  it('finds important notes on both dates of a stay without matching unrelated items', () => {
    const stay = { ...hotel, importantNotes: 'Use the side entrance.\nBring your passport.' };
    const timeline = groupTimeline([stay, dinner], {}, ['hotel', 'food']);
    expect(searchTimeline(timeline, {}, 'PASSPORT entrance').map(hit => hit.entryId)).toEqual(['hotel', 'hotel-checkout']);
  });
});
