import { describe, expect, it, vi } from 'vitest';
import {
  adjacentDate, buildCalendar, calendarChange, calendarOrder, calendarSelection, calendarTitle, calendarUndoUpdate, calendarUpdate,
  calendarViewport, changeCalendarDates, selectionBlock,
} from '../src/core/calendar';
import { calendarSpan, daySwipe, dayWheelGesture, readCalendarView, saveCalendarView } from '../src/core/calendarView';
import type { ItineraryItem } from '../src/core/models';
import { groupTimeline, timelineEntryId } from '../src/core/timelineDetails';

const show: ItineraryItem = {
  id: 'show', title: 'The Greatest Showman', startDate: '2027-07-02T19:00:00', type: 'activity',
  location: { name: 'Theatre Royal Drury Lane', address: '', latitude: null, longitude: null },
};
const calendar = (...items: ItineraryItem[]) => buildCalendar(groupTimeline(items, {}, items.map(item => item.type)));

describe('remembering the calendar view', () => {
  const view = { span: 3, date: '2027-07-06', offset: -1.25, top: 701 };

  it('maps saved multi-day layouts to the view options available on each screen', () => {
    const preferences = [1, 2, 3, 7];
    expect(preferences.map(span => calendarSpan(span, true))).toEqual([1, 2, 2, 2]);
    expect(preferences.map(span => calendarSpan(span, false))).toEqual([1, 3, 3, 7]);
  });

  it('keeps separate trip positions, including a partial column and midnight', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    try {
      saveCalendarView('london', view);
      expect(readCalendarView('paris')).toBeUndefined();
      const second = { ...view, span: 7, top: 0 };
      saveCalendarView('paris', second);
      expect(readCalendarView('london')).toEqual(view);
      expect(readCalendarView('paris')).toEqual(second);
      const phone = { ...view, span: 2, offset: -0.35 };
      saveCalendarView('london', phone);
      expect(readCalendarView('london')).toEqual(phone);
      saveCalendarView('london', { ...view, span: 1, offset: 0 });
      expect(readCalendarView('london')).toMatchObject({ span: 1, offset: 0 });
    } finally { vi.unstubAllGlobals(); }
  });

  it('falls back to the starting view for invalid or inaccessible session data', () => {
    const getItem = vi.fn();
    vi.stubGlobal('sessionStorage', { getItem, setItem: () => { throw new Error('Storage disabled'); } });
    try {
      getItem.mockReturnValueOnce('bad json');
      expect(readCalendarView('london')).toBeUndefined();
      for (const patch of [{ span: 4 }, { top: -1 }, { date: '2027-02-30' }, { offset: null }]) {
        getItem.mockReturnValueOnce(JSON.stringify({ ...view, ...patch }));
        expect(readCalendarView('london')).toBeUndefined();
      }
      getItem.mockImplementation(() => { throw new Error('Storage disabled'); });
      expect(readCalendarView('london')).toBeUndefined();
      expect(() => saveCalendarView('london', view)).not.toThrow();
    } finally { vi.unstubAllGlobals(); }
  });
});

describe('scrolling through calendar dates', () => {
  it('keeps the same day when a vertical scroll drifts sideways', () => {
    const swipe = daySwipe({ clientX: 315, clientY: 555 }, 324);
    expect(swipe({ clientX: 195, clientY: 360 })).toBe(0);
    expect(swipe({ clientX: 80, clientY: 490 })).toBe(0);
  });

  it('ignores small movements and diagonal flicks, even when they end quickly', () => {
    const start = { clientX: 300, clientY: 400 };
    expect(daySwipe(start, 324, 100)({ clientX: 266, clientY: 401 }, 140)).toBe(0);
    expect(daySwipe(start, 324, 100)({ clientX: 241, clientY: 373 }, 175)).toBe(0);
    expect(daySwipe(start, 324, 100)({ clientX: 130, clientY: 530 }, 195)).toBe(0);
    expect(daySwipe(start, 324, 100)({ clientX: 200, clientY: 350 }, 200)).toBe(0);
  });

  it('accepts a short, fast horizontal flick in either direction but ignores a slow drift', () => {
    const start = { clientX: 150, clientY: 400 };
    const left = { clientX: 98, clientY: 406 };
    expect(daySwipe(start, 324, 300)(left, 400)).toBe(1);
    expect(daySwipe(start, 324, 300)(left, 300)).toBe(1);
    expect(daySwipe(start, 324, 300)({ clientX: 202, clientY: 389 }, 400)).toBe(-1);
    expect(daySwipe(start, 324, 300)(left, 640)).toBe(0);
    expect(daySwipe(start, 324)(left)).toBe(0);
  });

  it('accepts a natural thumb arc and allows small initial jitter', () => {
    const swipe = daySwipe({ clientX: 295, clientY: 605 }, 324);
    expect(swipe({ clientX: 271, clientY: 594 })).toBe(0);
    expect(swipe({ clientX: 139, clientY: 561 })).toBe(1);
  });

  it('rejects a gesture that starts diagonally and curves back to its original height', () => {
    const swipe = daySwipe({ clientX: 305, clientY: 597 }, 324);
    expect(swipe({ clientX: 261, clientY: 577 })).toBe(0);
    expect(swipe({ clientX: 118, clientY: 582 })).toBe(0);
  });

  it('scales regular swipes to the day width with a limit for landscape phones', () => {
    const start = { clientX: 250, clientY: 400 };
    const end = { clientX: 188, clientY: 405 };
    expect(daySwipe(start, 254)(end)).toBe(1);
    expect(daySwipe(start, 364)(end)).toBe(0);
    expect(daySwipe(start, 364)({ clientX: 160, clientY: 427 })).toBe(1);
    expect(daySwipe(start, 778)({ clientX: 160, clientY: 427 })).toBe(1);
  });

  it('changes one day in either direction on deliberate horizontal swipes', () => {
    const swipe = daySwipe({ clientX: 300, clientY: 400 }, 324);
    expect(swipe({ clientX: 298, clientY: 404 })).toBe(0);
    expect(swipe({ clientX: 94, clientY: 422 })).toBe(1);
    expect(daySwipe({ clientX: 100, clientY: 300 }, 324)({ clientX: 300, clientY: 280 })).toBe(-1);
  });

  it('advances one day per wheel gesture, including fast flicks and their momentum', () => {
    const step = dayWheelGesture();
    expect(step(12, 0)).toBe(0);
    expect(step(45, 30)).toBe(1);
    expect(step(300, 100)).toBe(0);
    expect(step(60, 220)).toBe(0);
    expect(step(-3200, 520)).toBe(-1);
    expect(step(-200, 535)).toBe(0);
  });

  it('discards small sideways movements between gestures', () => {
    const step = dayWheelGesture();
    expect(step(-30, 0)).toBe(0);
    expect(step(-30, 400)).toBe(0);
    expect(step(90, 430)).toBe(1);
  });

  it('keeps an explicitly selected date until it scrolls out of view', () => {
    expect(calendarViewport(10, 180, 540, 180, 2)).toEqual({ first: 1, last: 3, active: 2 });
    expect(calendarViewport(10, 180, 540, 540, 2)).toEqual({ first: 3, last: 5, active: 3 });
  });

  it('switches days halfway across a full-width column on desktop', () => {
    expect(calendarViewport(8, 324, 324, 161, 0)).toEqual({ first: 0, last: 0, active: 0 });
    expect(calendarViewport(8, 324, 324, 163, 0)).toEqual({ first: 1, last: 1, active: 1 });
    expect(calendarViewport(8, 324, 324, 161, 1).active).toBe(0);
  });

  it('uses the actual column widths for a narrow week and reaches the final day', () => {
    expect(calendarViewport(8, 145, 324, 0, 0)).toEqual({ first: 0, last: 1, active: 0 });
    expect(calendarViewport(8, 145, 324, 836, 7)).toEqual({ first: 6, last: 7, active: 7 });
    expect(calendarViewport(8, 1268 / 7, 1268, 181, 0)).toEqual({ first: 1, last: 7, active: 1 });
  });

  it('stays within the trip during overscroll', () => {
    expect(calendarViewport(1, 350, 350, -70, 0)).toEqual({ first: 0, last: 0, active: 0 });
    expect(calendarViewport(3, 350, 350, 935, 0)).toEqual({ first: 2, last: 2, active: 2 });
  });
});

describe('creating items in empty calendar slots', () => {
  const day = '2027-07-04';

  it('rounds a click to the nearest quarter hour and leaves the end unset for the usual estimate', () => {
    const dates = calendarSelection({ day, minute: 9 * 60 + 28.6 });
    expect(dates).toEqual({ startDate: '2027-07-04T09:30:00' });
    expect(calendar({ ...show, ...dates })[0].timed[0]).toMatchObject({ start: 570, end: 720, estimated: true });
    expect(calendarSelection({ day, minute: 573 }, { day, minute: 576 })).toEqual(dates);
  });

  it('keeps clicks at either edge on the selected day', () => {
    expect(calendarSelection({ day, minute: -1 }).startDate).toBe('2027-07-04T00:00:00');
    expect(calendarSelection({ day, minute: 1439 }).startDate).toBe('2027-07-04T23:45:00');
  });

  it('produces the same explicit times when dragging up or down', () => {
    const early = { day, minute: 555.2 };
    const late = { day, minute: 674.7 };
    const dates = calendarSelection(early, late);
    expect(dates).toEqual({ startDate: '2027-07-04T09:15:00', endDate: '2027-07-04T11:15:00' });
    expect(calendarSelection(late, early)).toEqual(dates);
    expect(selectionBlock(dates, day)).toEqual({ start: 555, end: 675 });
    expect(calendar({ ...show, ...dates })[0].timed[0]).toMatchObject({ start: 555, end: 675, estimated: false });
  });

  it('handles midnight at the end of the year without a phantom block the next morning', () => {
    const last = '2027-12-31';
    const dates = calendarSelection({ day: last, minute: 1425 }, { day: last, minute: 1446 });
    expect(dates).toEqual({ startDate: '2027-12-31T23:45:00', endDate: '2028-01-01T00:00:00' });
    expect(selectionBlock(dates, last)).toEqual({ start: 1425, end: 1440 });
    expect(selectionBlock(dates, '2028-01-01')).toBeUndefined();
  });

  it('highlights each part of a selection spanning several local dates across daylight saving', () => {
    const dates = calendarSelection({ day: '2027-03-15', minute: 90 }, { day: '2027-03-13', minute: 1320 });
    expect(dates).toEqual({ startDate: '2027-03-13T22:00:00', endDate: '2027-03-15T01:30:00' });
    expect(selectionBlock(dates, '2027-03-13')).toEqual({ start: 1320, end: 1440 });
    expect(selectionBlock(dates, '2027-03-14')).toEqual({ start: 0, end: 1440 });
    expect(selectionBlock(dates, '2027-03-15')).toEqual({ start: 0, end: 90 });
    expect(selectionBlock(dates, '2027-03-16')).toBeUndefined();
  });

  it('places a new item between timed stops in a manually ordered day', () => {
    const items = [
      { ...show, id: 'early', startDate: day + 'T09:00', sortOrder: 20 },
      { ...show, id: 'late', startDate: day + 'T11:00', sortOrder: 30 },
    ];
    const dates = calendarSelection({ day, minute: 600 });
    const added = { ...show, ...dates, sortOrder: calendarOrder(items, dates.startDate) };
    expect(groupTimeline([...items, added], {}, ['activity'])[0].items.map(i => i.id)).toEqual(['early', 'show', 'late']);
  });
});

describe('undoing calendar changes', () => {
  const friday = '2027-07-02';
  const saturday = '2027-07-03';

  it('restores a moved overnight event and its timeline order while retaining later edits', () => {
    const original = { ...show, endDate: '2027-07-03T00:05:00', sortOrder: 30 };
    const entry = calendar(original)[0].timed[0].entry;
    const update = calendarUpdate([original], entry, changeCalendarDates(entry, 'move', friday, saturday, 45));
    const change = calendarChange(original, update);
    const current = { ...original, ...update, importantNotes: 'Bring tickets' };
    expect(current).toMatchObject({ startDate: '2027-07-03T19:45:00', endDate: '2027-07-04T00:50:00', sortOrder: 0 });
    const restore = calendarUndoUpdate(current, change);
    expect({ ...current, ...restore }).toEqual({ ...original, importantNotes: 'Bring tickets' });
    expect(restore).not.toHaveProperty('title');
    expect(restore).not.toHaveProperty('_renderDate');
  });

  it.each(['start', 'end'] as const)('removes the explicit end after undoing a resize at the %s', action => {
    const entry = calendar(show)[0].timed[0].entry;
    const update = changeCalendarDates(entry, action, friday, friday, 30);
    const current = { ...show, ...update };
    const restore = calendarUndoUpdate(current, calendarChange(show, update));
    expect(restore).toHaveProperty('endDate', undefined);
    const [day] = calendar({ ...current, ...restore });
    expect(day.timed[0]).toMatchObject({ start: 1140, end: 1290, estimated: true });
  });

  it.each(['hotel', 'rental-car'] as const)('restores the independent %s departure and clears a temporary order', type => {
    const stay = { ...show, type, endDate: '2027-07-04T10:00:00', sortOrder: 50 };
    const entry = calendar(stay)[2].timed[0].entry;
    const dates = changeCalendarDates(entry, 'move', '2027-07-04', saturday, -60);
    const update = calendarUpdate([stay], entry, dates);
    expect(update.endSortOrder).toBe(0);
    const current = { ...stay, ...update };
    const restore = calendarUndoUpdate(current, calendarChange(stay, update));
    expect(restore).toHaveProperty('endSortOrder', undefined);
    expect({ ...current, ...restore }).toEqual(stay);
  });

  it('cannot undo a removed, replaced, rescheduled or reordered event, or violate a new deadline', () => {
    const update = { startDate: '2027-07-03T19:00:00' };
    const change = calendarChange(show, update);
    const current = { ...show, ...update };
    expect(calendarUndoUpdate(undefined, change)).toBeNull();
    expect(calendarUndoUpdate({ ...current, id: 'other' }, change)).toBeNull();
    expect(calendarUndoUpdate({ ...current, type: 'hotel' }, change)).toBeNull();
    expect(calendarUndoUpdate(show, change)).toBeNull();
    expect(calendarUndoUpdate({ ...current, endDate: '2027-07-03T22:00' }, change)).toBeNull();
    expect(calendarUndoUpdate({ ...current, sortOrder: 10 }, change)).toBeNull();
    expect(calendarUndoUpdate({ ...current, activityBooking: { status: 'not-booked', bookBy: saturday } }, change)).toBeNull();
  });
});

describe('calendar drag and resize', () => {
  const friday = '2027-07-02';
  const saturday = '2027-07-03';
  const entry = calendar(show)[0].timed[0].entry;

  it('moves an estimate without persisting the inferred end', () => {
    const dates = changeCalendarDates(entry, 'move', friday, saturday, -75);
    expect(dates).toEqual({ startDate: '2027-07-03T17:45:00', endDate: undefined });
    expect(calendar({ ...show, ...dates })[0].timed[0]).toMatchObject({ start: 1065, end: 1215, estimated: true });
    expect(entry.startDate).toBe(show.startDate);
    expect(entry.endDate).toBeUndefined();
  });

  it('moves a single point in time without assigning a duration', () => {
    expect(changeCalendarDates({ ...entry, endDate: entry.startDate }, 'move', friday, saturday, 60)).toEqual({
      startDate: '2027-07-03T20:00:00', endDate: '2027-07-03T20:00:00',
    });
  });

  it('positions a moved event by time without rearranging other manually ordered timeline stops', () => {
    const items = [
      { ...show, sortOrder: 70 },
      { ...show, id: 'morning', startDate: '2027-07-03T08:00', sortOrder: 10 },
      { ...show, id: 'evening', startDate: '2027-07-03T21:00', sortOrder: 20 },
    ];
    const source = calendar(...items)[0].timed[0].entry;
    const moved = calendarUpdate(items, source, changeCalendarDates(source, 'move', friday, saturday, 0));
    const [day] = groupTimeline([{ ...show, ...moved }, ...items.slice(1)], {}, ['activity']);
    expect(day.items.map(item => item.id)).toEqual(['morning', 'show', 'evening']);
    expect(items.map(item => item.sortOrder)).toEqual([70, 10, 20]);
  });

  it('keeps the other end of a stay in its original manual order', () => {
    const hotel: ItineraryItem = { ...show, type: 'hotel', sortOrder: 40, endDate: '2027-07-04T11:00' };
    const [arrival, , departure] = calendar(hotel);
    const start = arrival.timed[0].entry;
    const end = departure.timed[0].entry;
    const moveStart = calendarUpdate([hotel], start, changeCalendarDates(start, 'move', friday, saturday, null));
    expect(moveStart).toMatchObject({ sortOrder: 0, endSortOrder: 40 });
    const moveEnd = calendarUpdate([hotel], end, changeCalendarDates(end, 'move', departure.dateKey, saturday, null));
    expect(moveEnd.endSortOrder).toBe(0);
    expect(moveEnd).not.toHaveProperty('sortOrder');
  });

  it('fixes the opposite edge when resizing a 2½-hour estimate, but ignores a no-op', () => {
    expect(changeCalendarDates(entry, 'start', friday, friday, 0).endDate).toBeUndefined();
    expect(changeCalendarDates(entry, 'start', friday, friday, 30)).toEqual({
      startDate: '2027-07-02T19:30:00', endDate: '2027-07-02T21:30:00',
    });
    expect(changeCalendarDates(entry, 'end', friday, friday, -45)).toEqual({
      startDate: show.startDate, endDate: '2027-07-02T20:45:00',
    });
  });

  it('moves both ends from an overnight continuation and preserves off-grid minutes across New Year', () => {
    const [dec, jan] = calendar({ ...show, startDate: '2027-12-31T22:05', endDate: '2028-01-01T00:55' });
    const continuation = jan.timed[0].entry;
    expect(changeCalendarDates(continuation, 'move', jan.dateKey, dec.dateKey, 90)).toEqual({
      startDate: '2027-12-30T23:35:00', endDate: '2027-12-31T02:25:00',
    });
    expect(changeCalendarDates(continuation, 'end', jan.dateKey, jan.dateKey, -60)).toEqual({
      startDate: '2027-12-31T22:05', endDate: '2027-12-31T23:55:00',
    });
    expect(changeCalendarDates(continuation, 'start', dec.dateKey, jan.dateKey, -22 * 60)).toEqual({
      startDate: '2028-01-01T00:05:00', endDate: '2028-01-01T00:55',
    });
    expect(adjacentDate(dec.dateKey, 1)).toBe(jan.dateKey);
    expect(adjacentDate(jan.dateKey, -1)).toBe(dec.dateKey);
  });

  it('keeps local clock times when moving by whole days over a daylight saving change', () => {
    const [march] = calendar({ ...show, startDate: '2027-03-13T09:00', endDate: '2027-03-13T10:15' });
    expect(changeCalendarDates(march.timed[0].entry, 'move', march.dateKey, '2027-03-14', null)).toEqual({
      startDate: '2027-03-14T09:00:00', endDate: '2027-03-14T10:15:00',
    });
  });

  it('can move a note to another day or schedule it at midnight without losing a known end', () => {
    const note = calendar({ ...show, type: 'note', startDate: friday })[0].flexible[0];
    expect(changeCalendarDates(note, 'move', friday, saturday, null).startDate).toBe(saturday);
    expect(changeCalendarDates(note, 'move', friday, friday, 0).startDate).toBe('2027-07-02T00:00:00');
    expect(changeCalendarDates({ ...note, endDate: '2027-07-02T15:00' }, 'move', friday, saturday, 600)).toEqual({
      startDate: '2027-07-03T10:00:00', endDate: '2027-07-03T15:00:00',
    });
  });

  it.each(['hotel', 'rental-car'] as const)('moves the %s arrival and departure independently', type => {
    const endDate = '2027-07-04T11:00';
    const [start, , end] = calendar({ ...show, type, endDate });
    expect(changeCalendarDates(start.timed[0].entry, 'move', friday, saturday, -60)).toEqual({
      startDate: '2027-07-03T18:00:00', endDate,
    });
    expect(changeCalendarDates(end.timed[0].entry, 'move', end.dateKey, saturday, 60)).toEqual({
      startDate: show.startDate, endDate: '2027-07-03T12:00:00',
    });
    expect(() => changeCalendarDates(end.timed[0].entry, 'move', end.dateKey, friday, 0)).toThrow(/after the start/);
  });

  it('moves an opening-day deadline with the activity and undoes both without overwriting a newer link', () => {
    const activityBooking = {
      status: 'not-booked' as const, opensBefore: { amount: 90, unit: 'days' as const },
      bookBy: '2027-04-03', url: 'https://example.com/show',
    };
    const original = { ...show, activityBooking };
    const source = calendar(original)[0].timed[0].entry;
    const update = calendarUpdate([original], source, changeCalendarDates(source, 'move', friday, saturday, null));
    expect(update.startDate).toBe('2027-07-03T19:00:00');
    expect(update.activityBooking).toEqual({ ...activityBooking, bookBy: '2027-04-04' });
    const change = calendarChange(original, update);
    const current = { ...original, ...update, activityBooking: { ...update.activityBooking!, url: 'https://example.com/new' } };
    expect(calendarUndoUpdate(current, change)).toMatchObject({
      startDate: original.startDate, activityBooking: { ...activityBooking, url: 'https://example.com/new' },
    });
    const edited = { ...current, activityBooking: { ...current.activityBooking, bookBy: '2027-05-02' } };
    expect(calendarUndoUpdate(edited, change)).not.toHaveProperty('activityBooking');
    expect(calendarUndoUpdate({ ...current, activityBooking: { status: 'booked' } }, change)).not.toHaveProperty('activityBooking');
  });

  it('leaves valid or missing deadlines alone and handles a move to an earlier date', () => {
    const activityBooking = { status: 'not-booked' as const, bookBy: friday };
    const pending = { ...entry, activityBooking };
    expect(changeCalendarDates(pending, 'move', friday, saturday, 0)).not.toHaveProperty('activityBooking');
    const noDeadline = { ...activityBooking, bookBy: undefined, opensBefore: { amount: 1, unit: 'months' as const } };
    expect(changeCalendarDates({ ...entry, activityBooking: noDeadline }, 'move', friday, saturday, 0)).not.toHaveProperty('activityBooking');
    const earlier = changeCalendarDates(pending, 'move', friday, '2027-07-01', null);
    expect(earlier.activityBooking?.bookBy).toBe('2027-07-01');
    expect(calendarUndoUpdate({ ...pending, ...earlier }, calendarChange(pending, earlier))?.activityBooking).toEqual(activityBooking);
  });

  it('uses the recalculated opening date when moving across the end of a month', () => {
    const activityBooking = { status: 'not-booked' as const, opensBefore: { amount: 1, unit: 'months' as const }, bookBy: '2028-02-29' };
    const startDate = '2028-03-31T19:00:00';
    const source = { ...entry, startDate, _renderDate: startDate, activityBooking };
    const moved = changeCalendarDates(source, 'move', '2028-03-31', '2028-04-01', 0);
    expect(moved.activityBooking?.bookBy).toBe('2028-03-01');
  });

  it('rejects invalid days, crossed edges, and malformed deadlines', () => {
    expect(() => changeCalendarDates(entry, 'move', friday, '2027-07-32', 0)).toThrow(/valid date/);
    expect(() => changeCalendarDates(entry, 'end', friday, friday, -150)).toThrow(/after the start/);
    expect(() => changeCalendarDates(entry, 'start', friday, friday, 165)).toThrow(/after the start/);
    const activityBooking = { status: 'not-booked' as const, bookBy: '2027-06-31' };
    expect(() => changeCalendarDates({ ...entry, activityBooking }, 'move', friday, '2027-07-01', null)).toThrow(/book-by/);
  });
});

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
