import { describe, expect, it } from 'vitest';
import { APP_ROUTES, isAppRoute, MOBILE_TABS, MORE_ROUTES, withTimelineAddAction } from '../src/app/routes';

describe('mobile navigation', () => {
  it('puts Calendar second and Map after Add without moving the desktop entries', () => {
    expect(MOBILE_TABS.map(entry => entry.key)).toEqual(['timeline', 'calendar', 'todo', 'add', 'map']);
    expect(withTimelineAddAction(APP_ROUTES).slice(0, 7).map(entry => entry.key)).toEqual([
      'timeline', 'calendar', 'map', 'summary', 'todo', 'add', 'costs',
    ]);
  });

  it('includes Costs and Restaurants in More and exposes each route exactly once', () => {
    expect(MORE_ROUTES.map(route => route.path)).toContain('/costs');
    expect(MORE_ROUTES.map(route => route.path)).toContain('/restaurants');
    const routes = [...MOBILE_TABS.filter(isAppRoute), ...MORE_ROUTES];
    expect(routes.map(route => route.path).sort()).toEqual(APP_ROUTES.map(route => route.path).sort());
  });
});
