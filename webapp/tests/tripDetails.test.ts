import { beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({ updateDoc: vi.fn(), addDoc: vi.fn(), deleteDoc: vi.fn(), deleteValue: Symbol('delete') }));
vi.mock('../src/core/firebase', () => ({ db: {}, auth: { currentUser: { uid: 'owner' } } }));
vi.mock('../src/data/weatherApi', () => ({ fetchWeather: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  ...sdk, collection: (_db: unknown, name: string) => name,
  doc: (_db: unknown, collection: string, id: string) => ({ collection, id }),
  deleteField: () => sdk.deleteValue,
  FieldPath: class { segments: string[]; constructor(...segments: string[]) { this.segments = segments; } },
}));
import { currentRestaurantIdeas, useTripStore } from '../src/store/useTripStore';
import { buildCalendar, calendarChange, calendarSelection, calendarUndoUpdate, calendarUpdate, changeCalendarDates } from '../src/core/calendar';
import { groupTimeline } from '../src/core/timelineDetails';

const item = { id: 'walk', type: 'activity' as const, title: 'Seine walk', startDate: '2026-10-17', location: { name: 'Paris', address: '', latitude: null, longitude: null } };
const trip = { id: 'paris', title: 'Paris', userId: 'owner', items: [item], createdAt: 1, dayDescriptions: { '2026-10-17': 'Arrive.', '2026-10-18': 'Explore.' } };
const secondTrip = { id: 'rome', title: 'Rome', userId: 'owner', items: [], createdAt: 2 };

beforeEach(() => {
  vi.clearAllMocks();
  sdk.updateDoc.mockResolvedValue(undefined);
  sdk.addDoc.mockResolvedValue({ id: 'copy' });
  sdk.deleteDoc.mockResolvedValue(undefined);
  useTripStore.setState({ trips: [trip, secondTrip], currentTripId: 'paris', items: [item], initialized: true, userId: 'owner', dayDescriptions: { ...trip.dayDescriptions }, lastSaveError: null });
});

describe('showing an item on the map', () => {
  const hotel = {
    ...item, type: 'hotel' as const, endDate: '2026-10-19T11:00:00',
    location: { ...item.location, latitude: 48.86, longitude: 0 },
  };

  it('reveals just the selected check-in or checkout day and centers its pin', () => {
    const { focusMapItem, showAllFilters, showAllDays, setFocusedLocation } = useTripStore.getState();
    try {
      useTripStore.setState({ activeFilters: ['food'], hiddenDayFilters: ['2026-10-17', '2026-10-18', '2026-10-19'] });
      focusMapItem(hotel, true);
      expect(useTripStore.getState()).toMatchObject({
        focusedLocation: { lat: 48.86, lng: 0 }, hiddenDayFilters: ['2026-10-17', '2026-10-18'],
        activeFilters: ['food', 'hotel'],
      });
      focusMapItem(hotel);
      expect(useTripStore.getState()).toMatchObject({ hiddenDayFilters: ['2026-10-18'], activeFilters: ['food', 'hotel'] });
      expect(sdk.updateDoc).not.toHaveBeenCalled();
    } finally {
      showAllFilters();
      showAllDays();
      setFocusedLocation(null);
    }
  });

  it('does not focus a missing coordinate or change the trip', () => {
    const state = useTripStore.getState();
    state.focusMapItem(item);
    expect(useTripStore.getState()).toBe(state);
  });
});

describe('day description persistence', () => {
  it('writes only the selected date and preserves the other day', async () => {
    await useTripStore.getState().saveDayDescription('paris', '2026-10-17', '  Get settled.  ');
    const [reference, field, text] = sdk.updateDoc.mock.calls[0];
    expect(reference.id).toBe('paris');
    expect(field.segments).toEqual(['dayDescriptions', '2026-10-17']);
    expect(text).toBe('Get settled.');
    expect(useTripStore.getState().dayDescriptions).toEqual({ '2026-10-17': 'Get settled.', '2026-10-18': 'Explore.' });
  });
  it('removes a cleared description from cloud and cached trip', async () => {
    await useTripStore.getState().saveDayDescription('paris', '2026-10-17', ' ');
    expect(sdk.updateDoc.mock.calls[0][2]).toBe(sdk.deleteValue);
    expect(useTripStore.getState().dayDescriptions).not.toHaveProperty('2026-10-17');
    expect(useTripStore.getState().trips[0].dayDescriptions).not.toHaveProperty('2026-10-17');
  });
  it('keeps edits intact on failure and rejects invalid input before a write', async () => {
    sdk.updateDoc.mockRejectedValueOnce(new Error('Offline'));
    await expect(useTripStore.getState().saveDayDescription('paris', '2026-10-17', 'New')).rejects.toThrow('Offline');
    expect(useTripStore.getState().dayDescriptions['2026-10-17']).toBe('Arrive.');
    await expect(useTripStore.getState().saveDayDescription('paris', 'bad', 'New')).rejects.toThrow();
    await expect(useTripStore.getState().saveDayDescription('paris', '2026-10-17', 'x'.repeat(1001))).rejects.toThrow();
    expect(sdk.updateDoc).toHaveBeenCalledTimes(1);
  });
  it('does not leak a late save into another selected trip', async () => {
    let finish!: () => void;
    sdk.updateDoc.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    const save = useTripStore.getState().saveDayDescription('paris', '2026-10-17', 'Late save');
    useTripStore.getState().setCurrentTrip('rome');
    finish(); await save;
    expect(useTripStore.getState().dayDescriptions).toEqual({});
    useTripStore.getState().setCurrentTrip('paris');
    expect(useTripStore.getState().dayDescriptions['2026-10-17']).toBe('Late save');
  });
  it('copies descriptions with the trip and clears them when the trip disappears', async () => {
    await useTripStore.getState().duplicateTrip('paris');
    expect(sdk.addDoc.mock.calls[0][1].dayDescriptions).toEqual(trip.dayDescriptions);
    useTripStore.getState().syncTrips([]);
    expect(useTripStore.getState().dayDescriptions).toEqual({});
  });
  it('loads descriptions from cloud snapshots', () => {
    useTripStore.getState().syncTrips([{ ...trip, dayDescriptions: { '2026-10-17': 'Cloud edit' } }]);
    expect(useTripStore.getState().dayDescriptions['2026-10-17']).toBe('Cloud edit');
  });
});

describe('item image saves', () => {
  it('persists activity booking details and supports clearing the status', async () => {
    const activityBooking = { status: 'not-booked' as const, opensBefore: { amount: 90, unit: 'days' as const }, bookBy: '2027-07-01', url: 'https://example.com/book' };
    expect(await useTripStore.getState().updateItem('walk', { activityBooking })).toBe(true);
    expect(sdk.updateDoc.mock.calls[0][1].items[0].activityBooking).toEqual(activityBooking);
    expect(await useTripStore.getState().updateItem('walk', { activityBooking: undefined })).toBe(true);
    expect(sdk.updateDoc.mock.calls[1][1].items[0]).not.toHaveProperty('activityBooking');
  });
  it('persists a URL and removes it when the icon is selected', async () => {
    expect(await useTripStore.getState().updateItem('walk', { imageUrl: 'https://example.com/photo.jpg' })).toBe(true);
    expect(sdk.updateDoc.mock.calls[0][1].items[0].imageUrl).toBe('https://example.com/photo.jpg');
    expect(await useTripStore.getState().updateItem('walk', { imageUrl: undefined })).toBe(true);
    expect(sdk.updateDoc.mock.calls[1][1].items[0]).not.toHaveProperty('imageUrl');
  });
  it('reports failure and restores the previous item instead of showing a false save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    sdk.updateDoc.mockRejectedValueOnce(new Error('Permission denied'));
    expect(await useTripStore.getState().updateItem('walk', { imageUrl: 'https://example.com/photo.jpg' })).toBe(false);
    expect(useTripStore.getState().items[0]).not.toHaveProperty('imageUrl');
    expect(useTripStore.getState().lastSaveError).toBe('Permission denied');
    vi.restoreAllMocks();
  });
});

describe('trip restaurants', () => {
  const idea = {
    id: 'cafe', title: 'Café', type: 'food' as const, location: { ...item.location, latitude: 48.86, longitude: 2.33 },
    foodDetails: { mealType: 'Lunch' as const, region: 'Paris' },
  };
  const meal = { ...idea, startDate: '2026-10-17T12:30:00' };
  const ideas = () => currentRestaurantIdeas(useTripStore.getState());
  const calendar = () => buildCalendar(groupTimeline(useTripStore.getState().items, {}, ['food']));

  it('keeps undated ideas outside the itinerary, copies them with the trip and isolates them on switch', async () => {
    const { saveRestaurant, setCurrentTrip, duplicateTrip } = useTripStore.getState();
    await saveRestaurant('paris', idea.id, idea);
    expect(sdk.updateDoc.mock.calls[0][1]).toStrictEqual({ restaurantIdeas: [idea] });
    expect(ideas()).toEqual([idea]);
    expect(useTripStore.getState().items).toEqual([item]);
    expect(calendar()[0].flexible).toHaveLength(0);
    await duplicateTrip('paris');
    expect(sdk.addDoc.mock.calls[0][1].restaurantIdeas).toEqual([idea]);
    setCurrentTrip('rome');
    expect(ideas()).toEqual([]);
    await expect(saveRestaurant('paris', idea.id, null)).rejects.toThrow();
    setCurrentTrip('paris');
    expect(ideas()).toEqual([idea]);
    await saveRestaurant('paris', idea.id, null);
    expect(ideas()).toEqual([]);
    expect(sdk.updateDoc.mock.calls[1][1]).toEqual({ restaurantIdeas: [] });
  });

  it('moves a restaurant in and out of the itinerary in a single write, retaining the same ID', async () => {
    const refresh = vi.spyOn(useTripStore.getState(), 'refreshWeather').mockResolvedValue(undefined);
    try {
      const { saveRestaurant, updateItem } = useTripStore.getState();
      await saveRestaurant('paris', idea.id, idea);
      expect(refresh).not.toHaveBeenCalled();
      await saveRestaurant('paris', idea.id, meal);
      expect(sdk.updateDoc).toHaveBeenCalledTimes(2);
      expect(sdk.updateDoc.mock.calls[1][1]).toStrictEqual({ items: [item, meal], restaurantIdeas: [] });
      expect(ideas()).toEqual([]);
      expect(calendar()[0].timed[0].entry.id).toEqual(idea.id);
      await updateItem(idea.id, { startDate: '2026-10-18T13:30:00' });
      expect(calendar()[1].timed[0].start).toBe(810);
      await saveRestaurant('paris', idea.id, idea);
      expect(sdk.updateDoc.mock.calls[3][1]).toStrictEqual({ items: [item], restaurantIdeas: [idea] });
      expect(ideas()).toEqual([idea]);
      expect(calendar()[0].timed).toHaveLength(0);
    } finally { refresh.mockRestore(); }
  });

  it('accepts remote changes when the only scheduled meal becomes an idea again', () => {
    const { syncTrips } = useTripStore.getState();
    syncTrips([{ ...trip, items: [meal] }]);
    syncTrips([{ ...trip, items: [], restaurantIdeas: [idea] }]);
    expect(calendar()).toEqual([]);
    expect(ideas()).toEqual([idea]);
  });

  it('rolls back both lists after a failed reservation without losing the original idea', async () => {
    const { saveRestaurant } = useTripStore.getState();
    await saveRestaurant('paris', idea.id, idea);
    sdk.updateDoc.mockRejectedValueOnce(new Error('Offline'));
    await expect(saveRestaurant('paris', idea.id, meal)).rejects.toThrow('Offline');
    expect(ideas()).toEqual([idea]);
    expect(useTripStore.getState().items).toEqual([item]);
    expect(useTripStore.getState().trips[0].items).toEqual([item]);
    await expect(saveRestaurant('paris', item.id, null)).rejects.toThrow();
  });
});

describe('timeline editing', () => {
  it('updates the booking deadline when dragging an activity to the next day on the timeline', async () => {
    const refresh = vi.spyOn(useTripStore.getState(), 'refreshWeather').mockResolvedValue(undefined);
    try {
      const activityBooking = {
        status: 'not-booked' as const, opensBefore: { amount: 2, unit: 'weeks' as const }, bookBy: '2026-10-03',
      };
      useTripStore.setState({ items: [{ ...item, activityBooking }] });
      await useTripStore.getState().reorderItems(item.id, null, '2026-10-18');
      const expected = { ...activityBooking, bookBy: '2026-10-04' };
      expect(useTripStore.getState().items[0].activityBooking).toEqual(expected);
      expect(sdk.updateDoc.mock.calls[0][1].items[0].activityBooking).toEqual(expected);
    } finally { refresh.mockRestore(); }
  });

  it('rolls back a failed undo and can retry to restore the original untimed timeline item in storage', async () => {
    const refresh = vi.spyOn(useTripStore.getState(), 'refreshWeather').mockResolvedValue(undefined);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { updateItem } = useTripStore.getState();
      const timeline = () => groupTimeline(useTripStore.getState().items, trip.dayDescriptions, ['activity']);
      const source = buildCalendar(timeline())[0].flexible[0];
      const update = changeCalendarDates(source, 'move', '2026-10-17', '2026-10-18', 540);
      const change = calendarChange(item, update);
      expect(await updateItem(item.id, update)).toBe(true);
      const undo = () => updateItem(item.id, calendarUndoUpdate(useTripStore.getState().items[0], change)!);
      sdk.updateDoc.mockRejectedValueOnce(new Error('Offline'));
      expect(await undo()).toBe(false);
      expect(buildCalendar(timeline())[1].timed[0].start).toBe(540);
      expect(await undo()).toBe(true);
      expect(buildCalendar(timeline())[0].flexible[0]._renderDate).toBe(item.startDate);
      expect(timeline()[1].items).toHaveLength(0);
      expect(sdk.updateDoc.mock.calls[2][1].items).toStrictEqual([item]);
      expect(useTripStore.getState().trips[0].items).toEqual([item]);
    } finally {
      refresh.mockRestore();
      log.mockRestore();
    }
  });

  it('saves the selected calendar range once and displays the same dates on the timeline', async () => {
    const refresh = vi.spyOn(useTripStore.getState(), 'refreshWeather').mockResolvedValue(undefined);
    try {
      const day = '2026-10-18';
      const dates = calendarSelection({ day, minute: 675 }, { day, minute: 555 });
      const added = { ...item, ...dates, id: 'tour', title: 'Morning tour' };
      expect(sdk.updateDoc).not.toHaveBeenCalled();
      expect(await useTripStore.getState().addItem(added)).toBe(true);
      expect(sdk.updateDoc).toHaveBeenCalledTimes(1);
      expect(sdk.updateDoc.mock.calls[0][1].items).toEqual([item, added]);
      const groups = groupTimeline(useTripStore.getState().items, trip.dayDescriptions, ['activity']);
      expect(groups[1].items[0]).toMatchObject({
        id: 'tour', _renderDate: '2026-10-18T09:15:00', endDate: '2026-10-18T11:15:00',
      });
      expect(buildCalendar(groups)[1].timed[0]).toMatchObject({ start: 555, end: 675, estimated: false });
    } finally { refresh.mockRestore(); }
  });

  it('saves a calendar drop once, reflects it in the timeline and restores both views on a failed resize', async () => {
    const refresh = vi.spyOn(useTripStore.getState(), 'refreshWeather').mockResolvedValue(undefined);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const timeline = () => groupTimeline(useTripStore.getState().items, trip.dayDescriptions, ['activity']);
    try {
      const { updateItem } = useTripStore.getState();
      const source = buildCalendar(timeline())[0].flexible[0];
      const dates = changeCalendarDates(source, 'move', '2026-10-17', '2026-10-18', 540);
      expect(await updateItem(item.id, calendarUpdate([item], source, dates))).toBe(true);
      expect(sdk.updateDoc).toHaveBeenCalledTimes(1);
      expect(sdk.updateDoc.mock.calls[0][1].items).toEqual([{ ...item, startDate: '2026-10-18T09:00:00' }]);
      expect(timeline()[0].items).toHaveLength(0);
      expect(timeline()[1].items[0]._renderDate).toBe('2026-10-18T09:00:00');
      expect(useTripStore.getState().trips[0].items).toEqual(useTripStore.getState().items);
      const block = buildCalendar(timeline())[1].timed[0];
      sdk.updateDoc.mockRejectedValueOnce(new Error('Offline'));
      expect(await updateItem(item.id, changeCalendarDates(block.entry, 'end', '2026-10-18', '2026-10-18', 30))).toBe(false);
      expect(timeline()[1].items[0].endDate).toBeUndefined();
      expect(buildCalendar(timeline())[1].timed[0]).toEqual(block);
    } finally {
      refresh.mockRestore();
      log.mockRestore();
    }
  });

  it('restores the original item when an inline note fails and allows the same edit to be retried', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { updateItem } = useTripStore.getState();
      const change = { importantNotes: 'Collect tickets at the door.' };
      sdk.updateDoc.mockRejectedValueOnce(new Error('Offline'));
      expect(await updateItem(item.id, change)).toBe(false);
      expect(useTripStore.getState().items).toEqual([item]);
      expect(await updateItem(item.id, change)).toBe(true);
      expect(useTripStore.getState().items).toEqual([{ ...item, ...change }]);
    } finally { log.mockRestore(); }
  });

  it('saves and clears important notes independently of the description and booking status', async () => {
    const details = { description: 'Meet by the river.', activityBooking: { status: 'not-booked' as const } };
    const importantNotes = 'Free, but needs to be booked!\nBring ID.';
    const { updateItem } = useTripStore.getState();
    expect(await updateItem(item.id, { ...details, importantNotes })).toBe(true);
    expect(sdk.updateDoc.mock.calls[0][1].items[0]).toEqual({ ...item, ...details, importantNotes });
    expect(await updateItem(item.id, { importantNotes: undefined })).toBe(true);
    expect(sdk.updateDoc.mock.calls[1][1].items[0]).toEqual({ ...item, ...details });
    expect(sdk.updateDoc.mock.calls[1][1].items[0]).not.toHaveProperty('importantNotes');
  });

  it('saves a completed manual entry with the selected date and optional dining time', async () => {
    const refresh = vi.spyOn(useTripStore.getState(), 'refreshWeather').mockResolvedValue(undefined);
    try {
      const dinner = { ...item, id: 'new', title: 'Dinner', type: 'food' as const, startDate: '2026-10-18T19:30:00' };
      expect(await useTripStore.getState().addItem(dinner)).toBe(true);
      expect(sdk.updateDoc).toHaveBeenCalledTimes(1);
      expect(sdk.updateDoc.mock.calls[0][1].items).toEqual([item, dinner]);
    } finally { refresh.mockRestore(); }
  });

  it('rolls back unsuccessful additions so a retry can save once', async () => {
    sdk.updateDoc.mockRejectedValueOnce(new Error('Offline'));
    expect(await useTripStore.getState().addItem({ ...item, id: 'draft' })).toBe(false);
    expect(useTripStore.getState().items).toEqual([item]);
    expect(useTripStore.getState().lastSaveError).toBe('Offline');
  });

  it('clears selected dates and map focus when switching trips', () => {
    useTripStore.getState().setActiveDayKey('2026-10-18');
    useTripStore.getState().toggleDayFilter('2026-10-18');
    useTripStore.getState().setFocusedLocation({ lat: 12, lng: 13 });
    useTripStore.getState().setCurrentTrip('rome');
    expect(useTripStore.getState()).toMatchObject({ activeDayKey: '', hiddenDayFilters: [], focusedLocation: null });
  });
});
