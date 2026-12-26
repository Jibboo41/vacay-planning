import { describe, expect, it } from 'vitest';
import { buildCalendar, calendarTitle } from '../src/core/calendar';
import type { ItineraryItem } from '../src/core/models';
import { groupTimeline, timelineEntryId } from '../src/core/timelineDetails';

const show: ItineraryItem = {
  id: 'show', title: 'The Greatest Showman', startDate: '2027-07-02T19:00:00', type: 'activity',
  location: { name: 'Theatre Royal Drury Lane', address: '', latitude: null, longitude: null },
};
const calendar = (...items: ItineraryItem[]) => buildCalendar(groupTimeline(items, {}, items.map(item => item.type)));

describe('calendar view', () => {
  it('uses exactly 150 minutes when only a start time is set without modifying the itinerary', () => {
    const [friday] = calendar(show);
    expect(friday.label).toBe('Fri, Jul 2, 2027');
    expect(friday.timed[0]).toMatchObject({ start: 1140, end: 1290, estimated: true });
    expect(friday.timed[0].entry.endDate).toBeUndefined();
    expect(show).not.toHaveProperty('endDate');
    expect(calendar({ ...show, endDate: '2027-07-02' })[0].timed[0]).toMatchObject({ end: 1290, estimated: true });
  });

  it('honors explicit end times including short bookings, midnight and multi-day journeys', () => {
    expect(calendar({ ...show, endDate: show.startDate })[0].timed[0]).toMatchObject({ end: 1140, estimated: false });
    expect(calendar({ ...show, endDate: '2027-07-02T19:10' })[0].timed[0]).toMatchObject({ end: 1150, estimated: false });
    const midnight = calendar({ ...show, endDate: '2027-07-03T00:00' });
    expect(midnight[0].timed[0]).toMatchObject({ end: 1440, toNext: false });
    expect(midnight[1].timed).toHaveLength(0);
    const flight = calendar({ ...show, type: 'flight', endDate: '2027-07-04T08:30' });
    expect(flight.map(day => day.timed.map(block => [block.start, block.end, block.estimated]))).toEqual([
      [[1140, 1440, false]], [[0, 1440, false]], [[0, 510, false]],
    ]);
  });

  it('carries the remainder of a late estimate across a year boundary', () => {
    const [dec, jan] = calendar({ ...show, startDate: '2027-12-31T23:45' });
    expect(dec.timed[0]).toMatchObject({ start: 1425, end: 1440, toNext: true });
    expect(jan.dateKey).toBe('2028-01-01');
    expect(jan.timed[0]).toMatchObject({ start: 0, end: 135, fromPrevious: true, estimated: true });
  });

  it('keeps notes, date-only items, empty days, and filters in sync with the timeline', () => {
    const note = { ...show, id: 'reminder', type: 'note' as const, startDate: '2027-07-02' };
    const groups = groupTimeline([show, note], { '2027-07-04': 'Sleep in' }, ['note']);
    const days = buildCalendar(groups);
    expect(days.map(day => day.dateKey)).toEqual(['2027-07-02', '2027-07-03', '2027-07-04']);
    expect(days[0].flexible.map(item => item.id)).toEqual(['reminder']);
    expect(days.flatMap(day => day.timed)).toEqual([]);
    expect(calendar({ ...note, endDate: '2027-07-04' }).map(day => day.flexible.length)).toEqual([1, 1, 1]);
    expect(calendar()).toEqual([]);
  });

  it.each(['hotel', 'rental-car'] as const)('keeps a multi-day %s as two distinct timeline stops', type => {
    const [arrival, middle, departure] = calendar({ ...show, type, endDate: '2027-07-04T11:00' });
    expect(arrival.timed[0]).toMatchObject({ start: 1140, end: 1140, estimated: false });
    expect(middle.timed).toEqual([]);
    expect(departure.timed[0]).toMatchObject({ start: 660, end: 660, estimated: false });
    const entry = departure.timed[0].entry;
    expect(timelineEntryId(entry)).toBe(type === 'hotel' ? 'show-checkout' : 'show-return');
    expect(calendarTitle(entry)).toContain(type === 'hotel' ? 'Check-out' : 'Return');
  });

  it('uses the clock to arrange overlapping items, reusing space when a booking ends', () => {
    const groups = groupTimeline([
      { ...show, id: 'later', startDate: '2027-07-02T21:30', sortOrder: -1 },
      { ...show, id: 'second', startDate: '2027-07-02T20:00', endDate: '2027-07-02T21:30' },
      { ...show, id: 'first', endDate: '2027-07-02T20:00' },
      show,
    ], {}, ['activity']);
    const [day] = buildCalendar(groups);
    expect(day.timed.map(block => [block.entry.id, block.column, block.columns])).toEqual([
      ['show', 0, 2], ['first', 1, 2], ['second', 1, 2], ['later', 0, 1],
    ]);
    expect(groups[0].items[0].id).toBe('later');
  });
});
