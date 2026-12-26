import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, List, Pin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTripStore } from '../store/useTripStore';
import { buildCalendar, calendarTitle, MIN_BLOCK_MINUTES, type CalendarBlock } from '../core/calendar';
import { formatTimelineDayLabel, groupTimeline, timelineEntryId, type TimelineEntry } from '../core/timelineDetails';
import { itemColors, itemIcons } from './itineraryIcons';
import '../calendar.css';

const clock = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
const formatTime = (minute: number) => clock.format(new Date(minute * 60_000));
const compactTime = (text: string) => text.replace(/:00(?=\s*[AP]M)/gi, '');
const hourHeight = 66;

function EventButton({ entry, block, onOpen }: {
  entry: TimelineEntry;
  block?: CalendarBlock;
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
  return (
    <button type="button" className={`cal-event${block ? ' cal-event--timed' : ''}${short ? ' cal-event--short' : ''}`}
      title={label} aria-label={label} style={style} onClick={onOpen}>
      <span className="cal-event__title">
        {entry.importantNotes ? <Pin aria-hidden="true" size={13} /> : <Icon aria-hidden="true" size={13} />}
        <span>{title}</span>
      </span>
      {range && <span className="cal-event__time">{compactTime(range)}</span>}
      {block && entry.importantNotes && <span className="cal-event__note">{entry.importantNotes}</span>}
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
  const scroller = useRef<HTMLDivElement>(null);
  const selectedHeader = useRef<HTMLButtonElement>(null);
  const selected = Math.max(0, days.findIndex(day => day.dateKey === activeDayKey));
  const first = Math.floor(selected / span) * span;
  const visible = days.slice(first, first + span);
  const hidden = items.filter(item => !activeFilters.includes(item.type)).length;
  const events = visible.flatMap(day => day.timed);
  const hasFlexible = visible.some(day => day.flexible.length || dayDescriptions[day.dateKey]);
  const starts = events.filter(event => !event.fromPrevious);
  const firstMinute = starts.length ? Math.min(...starts.map(event => event.start)) : 0;
  const startHour = Math.max(0, Math.floor(firstMinute / 60) - 1);
  const firstDate = visible[0]?.dateKey;
  const selectedDate = days[selected]?.dateKey;

  useEffect(() => {
    if (selectedDate && activeDayKey !== selectedDate) setActiveDayKey(selectedDate);
  }, [activeDayKey, selectedDate, setActiveDayKey]);

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = startHour * hourHeight;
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
    setEditingItem(items.find(item => item.id === entry.id) ?? entry);
  }

  return (
    <main className="calendar-screen">
      <header className="cal-toolbar">
        <h1 className="page-title">Calendar</h1>
        <Link className="timeline-find" to="/timeline"><List size={17} />Timeline</Link>
        {!!days.length && <>
          <div className="cal-nav">
            <button type="button" className="icon-btn icon-btn--plain" aria-label="Previous dates" disabled={!first}
              onClick={() => setActiveDayKey(days[first - span].dateKey)}><ChevronLeft size={18} /></button>
            <label className="cal-jump">
              {days[selected].label}<ChevronDown size={14} />
              <select aria-label="Jump to date" value={selectedDate} onChange={event => setActiveDayKey(event.target.value)}>
                {days.map(day => <option key={day.dateKey} value={day.dateKey}>{day.label}</option>)}
              </select>
            </label>
            <button type="button" className="icon-btn icon-btn--plain" aria-label="Next dates" disabled={first + span >= days.length}
              onClick={() => setActiveDayKey(days[first + span].dateKey)}><ChevronRight size={18} /></button>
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
        <div className="cal-scroll" ref={scroller} role="region" aria-label="Trip schedule" tabIndex={0}>
          <div className="cal-grid" style={{ '--days': visible.length, '--hour': `${hourHeight}px` } as CSSProperties}>
            <div className="cal-row cal-head">
              <div className="cal-gutter">Time</div>
              {visible.map(day => (
                <button key={day.dateKey} type="button" className="cal-date" aria-label={day.label}
                  ref={day.dateKey === selectedDate ? selectedHeader : undefined}
                  aria-current={day.dateKey === selectedDate ? 'date' : undefined} onClick={() => setActiveDayKey(day.dateKey)}>
                  {formatTimelineDayLabel(day.dateKey, true)}
                </button>
              ))}
            </div>
            {hasFlexible && <div className="cal-row cal-flexible">
              <div className="cal-gutter">Any time</div>
              {visible.map(day => <div className="cal-plans" key={day.dateKey}>
                {dayDescriptions[day.dateKey] && <p>{dayDescriptions[day.dateKey]}</p>}
                {day.flexible.map(entry => <EventButton key={timelineEntryId(entry)} entry={entry}
                  onOpen={() => openEvent(entry, day.dateKey)} />)}
              </div>)}
            </div>}
            {events.length > 0 && <div className="cal-row cal-hours">
              <div className="cal-gutter">
                {Array.from({ length: 24 }, (_, hour) => <span key={hour}>{compactTime(formatTime(hour * 60))}</span>)}
              </div>
              {visible.map(day => (
                <section aria-label={day.label} key={day.dateKey} className={`cal-day${day.dateKey === selectedDate ? ' cal-day--selected' : ''}`}>
                  {day.timed.map(block => <EventButton key={timelineEntryId(block.entry)} entry={block.entry} block={block}
                    onOpen={() => openEvent(block.entry, day.dateKey)} />)}
                </section>
              ))}
            </div>}
          </div>
          {!events.length && !hasFlexible && !hidden && <div className="empty-state">
            <h2 className="empty-state__title">No plans yet</h2>
            <button className="btn btn--tonal" onClick={() => openAddMenu()}>Add to timeline</button>
          </div>}
        </div>
        {events.some(block => block.estimated) && <p className="cal-key">Items without an end time are shown as 2½ hours (est.).</p>}
      </>}
    </main>
  );
}
