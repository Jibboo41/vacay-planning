import { useState } from 'react';
import { calendarOrder, type CalendarDates } from '../../core/calendar';
import type { ItineraryItem } from '../../core/models';
import { useTripStore } from '../../store/useTripStore';
import EditItineraryModal from './EditItineraryModal';

/** The Add menu and calendar both use the same unsaved draft and editor. */
export default function ManualItemModal({ startDate, endDate, onClose }: CalendarDates & { onClose: () => void }) {
  const [draft] = useState<ItineraryItem>(() => ({
    id: `manual-${Date.now()}`,
    type: 'activity',
    title: '',
    startDate,
    endDate,
    location: { name: '', address: '', latitude: null, longitude: null },
  }));

  async function save(_: string, updates: Partial<ItineraryItem>) {
    const { items, addItem } = useTripStore.getState();
    const item = { ...draft, ...updates };
    if (item.startDate.includes('T')) item.sortOrder = calendarOrder(items, item.startDate) || undefined;
    return addItem(item);
  }

  return <EditItineraryModal isNew item={draft} onClose={onClose} onSave={save} />;
}
