import {
  BookOpen,
  CalendarDays,
  ListTree,
  CheckSquare,
  Plus,
  CloudSun,
  Compass,
  CreditCard,
  DollarSign,
  Luggage,
  StickyNote,
  Utensils,
  type LucideIcon,
} from 'lucide-react';

export type AppRouteKey =
  | 'timeline'
  | 'calendar'
  | 'map'
  | 'summary'
  | 'todo'
  | 'costs'
  | 'restaurants'
  | 'weather'
  | 'notes'
  | 'packing'
  | 'cards';

export interface AppRoute {
  key: AppRouteKey;
  path: `/${string}`;
  label: string;
  description: string;
  icon: LucideIcon;
}

export const APP_ROUTES: readonly AppRoute[] = [
  { key: 'timeline', path: '/timeline', label: 'Timeline', description: 'Itinerary timeline', icon: ListTree },
  { key: 'calendar', path: '/calendar', label: 'Calendar', description: 'Calendar view', icon: CalendarDays },
  { key: 'map', path: '/map', label: 'Map', description: 'Destinations map', icon: Compass },
  { key: 'summary', path: '/summary', label: 'Summary', description: 'Trip summary outline', icon: BookOpen },
  { key: 'todo', path: '/todo', label: 'To-do', description: 'Trip to-do list', icon: CheckSquare },
  { key: 'costs', path: '/costs', label: 'Costs', description: 'Cost tracker', icon: DollarSign },
  { key: 'restaurants', path: '/restaurants', label: 'Restaurants', description: 'Restaurant ideas and reservations', icon: Utensils },
  { key: 'weather', path: '/weather', label: 'Weather', description: 'Weather forecast', icon: CloudSun },
  { key: 'notes', path: '/notes', label: 'Notes', description: 'Trip notes', icon: StickyNote },
  { key: 'packing', path: '/packing', label: 'Packing', description: 'Packing list', icon: Luggage },
  { key: 'cards', path: '/cards', label: 'Cards', description: 'Credit card strategy', icon: CreditCard },
] as const;

export function findRoute(pathname: string): AppRoute | undefined {
  return APP_ROUTES.find(route =>
    pathname === route.path || pathname.startsWith(`${route.path}/`));
}

export interface NavAction {
  key: 'add';
  label: string;
  description: string;
  icon: LucideIcon;
}

export type NavEntry = AppRoute | NavAction;

export const ADD_TIMELINE_ACTION: NavAction = {
  key: 'add',
  label: 'Add',
  description: 'Add to timeline',
  icon: Plus,
};

/** Places the "Add to timeline" action right after the Todo route. */
export function withTimelineAddAction(routes: readonly AppRoute[]): NavEntry[] {
  const todoIndex = routes.findIndex(route => route.key === 'todo');
  const insertAt = todoIndex === -1 ? routes.length : todoIndex + 1;
  return [...routes.slice(0, insertAt), ADD_TIMELINE_ACTION, ...routes.slice(insertAt)];
}

export function isAppRoute(entry: NavEntry): entry is AppRoute {
  return 'path' in entry;
}

// The desktop rail follows APP_ROUTES. Only the mobile tab bar uses this order.
const MOBILE_TAB_KEYS: readonly AppRouteKey[] = ['timeline', 'calendar', 'todo', 'map'];
export const MOBILE_TABS = withTimelineAddAction(
  MOBILE_TAB_KEYS.map(key => APP_ROUTES.find(route => route.key === key)!),
);
export const MORE_ROUTES = APP_ROUTES.filter(route => !MOBILE_TAB_KEYS.includes(route.key));
