import { describe, expect, it } from 'vitest';
import { bookingOpensOn, listBookingDeadlines, safeBookingUrl, validateActivityBooking } from '../src/core/activityBooking';
import type { ItineraryItem } from '../src/core/models';

describe('booking deadlines', () => {
  const activity: ItineraryItem = {
    id: 'gallery', type: 'activity', title: 'Gallery tour', startDate: '2027-07-31T15:00:00',
    location: { name: 'London', address: '', latitude: null, longitude: null },
    activityBooking: { status: 'not-booked' },
  };

  it('only includes pending activities and hikes, even when no date is set', () => {
    const rows = listBookingDeadlines([
      activity,
      { ...activity, id: 'trail', type: 'hiking' },
      { ...activity, id: 'legacy', type: 'hike' },
      { ...activity, id: 'flight', type: 'flight' },
      { ...activity, id: 'reserved', activityBooking: { status: 'booked' } },
      { ...activity, id: 'free', activityBooking: { status: 'not-required' } },
      { ...activity, id: 'unset', activityBooking: undefined },
    ]);
    expect(rows.map(row => row.item.id)).toEqual(['gallery', 'trail', 'legacy']);
    expect(rows[0].bookBy).toBeUndefined();
    expect(rows[0].opensOn).toBeUndefined();
  });

  it('sorts by deadline, falling back to opening date, without reordering the timeline', () => {
    const items: ItineraryItem[] = [
      activity,
      { ...activity, id: 'show', activityBooking: { status: 'not-booked', bookBy: '2027-07-10', opensBefore: { amount: 4, unit: 'months' }, url: 'https://example.com/book' } },
      { ...activity, id: 'walk', activityBooking: { status: 'not-booked', opensBefore: { amount: 1, unit: 'months' } } },
      { ...activity, id: 'tour', activityBooking: { status: 'not-booked', bookBy: '2027-04-02' } },
    ];
    const rows = listBookingDeadlines(items);
    expect(rows.map(row => row.item.id)).toEqual(['tour', 'walk', 'show', 'gallery']);
    expect(rows[1].opensOn).toBe('2027-06-30');
    expect(rows[1].bookBy).toBeUndefined();
    expect(rows[2]).toMatchObject({ bookBy: '2027-07-10', opensOn: '2027-03-31', url: 'https://example.com/book' });
    expect(items[0]).toBe(activity);
  });

  it('recalculates opening dates after a move and ignores invalid imported dates and links', () => {
    const pending = { ...activity, activityBooking: {
      status: 'not-booked' as const, opensBefore: { amount: 1, unit: 'weeks' as const },
      bookBy: '2027-02-29', url: 'javascript:alert(1)',
    } };
    const [row] = listBookingDeadlines([pending]);
    expect(row.opensOn).toBe('2027-07-24');
    expect(row.bookBy).toBeUndefined();
    expect(row.url).toBe('');
    expect(listBookingDeadlines([{ ...pending, startDate: '2027-08-01' }])[0].opensOn).toBe('2027-07-25');
  });
});

describe('activity booking windows', () => {
  it('subtracts days and weeks without shifting calendar dates', () => {
    expect(bookingOpensOn('2027-07-02T19:00:00', { amount: 90, unit: 'days' })).toBe('2027-04-03');
    expect(bookingOpensOn('2027-01-08T10:00:00', { amount: 2, unit: 'weeks' })).toBe('2026-12-25');
    expect(bookingOpensOn('2027-07-02', { amount: 0, unit: 'days' })).toBe('2027-07-02');
  });
  it('clamps month-based windows to the last valid day, including leap years', () => {
    expect(bookingOpensOn('2027-07-31', { amount: 1, unit: 'months' })).toBe('2027-06-30');
    expect(bookingOpensOn('2028-03-31', { amount: 1, unit: 'months' })).toBe('2028-02-29');
    expect(bookingOpensOn('2027-03-31', { amount: 1, unit: 'months' })).toBe('2027-02-28');
  });
  it('keeps an unknown window unknown and rejects fractional or negative windows', () => {
    expect(bookingOpensOn('2027-07-02')).toBeUndefined();
    for (const amount of [-1, 1.5, Infinity, 1e25]) {
      expect(bookingOpensOn('2027-07-02', { amount, unit: 'days' })).toBeUndefined();
      expect(() => validateActivityBooking({ status: 'not-booked', opensBefore: { amount, unit: 'days' } }, '2027-07-02')).toThrow();
    }
  });
  it('rejects deadlines outside the activity booking window', () => {
    expect(() => validateActivityBooking({ status: 'not-booked', bookBy: '2027-07-03' }, '2027-07-02')).toThrow();
    expect(() => validateActivityBooking({ status: 'not-booked', bookBy: '2027-04-01', opensBefore: { amount: 90, unit: 'days' } }, '2027-07-02')).toThrow();
    expect(() => validateActivityBooking({ status: 'not-booked', bookBy: '2027-02-30' }, '2027-07-02')).toThrow();
  });
  it('does not retain obsolete not-booked details when booked or not required', () => {
    expect(validateActivityBooking({ status: 'booked', bookBy: '2027-07-01' }, '2027-07-02')).toEqual({ status: 'booked' });
    expect(validateActivityBooking({ status: 'not-required', opensBefore: { amount: 90, unit: 'days' } }, '2027-07-02')).toEqual({ status: 'not-required' });
  });
});

describe('booking links', () => {
  it('accepts normal booking sites and rejects executable links', () => {
    expect(safeBookingUrl(' https://example.com/book ')).toBe('https://example.com/book');
    for (const url of ['javascript:alert(1)', 'data:text/html,test', 'https://user:password@example.com', 'book tickets']) expect(() => safeBookingUrl(url)).toThrow();
  });
});
