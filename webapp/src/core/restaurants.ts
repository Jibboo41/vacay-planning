import type { FoodDetails, ItineraryItem, Location, Restaurant, RestaurantIdea } from './models';
import { safeBookingUrl } from './activityBooking';
import { calendarMinutes, calendarOrder, changeCalendarDates } from './calendar';
import { hasCoordinates, isDayKey, timelineDayKey } from './timelineDetails';

export const regionName = (value = '') => value.trim().replace(/\s+/g, ' ');
export const regionKey = (value?: string) => regionName(value).toLowerCase();

export function restaurantGroups(items: ItineraryItem[], ideas: RestaurantIdea[]) {
  const meals = items.filter((item): item is ItineraryItem & { type: 'food' } => item.type === 'food');
  const groups = new Map<string, { key: string; name: string; places: Restaurant[] }>();
  for (const place of [...ideas, ...meals]) {
    const name = regionName(place.foodDetails?.region);
    const key = regionKey(name);
    if (!groups.has(key)) groups.set(key, { key, name, places: [] });
    groups.get(key)!.places.push(place);
  }
  for (const group of groups.values()) {
    group.places.sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '') || a.title.localeCompare(b.title));
  }
  return [...groups.values()].sort((a, b) => Number(!a.name) - Number(!b.name) || a.name.localeCompare(b.name));
}

export function restaurantPins(ideas: RestaurantIdea[], items: ItineraryItem[], filters: string[]) {
  if (!filters.includes('food')) return [];
  const scheduled = new Set(items.map(item => item.id));
  return ideas.filter(idea => !scheduled.has(idea.id) && hasCoordinates(idea));
}

export interface RestaurantFields {
  title: string;
  region: string;
  cuisine: string;
  description: string;
  website: string;
  location: Location;
  meal: NonNullable<FoodDetails['mealType']> | '';
  date: string;
  time: string;
  confirmation: string;
}

export function restaurantFromFields(
  original: Restaurant, fields: RestaurantFields, items: ItineraryItem[],
): Restaurant {
  const title = fields.title.trim();
  if (!title) throw new Error('Enter a restaurant name.');
  const { startDate, endDate, sortOrder, ...details } = original;
  const place = {
    ...details,
    title,
    description: fields.description.trim() || undefined,
    location: {
      ...fields.location, address: fields.location.address.trim(),
      name: fields.location.name && fields.location.name !== original.title ? fields.location.name : title,
    },
    foodDetails: {
      ...original.foodDetails,
      mealType: fields.meal || undefined,
      region: regionName(fields.region) || undefined,
      cuisine: fields.cuisine.trim() || undefined,
      officialUrl: safeBookingUrl(fields.website) || undefined,
    },
  };
  if (!fields.date) {
    delete place.confirmationNumber;
    return place;
  }
  if (!isDayKey(fields.date) || (fields.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.time))) {
    throw new Error('Choose a valid date and time.');
  }
  const nextStart = fields.time ? fields.date + 'T' + fields.time + ':00' : fields.date;
  const sameStart = startDate && startDate.slice(0, 16) === nextStart.slice(0, 16);
  // Use the same duration and overnight rules as a calendar drag.
  let nextEnd = endDate;
  if (original.startDate && endDate && !sameStart) {
    const minute = calendarMinutes(nextStart);
    const delta = minute === null ? null : minute - (calendarMinutes(startDate) ?? 0);
    nextEnd = changeCalendarDates({ ...original, _renderDate: original.startDate }, 'move',
      timelineDayKey(original.startDate), fields.date, delta).endDate;
  }
  return {
    ...place, startDate: sameStart ? startDate : nextStart, endDate: nextEnd,
    confirmationNumber: fields.confirmation.trim() || undefined,
    sortOrder: sameStart ? sortOrder : calendarOrder(items.filter(item => item.id !== original.id), nextStart) || undefined,
  };
}
