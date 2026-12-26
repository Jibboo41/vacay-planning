import { useId } from 'react';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export default function ImportantNotesField({ value, onChange }: Props) {
  const id = useId();
  return (
    <div className="edit-field-group">
      <label className="edit-field-label" htmlFor={id}>Important notes</label>
      <textarea
        id={id}
        className="edit-field-input"
        rows={2}
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder="Free, but needs to be booked!"
        aria-describedby={`${id}-hint`}
      />
      <span className="field-hint" id={`${id}-hint`}>Always visible on the timeline, even when collapsed.</span>
    </div>
  );
}
