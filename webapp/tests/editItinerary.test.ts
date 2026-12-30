import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import EditItineraryModal from '../src/components/modals/EditItineraryModal';
import { defaultEndFields } from '../src/core/calendar';

vi.mock('../src/data/api', () => ({}));
vi.mock('../src/data/itemImages', () => ({}));
vi.mock('../src/store/useTripStore', () => ({
  useTripStore: { getState: () => ({ currentTripId: 'london' }) },
}));

function edit(endDate?: string, imageUrl?: string) {
  return renderToStaticMarkup(createElement(EditItineraryModal, {
    item: {
      id: 'show', type: 'activity', title: 'Theatre', startDate: '2027-07-02T19:00:00', endDate, imageUrl,
      location: { name: 'London', address: '', latitude: null, longitude: null },
    },
    onClose: vi.fn(),
    onSave: vi.fn(),
  }));
}

describe('photo controls in Edit details', () => {
  it('keeps the preview and removal action visible while hiding the link and file picker', () => {
    const form = edit(undefined, 'https://example.com/photo.jpg');
    expect(form).toContain('<img src="https://example.com/photo.jpg"');
    expect(form).toContain('Change photo');
    expect(form).toContain('Use category icon');
    expect(form).not.toContain('type="url"');
    expect(form).not.toContain('type="file"');
  });

  it('offers to add a photo without displaying an empty URL field', () => {
    const form = edit();
    expect(form).toContain('Add photo');
    expect(form).not.toContain('type="url"');
    expect(form).not.toContain('Use category icon');
  });
});

describe('optional itinerary end fields', () => {
  it('keeps a calendar estimate out of the edit form', () => {
    const form = edit();
    expect(form).toContain('Add end time');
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

describe('Add end time', () => {
  it('adds 2½ hours without rounding the start time', () => {
    expect(defaultEndFields('2027-07-02', '19:07')).toEqual({ date: '2027-07-02', time: '21:37' });
  });

  it('advances the date at midnight, including across years', () => {
    expect(defaultEndFields('2027-07-02', '21:30')).toEqual({ date: '2027-07-03', time: '00:00' });
    expect(defaultEndFields('2027-07-02', '22:00', '2027-07-02')).toEqual({ date: '2027-07-03', time: '00:30' });
    expect(defaultEndFields('2027-12-31', '23:45')).toEqual({ date: '2028-01-01', time: '02:15' });
  });

  it('keeps an existing end date and only suggests the time', () => {
    expect(defaultEndFields('2027-07-02', '09:00', '2027-07-05')).toEqual({ date: '2027-07-05', time: '11:30' });
  });

  it('distinguishes a missing start time from midnight', () => {
    expect(defaultEndFields('2027-07-02', '')).toEqual({ date: '2027-07-02', time: '' });
    expect(defaultEndFields('2027-07-02', '00:00')).toEqual({ date: '2027-07-02', time: '02:30' });
  });
});
