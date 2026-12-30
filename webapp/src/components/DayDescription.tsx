import { useEffect, useId, useRef, useState } from 'react';
import { Pencil, Plus, Loader } from 'lucide-react';
import { useTripStore } from '../store/useTripStore';
import { MAX_DAY_DESCRIPTION_LENGTH } from '../core/timelineDetails';

interface Props { tripId: string; dateKey: string; label: string; description: string; }

interface EditorProps extends Props {
  calendar?: boolean;
  onClose: (status?: string) => void;
}

export function DayDescriptionEditor({ tripId, dateKey, label, description, calendar, onClose }: EditorProps) {
  const saveDayDescription = useTripStore(state => state.saveDayDescription);
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(description);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    return () => el.close();
  }, []);

  const form = (
    <form onSubmit={async event => {
      event.preventDefault();
      if (saving) return;
      setSaving(true);
      setError('');
      try {
        await saveDayDescription(tripId, dateKey, draft);
        onClose(draft.trim() ? 'Day description saved.' : 'Day description removed.');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.');
        setSaving(false);
      }
    }}>
      <label className="edit-field-label" htmlFor={id}>{calendar ? label : `The plan for ${label}`}</label>
      <textarea id={id} className="edit-field-input" autoFocus value={draft} maxLength={MAX_DAY_DESCRIPTION_LENGTH}
        rows={calendar ? 5 : 3} disabled={saving} onChange={event => setDraft(event.target.value)}
        placeholder="Arrive in Paris and explore the neighborhood…" onKeyDown={event => {
          if (event.key === 'Escape' && !calendar && !saving) onClose();
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }} />
      <div className="day-description__actions">
        <span className="field-hint">{draft.length}/{MAX_DAY_DESCRIPTION_LENGTH}</span>
        <button type="button" disabled={saving} onClick={() => onClose()}>Cancel</button>
        <button type="submit" className="btn-glass-blue" disabled={saving}>
          {saving && <Loader size={14} className="spinning" />}
          {saving ? 'Saving…' : !calendar ? 'Save description' : description && !draft.trim() ? 'Remove overview' : 'Save overview'}
        </button>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );

  if (!calendar) return form;
  return (
    <dialog ref={dialog} className="cal-preview cal-overview-editor" aria-labelledby="cal-overview-title"
      onCancel={event => { if (saving) event.preventDefault(); else onClose(); }}>
      <div className="day-description">
        <h2 id="cal-overview-title">Day overview</h2>
        {form}
      </div>
    </dialog>
  );
}

export default function DayDescription(props: Props) {
  const { label, description } = props;
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState('');
  const startEditing = () => setEditing(true);

  return (
    <div className={`day-description${editing ? ' day-description--filled' : ''}`}>
      {editing ? (
        <DayDescriptionEditor {...props} onClose={message => {
          setEditing(false);
          if (message) setStatus(message);
        }} />
      ) : description ? (
        <div className="day-description__summary">
          <p>{description}</p>
          <button type="button" title="Edit day plan" onClick={startEditing} aria-label={`Edit description for ${label}`}><Pencil size={14} /></button>
        </div>
      ) : (
        <button type="button" className="day-description__add" aria-label={`Add a description for ${label}`} onClick={startEditing}><Plus size={14} />Add day plan</button>
      )}
      <span className="sr-only" role="status">{status}</span>
    </div>
  );
}
