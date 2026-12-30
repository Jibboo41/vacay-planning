import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import EditItineraryModal from '../src/components/modals/EditItineraryModal';

vi.mock('../src/data/api', () => ({}));
vi.mock('../src/data/itemImages', () => ({}));
vi.mock('../src/store/useTripStore', () => ({
  useTripStore: { getState: () => ({ currentTripId: 'london' }) },
}));

function edit(endDate?: string) {
  return renderToStaticMarkup(createElement(EditItineraryModal, {
    item: {
      id: 'show', type: 'activity', title: 'Theatre', startDate: '2027-07-02T19:00:00', endDate,
      location: { name: 'London', address: '', latitude: null, longitude: null },
    },
    onClose: vi.fn(),
    onSave: vi.fn(),
  }));
}

describe('optional itinerary end fields', () => {
  it('keeps a calendar estimate out of the edit form', () => {
    const form = edit();
    expect(form).toContain('Add end date or time');
    expect(form).not.toContain('item-end-date');
    expect(form).not.toContain('item-end-time');
    expect(form).not.toContain('21:30');
  });

  it('shows a saved date without opening the time field', () => {
    const form = edit('2027-07-03');
    expect(form).toMatch(/id="item-end-date"[^>]*value="2027-07-03"/);
    expect(form).toContain('Add end time');
    expect(form).not.toContain('item-end-time');
  });

  it('shows both fields for an explicit end, including midnight', () => {
    const form = edit('2027-07-03T00:00:00');
    expect(form).toMatch(/id="item-end-date"[^>]*value="2027-07-03"/);
    expect(form).toMatch(/id="item-end-time"[^>]*value="00:00"/);
  });
});
