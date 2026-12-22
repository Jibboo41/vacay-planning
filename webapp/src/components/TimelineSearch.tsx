import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { searchTimeline, type DayGroup } from '../core/timelineDetails';

interface Props {
  groups: DayGroup[];
  descriptions: Record<string, string>;
  onSelect: (date: string, entryId?: string) => void;
}

export default function TimelineSearch({ groups, descriptions, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest('input, textarea, select'))) return;
      if (document.querySelector('[aria-modal="true"], .modal-backdrop')) return;
      event.preventDefault();
      setOpen(true);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const close = () => { setOpen(false); setQuery(''); };
  const cancel = () => {
    close();
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) close();
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  if (!open) return (
    <button className="timeline-find" ref={trigger} type="button" aria-label="Search timeline" aria-keyshortcuts="/" title="Search timeline (/)" onClick={() => setOpen(true)}>
      <Search size={17} /><span>Search</span><kbd>/</kbd>
    </button>
  );

  const results = searchTimeline(groups, descriptions, query);
  const select = (result: typeof results[number]) => {
    close();
    onSelect(result.dateKey, result.entryId);
  };

  return (
    <div className="timeline-search" ref={root} role="search"
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close(); }}
      onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); cancel(); }
      }}>
      <Search size={17} />
      <input autoFocus aria-label="Search timeline" placeholder="Search places, plans or confirmations" value={query}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && results.length && !event.nativeEvent.isComposing) select(results[0]);
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            root.current?.querySelector<HTMLButtonElement>('.timeline-results button')?.focus();
          }
        }} />
      <button type="button" aria-label="Close search" onClick={cancel}><X size={18} /></button>
      {query.trim() && <div className="timeline-results">
        <p role="status">{results.length ? `${results.length} result${results.length === 1 ? '' : 's'}` : 'No matching plans. Try a place or booking number.'}</p>
        {results.map(result => (
          <button key={result.entryId ?? `plan-${result.dateKey}`} type="button" onClick={() => select(result)}
            onKeyDown={event => {
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
              event.preventDefault();
              const next = event.key === 'ArrowUp' ? event.currentTarget.previousElementSibling : event.currentTarget.nextElementSibling;
              if (next instanceof HTMLButtonElement) next.focus();
              else if (event.key === 'ArrowUp') root.current?.querySelector('input')?.focus();
            }}>
            <span>{result.title}</span>
            <small>{result.label}</small>
          </button>
        ))}
      </div>}
    </div>
  );
}
