import { useRef, useState } from 'react';
import { Pencil, Pin } from 'lucide-react';
import type { ItineraryItem } from '../core/models';
import { useTripStore } from '../store/useTripStore';
import ImportantNotesField from './ImportantNotesField';
import Linkified from './Linkified';

export default function TimelineImportantNotes({ item }: { item: ItineraryItem }) {
  const updateItem = useTripStore(state => state.updateItem);
  const trigger = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const note = item.importantNotes?.trim();

  function close() {
    setDraft(null);
    setError(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  async function save() {
    if (draft === null || saving) return;
    const importantNotes = draft.trim() || undefined;
    if (importantNotes === note) return close();
    setSaving(true);
    setError(false);
    const saved = await updateItem(item.id, { importantNotes });
    setSaving(false);
    if (saved) close();
    else setError(true);
  }

  if (draft !== null) return (
    <form className="travel-card__note-editor" onClick={event => event.stopPropagation()}
      onSubmit={event => { event.preventDefault(); save(); }}
      onKeyDown={event => {
        if (saving || event.nativeEvent.isComposing) return;
        if (event.key === 'Escape') close();
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          save();
        }
      }}>
      <ImportantNotesField inline disabled={saving} value={draft} onChange={setDraft} />
      {error && <p className="field-error" role="alert">Couldn’t save your note. Try again.</p>}
      <div className="travel-card__note-actions">
        <button type="button" className="btn btn--sm btn--ghost" disabled={saving} onClick={close}>Cancel</button>
        <button type="submit" className={`btn btn--sm ${draft.trim() ? 'btn--primary' : 'btn--danger'}`}
          disabled={saving || (!note && !draft.trim())}>
          {saving ? 'Saving…' : note && !draft.trim() ? 'Remove note' : 'Save note'}
        </button>
      </div>
    </form>
  );

  const edit = (event: React.MouseEvent) => {
    event.stopPropagation();
    setDraft(note || '');
  };
  if (!note) return (
    <button type="button" ref={trigger} className="travel-card__add-note" onClick={edit}
      aria-label={`Add important note for ${item.title}`}>
      <Pin size={14} aria-hidden="true" />Add important note
    </button>
  );
  return (
    <div className="travel-card__important" role="note" aria-label="Important notes" onClick={event => event.stopPropagation()}>
      <Pin size={16} aria-hidden="true" />
      <p><Linkified text={note} /></p>
      <button type="button" ref={trigger} className="icon-btn" onClick={edit}
        title="Edit important note" aria-label={`Edit important note for ${item.title}`}>
        <Pencil size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
