import { useId } from 'react';

interface Props {
  value: string;
  onChange: (value: string) => void;
  inline?: boolean;
  disabled?: boolean;
}

export default function ImportantNotesField({ value, onChange, inline, disabled }: Props) {
  const id = useId();
  return (
    <div className="edit-field-group">
      <label className="edit-field-label" htmlFor={id}>Important notes</label>
      <textarea
        id={id}
        className="edit-field-input"
        rows={2}
        autoFocus={inline}
        disabled={disabled}
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder="Free, but needs to be booked!"
        aria-describedby={inline ? undefined : `${id}-hint`}
      />
      {!inline && <span className="field-hint" id={`${id}-hint`}>Always visible on the timeline, even when collapsed.</span>}
    </div>
  );
}
