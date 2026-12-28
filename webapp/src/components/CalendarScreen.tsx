import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, GripVertical, List, Pin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTripStore } from '../store/useTripStore';
import {
  adjacentDate, buildCalendar, calendarSelection, calendarTitle, MIN_BLOCK_MINUTES, selectionBlock,
  slotMinute, SNAP_MINUTES, splitStay, type CalendarBlock, type CalendarDates,
} from '../core/calendar';
import { formatTimelineDayLabel, groupTimeline, isDayKey, timelineEntryId, type TimelineEntry } from '../core/timelineDetails';
import { itemColors, itemIcons } from './itineraryIcons';
import CalendarPreview, { CalendarSchedule } from './CalendarPreview';
import ManualItemModal from './modals/ManualItemModal';
import { gridMinute, useCalendarDrag } from './useCalendarDrag';
import '../calendar.css';

const clock = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
const formatTime = (minute: number) => clock.format(new Date(minute * 60_000));
const compactTime = (text: string) => text.replace(/:00(?=\s*[AP]M)/gi, '');
const hourHeight = 66;
type CalendarControls = ReturnType<typeof useCalendarDrag>;

function SelectionLabel({ dates: { startDate, endDate } }: { dates: CalendarDates }) {
  const day = startDate.slice(0, 10);
  const endDay = endDate?.slice(0, 10);
  return <>
    {formatTimelineDayLabel(day, true)} · {clock.format(new Date(startDate + 'Z'))}
    {endDate && endDay && <> – {endDay !== day && `${formatTimelineDayLabel(endDay, true)} · `}{clock.format(new Date(endDate + 'Z'))}</>}
  </>;
}

function TimeSlots({ day, controls, onSelect }: {
  day: string;
  controls: CalendarControls;
  onSelect: (dates: CalendarDates) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const hint = useRef<HTMLSpanElement>(null);
  const block = controls.selection && selectionBlock(controls.selection, day);
  function visibleMinute(button: HTMLButtonElement) {
    const view = button.closest('.cal-scroll')!.getBoundingClientRect();
    return slotMinute(gridMinute(button.getBoundingClientRect(), view.top + view.height / 2));
  }
  useLayoutEffect(() => {
    if (hint.current?.parentElement?.matches(':focus-visible')) hint.current.scrollIntoView({ block: 'nearest' });
  }, [hover]);
  return <>
    <button type="button" className="cal-slots" aria-haspopup="dialog"
      aria-label={`Add item on ${formatTimelineDayLabel(day)}${hover === null ? '' : ' at ' + formatTime(hover)}`}
      aria-keyshortcuts="ArrowUp ArrowDown"
      onPointerDown={event => {
        setHover(null);
        controls.startDrag(event, day);
      }}
      onPointerMove={event => {
        if (event.buttons || event.pointerType === 'touch') return;
        const minute = gridMinute(event.currentTarget.getBoundingClientRect(), event.clientY);
        setHover(slotMinute(minute));
      }}
      onPointerLeave={event => { if (!event.currentTarget.matches(':focus-visible')) setHover(null); }}
      onFocus={event => {
        if (event.currentTarget.matches(':focus-visible')) setHover(visibleMinute(event.currentTarget));
      }}
      onBlur={() => setHover(null)}
      onKeyDown={event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const minute = hover ?? visibleMinute(event.currentTarget);
        setHover(slotMinute(minute + (event.key === 'ArrowUp' ? -SNAP_MINUTES : SNAP_MINUTES)));
      }}
      onClick={event => {
        // Only keyboard activation needs a click handler. Pointer releases finish the drag session.
        if (event.detail === 0) onSelect(calendarSelection({ day, minute: hover ?? visibleMinute(event.currentTarget) }));
      }}>
      {hover !== null && <span ref={hint} className="cal-slot-hint" aria-hidden="true" style={{ top: hover * hourHeight / 60 }}>
        + {formatTime(hover)}
      </span>}
    </button>
    {block && <div className="cal-drop cal-selection" aria-hidden="true"
      style={{ top: block.start * hourHeight / 60, height: (block.end - block.start) * hourHeight / 60 }}>
      {formatTime(block.start)}{controls.selection?.endDate && ` – ${formatTime(block.end)}`}
    </div>}
  </>;
}

function EventButton({ entry, block, date, controls, onOpen }: {
  entry: TimelineEntry;
  block?: CalendarBlock;
  date: string;
  controls: CalendarControls;
  onOpen: () => void;
}) {
  const title = calendarTitle(entry);
  const type = entry.hikeDetails ? 'hiking' : entry.type;
  const Icon = itemIcons[type] ?? itemIcons.unknown;
  const style: CSSProperties & { '--item-color': string } = { '--item-color': itemColors[type] ?? itemColors.unknown };
  let range = '';
  if (block) {
    const { start, end, estimated, column, columns, fromPrevious, toNext } = block;
    style.top = start * hourHeight / 60;
    style.height = Math.max(end - start, MIN_BLOCK_MINUTES) * hourHeight / 60 - 2;
    style.left = `calc(${100 * column / columns}% + 2px)`;
    style.width = `calc(${100 / columns}% - 4px)`;
    range = fromPrevious ? (toNext ? 'Continues all day' : `Until ${formatTime(end)}`) : formatTime(start);
    if (!fromPrevious && end !== start) range += toNext ? ' →' : ` – ${formatTime(end)}`;
    if (estimated) range += ' est.';
  }
  const label = [title, range, entry.importantNotes].filter(Boolean).join(' · ');
  const short = block && block.end - block.start < 55;
  const resizable = block && !splitStay(entry);
  const moving = controls.drag && timelineEntryId(controls.drag.entry) === timelineEntryId(entry);
  return (
    <button type="button" className={`cal-event${block ? ' cal-event--timed' : ''}${short ? ' cal-event--short' : ''}`}
      title={label} aria-label={label} aria-haspopup="dialog" style={style} data-moving={moving || undefined}
      onPointerDown={event => controls.startDrag(event, date, entry, !!block)}
      onClick={event => {
        if (!event.detail || !controls.suppressClick.current) onOpen();
      }}>
      {resizable && !block.fromPrevious && <span className="cal-edge" data-edge="start" title="Drag to change start time" />}
      <span className="cal-event__title">
        {entry.importantNotes ? <Pin aria-hidden="true" size={13} /> : <Icon aria-hidden="true" size={13} />}
        <span>{title}</span>
      </span>
      {range && <span className="cal-event__time">{compactTime(range)}</span>}
      {block && entry.importantNotes && <span className="cal-event__note">{entry.importantNotes}</span>}
      <span className="cal-move" title="Drag to move"><GripVertical size={16} /></span>
      {resizable && !block.toNext && <span className="cal-edge" data-edge="end" title="Drag to change end time" />}
    </button>
  );
}

function defaultSpan() {
  return window.innerWidth < 650 ? 1 : window.innerWidth < 1100 ? 3 : 7;
}

export default function CalendarScreen() {
  const { items, activeFilters, dayDescriptions, activeDayKey, setActiveDayKey, setEditingItem, openAddMenu, showAllFilters } = useTripStore();
  const days = useMemo(() => buildCalendar(groupTimeline(items, dayDescriptions, activeFilters)),
    [items, dayDescriptions, activeFilters]);
  const [span, setSpan] = useState(defaultSpan);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = items.find(item => item.id === previewId);
  const [draft, setDraft] = useState<CalendarDates | null>(null);
  function selectTime(dates: CalendarDates) {
    setActiveDayKey(dates.startDate.slice(0, 10));
    setDraft(dates);
  }
  const controls = useCalendarDrag(selectTime);
  const { drag, selection, message } = controls;
  const original = drag && items.find(item => item.id === drag.entry.id);
  const proposed = original && drag?.dates && { ...original, ...drag.dates };
  const proposedDays = proposed ? buildCalendar(groupTimeline([proposed], {}, [proposed.type])) : [];
  const showDrop = (entry: TimelineEntry) => !splitStay(entry) || entry._isCheckout === drag?.entry._isCheckout;
  const scroller = useRef<HTMLDivElement>(null);
  const selectedHeader = useRef<HTMLButtonElement>(null);
  const lastPage = useRef('');
  const selected = Math.max(0, days.findIndex(day => day.dateKey === activeDayKey));
  const first = Math.floor(selected / span) * span;
  const visible = days.slice(first, first + span);
  const hidden = items.filter(item => !activeFilters.includes(item.type)).length;
  const events = visible.flatMap(day => day.timed);
  const hasFlexible = visible.some(day => day.flexible.length || dayDescriptions[day.dateKey]);
  const starts = events.filter(event => !event.fromPrevious);
  const firstMinute = starts.length ? Math.min(...starts.map(event => event.start)) : 0;
  const startHour = starts.length ? Math.max(0, Math.floor(firstMinute / 60) - 1) : events.length ? 0 : 8;
  const firstDate = visible[0]?.dateKey;
  const selectedDate = days[selected]?.dateKey;
  const moving = drag?.action === 'move';
  const previous = days[first - 1]?.dateKey ?? (moving && visible.length ? adjacentDate(firstDate, -1) : undefined);
  const next = days[first + span]?.dateKey ?? (moving && visible.length ? adjacentDate(visible[visible.length - 1].dateKey, 1) : undefined);

  useEffect(() => {
    if (selectedDate && activeDayKey !== selectedDate) setActiveDayKey(selectedDate);
  }, [activeDayKey, selectedDate, setActiveDayKey]);

  useLayoutEffect(() => {
    // A drop can change the earliest event. Keep the hours under the pointer.
    const page = `${firstDate}-${span}`;
    if (scroller.current && page !== lastPage.current) scroller.current.scrollTop = startHour * hourHeight;
    lastPage.current = page;
  }, [firstDate, span, startHour]);

  useLayoutEffect(() => {
    const el = scroller.current;
    const header = selectedHeader.current;
    if (!el || !header) return;
    const gutter = el.querySelector('.cal-gutter')?.clientWidth ?? 0;
    const left = header.offsetLeft - gutter;
    const right = header.offsetLeft + header.offsetWidth - el.clientWidth;
    el.scrollLeft = Math.max(right, Math.min(left, el.scrollLeft));
  }, [selectedDate, span, firstDate]);

  function openEvent(entry: TimelineEntry, date: string) {
    setActiveDayKey(date);
    setPreviewId(entry.id);
  }

  return (
    <main className="calendar-screen">
      <header className="cal-toolbar">
        <h1 className="page-title">Calendar</h1>
        <Link className="timeline-find" to="/timeline"><List size={17} />Timeline</Link>
        {!!days.length && <>
          <div className="cal-nav" data-moving={moving || undefined}>
            <button type="button" className="icon-btn icon-btn--plain" aria-label="Previous dates" disabled={!previous}
              data-adjacent-day={previous} data-target={!!previous && drag?.day === previous || undefined}
              onClick={() => first && setActiveDayKey(days[first - span].dateKey)}><ChevronLeft size={18} /></button>
            <label className="cal-jump">
              {days[selected].label}<ChevronDown size={14} />
              <select aria-label="Jump to date" value={selectedDate} onChange={event => setActiveDayKey(event.target.value)}>
                {days.map(day => <option key={day.dateKey} value={day.dateKey}>{day.label}</option>)}
              </select>
            </label>
            <button type="button" className="icon-btn icon-btn--plain" aria-label="Next dates" disabled={!next}
              data-adjacent-day={next} data-target={!!next && drag?.day === next || undefined}
              onClick={() => next && setActiveDayKey(next)}><ChevronRight size={18} /></button>
          </div>
          <div className="segmented cal-span" role="group" aria-label="Days shown">
            {[1, 3, 7].map(count => <button type="button" className="segmented__item segmented__item--sm"
              key={count} aria-pressed={span === count} onClick={() => setSpan(count)}>
              {count === 1 ? 'Day' : count === 3 ? '3 days' : 'Week'}
            </button>)}
          </div>
        </>}
      </header>
      {hidden > 0 && <div className="timeline-filter-notice">
        {hidden} {hidden === 1 ? 'item hidden' : 'items hidden'} by filters
        <button className="btn btn--ghost btn--sm" onClick={showAllFilters}>Show all</button>
      </div>}
      {!days.length ? <div className="empty-state">
        <CalendarPlus size={30} />
        <h2 className="empty-state__title">Start your itinerary</h2>
        <button className="btn btn--primary" onClick={() => openAddMenu()}>Add to timeline</button>
      </div> : <>
        <div className="cal-scroll" ref={scroller} role="region" aria-label="Trip schedule" tabIndex={0} data-drag={selection ? 'select' : drag?.action}>
          <div className="cal-grid" style={{ '--days': visible.length, '--hour': `${hourHeight}px` } as CSSProperties}>
            <div className="cal-row cal-head">
              <div className="cal-gutter">Time</div>
              {visible.map(day => (
                <button key={day.dateKey} type="button" className="cal-date" aria-label={day.label} data-date={day.dateKey}
                  ref={day.dateKey === selectedDate ? selectedHeader : undefined}
                  aria-current={day.dateKey === (drag?.day || selectedDate) ? 'date' : undefined} onClick={() => setActiveDayKey(day.dateKey)}>
                  {formatTimelineDayLabel(day.dateKey, true)}
                </button>
              ))}
            </div>
            {hasFlexible && <div className="cal-row cal-flexible">
              <div className="cal-gutter">Any time</div>
              {visible.map(day => <div className="cal-plans" key={day.dateKey}>
                {dayDescriptions[day.dateKey] && <p>{dayDescriptions[day.dateKey]}</p>}
                {day.flexible.map(entry => <EventButton key={timelineEntryId(entry)} entry={entry} date={day.dateKey} controls={controls}
                  onOpen={() => openEvent(entry, day.dateKey)} />)}
                {proposedDays.find(d => d.dateKey === day.dateKey)?.flexible.some(showDrop) &&
                  <div className="cal-drop cal-drop--flexible" aria-hidden="true">{drag?.entry.title}</div>}
              </div>)}
            </div>}
            <div className="cal-row cal-hours">
              <div className="cal-gutter">
                {Array.from({ length: 24 }, (_, hour) => <span key={hour}>{compactTime(formatTime(hour * 60))}</span>)}
              </div>
              {visible.map(day => (
                <section aria-label={day.label} key={day.dateKey} className={`cal-day${day.dateKey === selectedDate ? ' cal-day--selected' : ''}`}>
                  {isDayKey(day.dateKey) && <TimeSlots day={day.dateKey} controls={controls} onSelect={selectTime} />}
                  {day.timed.map(block => <EventButton key={timelineEntryId(block.entry)} entry={block.entry} block={block} date={day.dateKey} controls={controls}
                    onOpen={() => openEvent(block.entry, day.dateKey)} />)}
                  {proposedDays.find(d => d.dateKey === day.dateKey)?.timed.map(block =>
                    showDrop(block.entry) && <div key={timelineEntryId(block.entry)}
                      className="cal-drop" aria-hidden="true" style={{
                        top: block.start * hourHeight / 60,
                        height: Math.max(block.end - block.start, MIN_BLOCK_MINUTES) * hourHeight / 60 - 2,
                      }}>{calendarTitle(block.entry)}</div>)}
                </section>
              ))}
            </div>
          </div>
        </div>
        <p className="cal-key">
          <span className="cal-key__mouse">Click an empty slot to add an item or drag to select a range.</span>
          <span className="cal-key__touch">Tap an empty slot to add an item or hold and drag to select a range.</span>
          {events.some(block => block.estimated) && <span>Est. = 2½ hours without an end time.</span>}
        </p>
      </>}
      {(drag || selection || message) && <div className="cal-feedback" role="status">
        {selection ? <SelectionLabel dates={selection} /> : drag?.error || (proposed && <CalendarSchedule item={proposed} compact />) || message}
      </div>}
      {draft && <ManualItemModal {...draft} onClose={() => setDraft(null)} />}
      {preview && <CalendarPreview item={preview} onClose={() => setPreviewId(null)} onEdit={() => {
        setPreviewId(null);
        setEditingItem(preview);
      }} />}
    </main>
  );
}
