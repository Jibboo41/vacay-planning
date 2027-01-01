import { describe, expect, it } from 'vitest';
import type { RestaurantIdea } from '../src/core/models';
import { restaurantFromFields, restaurantGroups, restaurantPins, type RestaurantFields } from '../src/core/restaurants';

const idea: RestaurantIdea = {
  id: 'cafe', title: 'Café de la Paix', type: 'food',
  location: { name: 'Café de la Paix', address: 'Rue de la Paix', latitude: 48.8, longitude: 2.3 },
  foodDetails: { region: 'Paris', mealType: 'Lunch', happyCowUrl: 'https://example.com/guide' },
};
const fields: RestaurantFields = {
  title: idea.title, location: idea.location, region: 'Paris', cuisine: 'French', meal: 'Lunch',
  description: 'Order the soup', website: 'https://example.org/menu',
  date: '2027-07-05', time: '12:15', confirmation: 'T43',
};
const meal = { ...idea, startDate: '2027-07-05T12:15:00' };

describe('restaurants by region', () => {
  it('groups ideas with scheduled food, normalizes case and spacing and keeps uncategorized meals accessible', () => {
    const groups = restaurantGroups([
      { ...meal, id: 'later', foodDetails: { ...idea.foodDetails!, region: ' paris ' } },
      { ...meal, id: 'old', foodDetails: undefined }, { ...meal, id: 'museum', type: 'activity' },
    ], [idea, { ...idea, id: 'other', foodDetails: { ...idea.foodDetails!, region: '  West   London ' } }]);
    expect(groups.map(group => group.name)).toEqual(['Paris', 'West London', '']);
    expect(groups[0].places.map(place => place.id)).toEqual(['cafe', 'later']);
    expect(groups[2].places[0].id).toBe('old');
  });

  it('only adds located, visible, unscheduled restaurants to idea pins', () => {
    const unpinned = { ...idea, id: 'no-pin', location: { ...idea.location, latitude: null } };
    expect(restaurantPins([idea, unpinned], [], ['food'])).toEqual([idea]);
    expect(restaurantPins([idea], [], ['hotel'])).toEqual([]);
    expect(restaurantPins([idea], [meal], ['food'])).toEqual([]);
  });

  it('schedules with a date alone, or with a time and confirmation, and can return to an idea', () => {
    expect(restaurantFromFields(idea, { ...fields, time: '' }, []).startDate).toEqual('2027-07-05');
    const saved = restaurantFromFields(idea, fields, []);
    expect(saved).toMatchObject({ ...meal, confirmationNumber: 'T43', description: fields.description });
    expect(saved.foodDetails).toMatchObject({ cuisine: 'French', officialUrl: fields.website });
    const unscheduled = restaurantFromFields(saved, { ...fields, date: '' }, []);
    expect(unscheduled).toMatchObject(idea);
    for (const key of ['startDate', 'endDate', 'confirmationNumber', 'sortOrder']) expect(unscheduled).not.toHaveProperty(key);
  });

  it('keeps the duration and extra timeline details when rescheduling an overnight meal', () => {
    const dinner = { ...meal, startDate: '2027-07-01T23:30:00', endDate: '2027-07-02T01:00:00', cost: 30, importantNotes: 'Cash only' };
    const next = restaurantFromFields(dinner, { ...fields, time: '23:45' }, []);
    expect(next).toMatchObject({ cost: 30, importantNotes: 'Cash only', startDate: '2027-07-05T23:45:00', endDate: '2027-07-06T01:15:00' });
  });

  it('preserves a venue and leaves an unspecified meal type open when assigning a region', () => {
    const location = { ...idea.location, name: 'Grand Hôtel' };
    const existing = { ...meal, location, foodDetails: undefined, cost: 20, sortOrder: 8 };
    const updated = restaurantFromFields(existing, { ...fields, location, meal: '' }, [existing]);
    expect(updated).toMatchObject({ location, cost: 20, sortOrder: 8, foodDetails: { region: 'Paris' } });
    expect(updated.foodDetails?.mealType).toBeUndefined();
  });

  it('rejects blank names, invalid dates and unsafe links', () => {
    for (const patch of [{ title: ' ' }, { date: '2027-02-29' }, { time: '24:30' }, { website: 'javascript:alert(1)' }]) {
      expect(() => restaurantFromFields(idea, { ...fields, ...patch }, [])).toThrow();
    }
  });
});
