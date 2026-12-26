import { useState } from 'react';
import { X } from 'lucide-react';
import ImportantNotesField from '../ImportantNotesField';

interface AddNoteModalProps {
  activeDayKey: string;
  onClose: () => void;
  onAdd: (dayKey: string, title: string, content: string, importantNotes?: string) => void;
}

export default function AddNoteModal({ activeDayKey, onClose, onAdd }: AddNoteModalProps) {
  const [date, setDate] = useState(activeDayKey);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [importantNotes, setImportantNotes] = useState('');
  const canSave = !!date && !!(title.trim() || content.trim() || importantNotes.trim());

  const handleSave = () => {
    if (!canSave) return;
    onAdd(date, title, content, importantNotes.trim() || undefined);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={e => e.stopPropagation()} style={{ maxHeight: '80vh' }}>
        <div className="modal-pull-indicator" />

        {/* Header */}
        <div className="modal-header">
          <h2 className="modal-title">New note</h2>
          <button onClick={onClose} className="icon-btn icon-btn--round" aria-label="Close"><X size={18} /></button>
        </div>

        {/* Form */}
        <div className="modal-form">
          <label className="edit-field-group">
            <span className="edit-field-label">Date</span>
            <input className="edit-field-input" type="date" value={date} onInput={e => setDate(e.currentTarget.value)} />
          </label>
          <div className="edit-field-group">
            <label className="edit-field-label">Title (optional)</label>
            <input
              className="edit-field-input"
              type="text"
              placeholder="e.g. Packing reminder"
              value={title}
              onChange={e => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="edit-field-group">
            <label className="edit-field-label">Note</label>
            <textarea
              className="edit-field-input"
              placeholder="Write anything…"
              value={content}
              onChange={e => setContent(e.target.value)}
              rows={4}
            />
          </div>
          <ImportantNotesField value={importantNotes} onChange={setImportantNotes} />
        </div>

        {/* Save */}
        <div className="modal-footer modal-footer--safe">
          <button
            onClick={handleSave}
            disabled={!canSave}
            className="btn btn--primary btn--lg"
          >
            Add Note
          </button>
        </div>
      </div>
    </div>
  );
}
