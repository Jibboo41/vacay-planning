import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MobileLayoutContext } from '../src/app/layout';
import CalendarScreen from '../src/components/CalendarScreen';

vi.mock('../src/components/modals/ManualItemModal', () => ({ default: () => null }));
vi.mock('../src/store/useTripStore', () => {
  const state = {
    currentTripId: 'london', activeDayKey: '2027-07-03', activeFilters: ['activity'], dayDescriptions: {},
    items: ['Theatre', 'Museum', 'Park'].map((title, index) => ({
      id: title, title, type: 'activity', startDate: `2027-07-0${index + 2}T11:00:00`,
    })),
  };
  return { useTripStore: (select?: (s: typeof state) => unknown) => select ? select(state) : state };
});

function renderCalendar(mobile: boolean, span: number) {
  vi.stubGlobal('window', { innerWidth: mobile ? 390 : 1280 });
  vi.stubGlobal('sessionStorage', {
    getItem: () => JSON.stringify({ span, date: '2027-07-03', offset: 0, top: 600 }),
  });
  return renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(MobileLayoutContext, { value: mobile }, createElement(CalendarScreen))));
}

describe('calendar day navigation', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('renders only the selected date in the mobile Day grid while keeping the whole trip navigable', () => {
    const page = renderCalendar(true, 1);
    expect(page.match(/class="cal-date"/g)).toHaveLength(1);
    expect(page.match(/class="cal-day[ "]/g)).toHaveLength(1);
    expect(page).toContain('data-date="2027-07-03"');
    expect(page).toContain('Museum');
    expect(page).not.toContain('Theatre');
    expect(page).not.toContain('Park');
    expect(page.match(/<option /g)).toHaveLength(3);
    expect(page).toContain('data-adjacent-day="2027-07-02"');
    expect(page).toContain('data-adjacent-day="2027-07-04"');
  });

  it('keeps horizontal scrolling available in mobile 2 days and desktop Day', () => {
    for (const page of [renderCalendar(true, 2), renderCalendar(false, 1)]) {
      expect(page.match(/class="cal-date"/g)).toHaveLength(3);
      expect(page.match(/class="cal-day[ "]/g)).toHaveLength(3);
    }
  });
});
