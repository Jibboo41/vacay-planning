/* Browser test doubles only. No credentials or production service connections. */
import type { ItineraryItem, RestaurantIdea } from '../src/core/models';

const location = { name: 'Paris', address: '', latitude: null, longitude: null };
const items: ItineraryItem[] = [
  { id: 'flight', title: 'Flight to Paris', type: 'flight', confirmationNumber: 'FR7Q42', startDate: '2026-10-17T10:10:00', location, cost: 620, paidAmount: 620 },
  { id: 'hotel', title: 'Saint-Germain stay', type: 'hotel', startDate: '2026-10-17T15:00:00', endDate: '2026-10-20T11:00:00', location: { ...location, name: 'Saint-Germain-des-Prés' }, cost: 780, paidAmount: 200 },
  { id: 'walk', title: 'Evening along the Seine', type: 'activity', startDate: '2026-10-17T18:00:00', location: { ...location, name: 'Seine riverbanks' }, description: 'A relaxed walk after checking in.' },
  { id: 'louvre', title: 'A morning at the Louvre', type: 'activity', startDate: '2026-10-18T10:00:00', location: { ...location, name: 'Musée du Louvre' }, cost: 32 },
];
const initial = [{ id: 'preview-paris', title: 'Paris getaway', userId: 'preview-user', createdAt: 1, items,
  dayDescriptions: { '2026-10-17': 'Arrive in Paris and get settled. Keep the afternoon easy, with a little exploring along the Seine in the evening.' },
  todos: [{ id: 'todo-1', text: 'Book Louvre tickets', completed: false, createdAt: 1, category: 'Reservations', dueDate: '2026-10-16' }],
  packingItems: [{ id: 'pack-1', text: 'Walking shoes', completed: false, category: 'Luggage', createdAt: 1 }],
  expenses: [{ id: 'expense-1', title: 'Airport transfer', amount: 60, paidAmount: 0, paid: false, category: 'Other' }],
  generalNotes: [{ id: 'note-1', title: 'Around Paris', content: 'Leave room for a slow morning and a café stop.', createdAt: 1 }],
  creditCards: [{ id: 'card-1', name: 'Travel card', categories: ['Dining', 'Lodging'], cashback: { Dining: 3, Lodging: 2 }, noForeignTxFee: true, notes: 'Use for meals and the hotel.' }],
  weather: { lastUpdated: Date.now(), forecast: ['2026-10-17', '2026-10-18', '2026-10-19', '2026-10-20'].map(date => ({ date, tempHigh: 64, tempLow: 51, condition: 'Partly cloudy', icon: '⛅', rainfall: .1, snowfall: 0 })) },
}];
type PreviewTrip = Record<string, unknown> & { id: string };
const bookingItems: ItineraryItem[] = [
  { ...items[2], id: 'show-booked', title: 'The Greatest Showman', startDate: '2027-07-02T19:00:00', location: { ...location, name: 'Theatre Royal Drury Lane' }, activityBooking: { status: 'booked' } },
  { ...items[2], id: 'walk-not-required', title: 'Evening along the Thames', startDate: '2027-07-02T21:30:00', location: { ...location, name: 'South Bank' }, activityBooking: { status: 'not-required' } },
  { ...items[3], id: 'museum-not-booked', title: 'Museum visit', startDate: '2027-07-03T10:00:00', location: { ...location, name: 'London' }, activityBooking: { status: 'not-booked', opensBefore: { amount: 90, unit: 'days' }, bookBy: '2027-06-20', url: 'https://example.com/book' } },
];
const bookingInitial = [{ ...initial[0], id: 'preview-booking', title: 'London activities', items: bookingItems, dayDescriptions: {}, weather: null }];
const londonActivity = { type: 'activity', location: { ...location, name: 'London' } } as const;
const deadlineItems: ItineraryItem[] = [
  ...bookingItems,
  { ...londonActivity, id: 'park', title: 'Richmond Park guided walk', type: 'hiking', startDate: '2027-07-04T10:00:00', activityBooking: { status: 'not-booked' } },
  { ...londonActivity, id: 'bridge', title: 'Tower Bridge', startDate: '2027-07-03T13:00:00', activityBooking: { status: 'not-booked', opensBefore: { amount: 6, unit: 'weeks' } } },
  { ...londonActivity, id: 'palace', title: 'Buckingham Palace tour', startDate: '2027-07-05T12:00:00', activityBooking: { status: 'not-booked', bookBy: '2026-08-01' } },
  { ...londonActivity, id: 'river', title: 'Thames evening cruise', startDate: '2027-07-04T19:00:00', activityBooking: { status: 'not-booked', bookBy: '2027-06-30', url: 'https://example.com/cruise' } },
];
const deadlinesInitial = [{ ...bookingInitial[0], id: 'preview-deadlines', items: deadlineItems, todos: [] }];
const calendarInitial = [{ ...bookingInitial[0], id: 'preview-calendar', title: 'London & Paris', items: [
  { ...items[0], title: 'Flight to London', startDate: '2027-07-02T08:00:00', endDate: '2027-07-02T10:30:00' },
  { ...items[1], title: 'The Bloomsbury', startDate: '2027-07-02T15:00:00', endDate: '2027-07-05T11:00:00' },
  { ...bookingItems[0], importantNotes: 'Pick up tickets at the box office.' },
  bookingItems[1], bookingItems[2],
  { ...londonActivity, id: 'note', type: 'note', title: 'Buy an Oyster card', startDate: '2027-07-02' },
  { ...londonActivity, id: 'market', type: 'food', title: 'Lunch at Borough Market', startDate: '2027-07-03T12:00:00', endDate: '2027-07-03T13:00:00' },
  { ...londonActivity, id: 'westminster', title: 'Westminster Abbey', startDate: '2027-07-04T09:30:00' },
  { ...londonActivity, id: 'tea', type: 'food', title: 'Afternoon tea', startDate: '2027-07-04T15:00:00' },
  { ...londonActivity, id: 'train', type: 'transit', title: 'Eurostar to Paris', startDate: '2027-07-05T12:30:00', endDate: '2027-07-05T15:40:00' },
  { ...items[2], startDate: '2027-07-05T18:00:00' },
  { ...items[3], startDate: '2027-07-06T10:00:00' },
  { ...items[2], id: 'cruise', title: 'Evening cruise', startDate: '2027-07-06T22:30:00' },
  { ...items[2], id: 'garden', title: 'Luxembourg Gardens', startDate: '2027-07-07T12:00:00' },
  { ...items[0], id: 'home', title: 'Fly home', startDate: '2027-07-09T11:15:00', endDate: '2027-07-09T18:25:00' },
], dayDescriptions: { '2027-07-02': 'Arrive in London and get settled.', '2027-07-05': 'Travel to Paris by train.' } }];
const importantNotesInitial = [{ ...bookingInitial[0], id: 'preview-important-notes', items: [
  {
    ...bookingItems[0],
    imageUrl: '/tests/fixtures/paris-thumbnail.jpg',
    title: 'Evening along the Seine',
    location: { ...location, name: 'Pont Neuf', address: 'Pont Neuf, Île de la Cité, 75001 Paris, France' },
    description: 'Meet the guide by the river.',
    importantNotes: 'Free, but needs to be booked!',
    activityBooking: bookingItems[2].activityBooking,
  },
  { ...items[3], startDate: '2027-07-03T10:00:00' },
], title: 'Paris weekend' }];
const mapInitial = [{ ...initial[0], id: 'preview-map', title: 'Paris map and transit preview', items: [
  items[0],
  { ...items[2], imageUrl: '/tests/fixtures/paris-thumbnail.jpg', location: { ...location, name: 'Seine riverbanks', latitude: 48.8584, longitude: 2.2945 } },
  { ...items[3], location: { ...location, name: 'Musée du Louvre', latitude: 48.8606, longitude: 2.3376 } },
  { id: 'broken-photo', type: 'activity', title: 'Notre-Dame visit', startDate: '2026-10-18T12:00:00', imageUrl: '/tests/fixtures/missing.jpg', location: { ...location, name: 'Notre-Dame', latitude: 48.853, longitude: 2.3499 } },
  { id: 'train', type: 'transit', title: 'Train to Paris', startDate: '2026-10-17T12:00:00', cost: 150, paidAmount: 50, location: { ...location, name: 'Gare du Nord', latitude: 48.8809, longitude: 2.3553 } },
] }];
const restaurantIdeas: RestaurantIdea[] = [
  { id: 'hearth', type: 'food', title: 'Hearth & Barley', foodDetails: { region: 'Edinburgh', cuisine: 'Scottish' },
    location: { name: 'Hearth & Barley', address: 'Victoria Street', latitude: 55.9486, longitude: -3.1936 },
    description: 'Try the leek tart. Walk-ins welcome at the bar.' },
  { id: 'camille', type: 'food', title: 'Chez Camille', foodDetails: { region: 'Paris', cuisine: 'French' },
    location: { name: 'Chez Camille', address: 'Rue de la Paix', latitude: 48.8694, longitude: 2.3308 },
    description: 'Outdoor tables near the garden.' },
  { id: 'aurore', type: 'food', title: 'Café Aurore', foodDetails: { region: 'Paris', cuisine: 'Bakery' },
    location: { ...location, name: 'Café Aurore' } },
];
const restaurantsInitial = [{ ...bookingInitial[0], id: 'preview-restaurants', title: 'Europe 2027 · Sample trip', restaurantIdeas,
  items: [{ id: 'london', type: 'food', title: 'Market Kitchen', startDate: '2027-07-03T18:45:00',
    location: { name: 'Market Kitchen', address: 'Exmouth Market', latitude: 51.526, longitude: -0.108 },
    foodDetails: { region: 'London', mealType: 'Dinner', cuisine: 'Spanish' }, description: 'Dinner before the show.' }] }];
const scenario = new URLSearchParams(window.location.search).get('scenario');
const scenarios = new Map<string, PreviewTrip[]>([
  ['booking', bookingInitial], ['deadlines', deadlinesInitial], ['map', mapInitial],
  ['important-notes', importantNotesInitial], ['calendar', calendarInitial], ['restaurants', restaurantsInitial],
]);
const fixture = scenario && scenarios.get(scenario);
const storageKey = fixture ? `vacay_preview_${scenario}_trips` : 'vacay_preview_trips';
let trips: PreviewTrip[] = JSON.parse(localStorage.getItem(storageKey) || 'null') || fixture || initial;
localStorage.setItem('vacay_current_trip_id', trips[0]?.id || '');
export const db = {};
export const auth = { currentUser: { uid: 'preview-user', displayName: 'Preview account', email: 'preview@example.test', photoURL: null }, signOut: async () => {} };
export const googleProvider = {};
export const getRedirectResult = async () => null;
export const onAuthStateChanged = (_auth: unknown, callback: (user: typeof auth.currentUser) => void) => { queueMicrotask(() => callback(auth.currentUser)); return () => {}; };
export const signInWithPopup = async () => ({ user: auth.currentUser });
export const signOut = async () => {};
type Snapshot = { docs: { id: string; data: () => Omit<PreviewTrip, 'id'> }[] };
const listeners = new Set<(snapshot: Snapshot) => void>();
const snapshot = (): Snapshot => ({ docs: trips.map(trip => ({ id: trip.id, data: () => Object.fromEntries(Object.entries(trip).filter(([key]) => key !== 'id')) })) });
const publish = () => { localStorage.setItem(storageKey, JSON.stringify(trips)); listeners.forEach(listener => listener(snapshot())); };
export const collection = (_db: unknown, name: string) => name;
export const where = (...args: unknown[]) => args;
export const query = (...args: unknown[]) => args;
export const onSnapshot = (_query: unknown, callback: (value: Snapshot) => void) => { listeners.add(callback); queueMicrotask(() => callback(snapshot())); return () => { listeners.delete(callback); }; };
export const doc = (_db: unknown, _name: string, id: string) => ({ id });
export class FieldPath { segments: string[]; constructor(...segments: string[]) { this.segments = segments; } }
const DELETE = Symbol('delete');
export const deleteField = () => DELETE;
let failNextSave = new URLSearchParams(window.location.search).has('failNextSave');
export const updateDoc = async (reference: { id: string }, patch: FieldPath | Record<string, unknown>, value?: unknown) => {
  if (failNextSave || localStorage.getItem('vacay_preview_fail_saves') === 'true') {
    failNextSave = false;
    throw new Error('Preview: simulated save failure');
  }
  trips = trips.map(trip => {
    if (trip.id !== reference.id) return trip;
    if (!(patch instanceof FieldPath)) return { ...trip, ...patch };
    const [field, key] = patch.segments;
    const next = { ...(trip[field] as Record<string, unknown>), [key]: value };
    if (value === DELETE) delete next[key];
    return { ...trip, [field]: next };
  });
  publish();
};
export const addDoc = async (_collection: unknown, data: Record<string, unknown>) => { const id = crypto.randomUUID(); trips.push({ ...data, id }); publish(); return { id }; };
export const deleteDoc = async (reference: { id: string }) => { trips = trips.filter(trip => trip.id !== reference.id); publish(); };
export const getStorage = () => ({});
export const ref = (_storage: unknown, path: string) => ({ path });
const images = new Map<string, string>();
export const uploadBytes = async (reference: { path: string }, blob: Blob) => {
  const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
  images.set(reference.path, data);
};
export const getDownloadURL = async (reference: { path: string }) => images.get(reference.path)!;
export const deleteObject = async (reference: { path: string }) => { images.delete(reference.path); };
