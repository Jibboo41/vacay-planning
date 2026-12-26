import { useState } from 'react';
import { PenLine, ClipboardPaste, StickyNote, Utensils } from 'lucide-react';
import { useTripStore } from '../store/useTripStore';
import type { ItineraryItem } from '../core/models';
import { isDayKey, localDayKey, timelineDayKey } from '../core/timelineDetails';
import AddMenu, { type AddMenuOption } from './AddMenu';
import AddItineraryModal from './modals/AddItineraryModal';
import AddNoteModal from './modals/AddNoteModal';
import EditItineraryModal from './modals/EditItineraryModal';
import AiScoutModal from './modals/AiScoutModal';

export default function GlobalControls() {
  const items = useTripStore(state => state.items);
  const addItem = useTripStore(state => state.addItem);
  const activeDayKey = useTripStore(state => state.activeDayKey);
  const isAddMenuOpen = useTripStore(state => state.isAddMenuOpen);
  const addMenuAnchor = useTripStore(state => state.addMenuAnchor);
  const closeAddMenu = useTripStore(state => state.closeAddMenu);
  const hasTrip = useTripStore(state => !!state.currentTripId);
  const tripTitle = useTripStore(state =>
    state.trips.find(trip => trip.id === state.currentTripId)?.title);

  const [addVisible, setAddVisible] = useState(false);
  const [addNoteVisible, setAddNoteVisible] = useState(false);
  const [draft, setDraft] = useState<ItineraryItem | null>(null);
  const [scoutVisible, setScoutVisible] = useState(false);

  const getActiveDayKey = () => isDayKey(activeDayKey) ? activeDayKey :
    items.map(item => timelineDayKey(item.startDate)).filter(isDayKey).sort()[0] || localDayKey(new Date());

  const addManualItem = () => setDraft({
    id: `manual-${Date.now()}`,
    type: 'activity',
    title: '',
    startDate: getActiveDayKey(),
    location: { name: '', address: '', latitude: null, longitude: null },
  });

  const addMenuOptions: AddMenuOption[] = [
    {
      key: 'parse',
      label: 'Paste a booking',
      description: 'Read a confirmation with AI',
      icon: ClipboardPaste,
      color: 'var(--sys-purple)',
      background: 'rgba(191, 90, 242, 0.16)',
      onSelect: () => setAddVisible(true),
    },
    {
      key: 'manual',
      label: 'Add manually',
      description: 'Create an item yourself',
      icon: PenLine,
      color: 'var(--sys-blue)',
      background: 'rgba(10, 132, 255, 0.16)',
      onSelect: addManualItem,
    },
    {
      key: 'note',
      label: 'Note',
      description: 'Jot down a note for the trip',
      icon: StickyNote,
      color: 'var(--sys-orange)',
      background: 'rgba(255, 159, 10, 0.16)',
      onSelect: () => setAddNoteVisible(true),
    },
    {
      key: 'scout',
      label: 'Find food',
      description: 'Find places to eat with AI',
      icon: Utensils,
      color: 'var(--sys-green)',
      background: 'rgba(48, 209, 88, 0.16)',
      onSelect: () => setScoutVisible(true),
    },
  ];

  return (
    <>
      {isAddMenuOpen && hasTrip && (
        <AddMenu
          anchor={addMenuAnchor}
          tripTitle={tripTitle}
          options={addMenuOptions}
          onClose={closeAddMenu}
        />
      )}

      {addVisible && <AddItineraryModal onClose={() => setAddVisible(false)} onAdd={addItem} />}

      {addNoteVisible && <AddNoteModal activeDayKey={getActiveDayKey()} onClose={() => setAddNoteVisible(false)} onAdd={(dayKey, title, content, importantNotes) => {
          const note: ItineraryItem = {
            id: `note-${Date.now()}`,
            type: 'note', title: title.trim() || 'Note', description: content, importantNotes,
            startDate: dayKey,
            location: { name: '', address: '', latitude: null, longitude: null },
          };
          addItem(note);
      }} />}

      {draft && (
        <EditItineraryModal
          isNew
          item={draft}
          onClose={() => setDraft(null)}
          onSave={(_, updates) => addItem({ ...draft, ...updates })}
        />
      )}

      {scoutVisible && (
        <AiScoutModal
          onClose={() => setScoutVisible(false)}
          onAdd={(item: ItineraryItem) => {
            addItem(item);
            setScoutVisible(false);
          }}
        />
      )}
    </>
  );
}
