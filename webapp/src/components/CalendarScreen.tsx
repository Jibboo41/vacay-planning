import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, GripVertical, List, Pin, Plus, Undo2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTripStore } from '../store/useTripStore';
import { bookingDateLabel } from '../core/activityBooking';
import {
  adjacentDate, buildCalendar, calendarSelection, calendarTitle, MIN_BLOCK_MINUTES, selectionBlock,
  slotMinute, SNAP_MINUTES, splitStay, type CalendarBlock, type CalendarDates,
} from '../core/calendar';
import { formatTimelineDayLabel, groupTimeline, isDayKey, timelineEntryId, type TimelineEntry } from '../core/timelineDetails';
import { itemColors, itemIcons } from './itineraryIcons';
import CalendarPreview, { CalendarSchedule } from './CalendarPreview';
import CalendarTooltip from './CalendarTooltip';
import { DayDescriptionEditor } from './DayDescription';
import ManualItemModal from './modals/ManualItemModal';
import { gridMinute, useCalendarDrag } from './useCalendarDrag';
import { useCalendarViewport } from './useCalendarViewport';
import '../calendar.css';

const clock = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
const formatTime = (minute: number) => clock.format(new Date(minute * 60_000));
const compactTime = (text: string) => text.replace(/:00(?=\s*[AP]M)/gi, '');
const hourHeight = 66;
const mobileViews = [[1, 'Day'], [2, '2 days']] as const;
const desktopViews = [[1, 'Day'], [3, '3 days'], [7, 'Week']] as const;
type CalendarControls = ReturnType<typeof useCalendarDrag>;

function CalendarUndo({ controls, hidden }: { controls: CalendarControls; hidden: boolean }) {
  const { recent, undo, dismissUndo } = controls;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = !hidden && (hovered || focused);
  useEffect(() => {
    if (!recent || paused) return;
    const timer = window.setTimeout(dismissUndo, 8000);
    return () => window.clearTimeout(timer);
  }, [recent, paused, dismissUndo]);

  if (!recent) return null;
  const bookBy = recent.change.after.activityBooking?.bookBy;
  return (
    <div className="cal-feedback cal-undo" hidden={hidden}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      <span role="status" aria-atomic="true" title={recent.title}>
        <span>{recent.action === 'move' ? 'Moved' : 'Resized'} <strong>{recent.title}</strong></span>
        {bookBy && <span>Book by {bookingDateLabel(bookBy)}</span>}
      </span>
      <button type="button" className="cal-undo__action" onClick={undo}><Undo2 size={16} />Undo</button>
      <button type="button" aria-label="Dismiss undo" onClick={dismissUndo}><X size={16} /></button>
    </div>
  );
}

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
  const tipId = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const timer = useRef(0);
  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setAnchor(null);
  }, []);
  function showTooltip(button: HTMLButtonElement, delay: number) {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAnchor(button), delay);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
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
      aria-label={label} aria-haspopup="dialog" aria-describedby={anchor ? tipId : undefined}
      style={style} data-moving={moving || undefined}
      onPointerEnter={event => {
        if (event.pointerType === 'touch' || event.buttons || controls.drag || controls.selection) return;
        showTooltip(event.currentTarget, 300);
      }}
      onPointerLeave={dismiss}
      onFocus={event => {
        // Let the browser finish scrolling the focused event into view first.
        if (event.currentTarget.matches(':focus-visible')) showTooltip(event.currentTarget, 80);
      }}
      onKeyDown={event => { if (event.key === 'Escape') dismiss(); }}
      onBlur={dismiss}
      onPointerDown={event => {
        dismiss();
        controls.startDrag(event, date, entry, !!block);
      }}
      onClick={event => {
        dismiss();
        if (!event.detail || !controls.suppressClick.current) onOpen();
      }}>
      {resizable && !block.fromPrevious && <span className="cal-edge" data-edge="start" />}
      <span className="cal-event__title">
        {entry.importantNotes ? <Pin aria-hidden="true" size={13} /> : <Icon aria-hidden="true" size={13} />}
        <span>{title}</span>
      </span>
      {range && <span className="cal-event__time">{compactTime(range)}</span>}
      {block && entry.importantNotes && <span className="cal-event__note">{entry.importantNotes}</span>}
      <span className="cal-move"><GripVertical size={16} /></span>
      {resizable && !block.toNext && <span className="cal-edge" data-edge="end" />}
      {anchor && <CalendarTooltip id={tipId} anchor={anchor} entry={entry} onDismiss={dismiss} />}
    </button>
  );
}

export default function CalendarScreen() {
  const { currentTripId, items, activeFilters, dayDescriptions, setActiveDayKey, setEditingItem, openAddMenu, showAllFilters } = useTripStore();
  const days = useMemo(() => buildCalendar(groupTimeline(items, dayDescriptions, activeFilters)),
    [items, dayDescriptions, activeFilters]);
  const [previewTarget, setPreviewTarget] = useState<{ id: string; checkout?: boolean } | null>(null);
  const [overviewDay, setOverviewDay] = useState<string | null>(null);
  const preview = items.find(item => item.id === previewTarget?.id);
  const [draft, setDraft] = useState<CalendarDates | null>(null);
  function selectTime(dates: CalendarDates) {
    setActiveDayKey(dates.startDate.slice(0, 10));
    setDraft(dates);
  }
  const controls = useCalendarDrag(selectTime);
  const { drag, selection, message } = controls;
  const { scroller, mobile, span, setSpan, selected, selectedDate, gridDays, first, last, jump, onScroll } =
    useCalendarViewport(days, currentTripId, hourHeight, !!(drag || selection));
  const original = drag && items.find(item => item.id === drag.entry.id);
  const proposed = original && drag?.dates && { ...original, ...drag.dates };
  const proposedDays = proposed ? buildCalendar(groupTimeline([proposed], {}, [proposed.type])) : [];
  const showDrop = (entry: TimelineEntry) => !splitStay(entry) || entry._isCheckout === drag?.entry._isCheckout;
  const hidden = items.filter(item => !activeFilters.includes(item.type)).length;
  const hasFlexible = days.some(day => day.flexible.length);
  const moving = drag?.action === 'move';
  const previous = days[first - 1]?.dateKey ?? (moving && days.length ? adjacentDate(days[0].dateKey, -1) : undefined);
  const next = days[last + 1]?.dateKey ?? (moving && days.length ? adjacentDate(days[days.length - 1].dateKey, 1) : undefined);

  function openEvent(entry: TimelineEntry, date: string) {
    setActiveDayKey(date);
    setPreviewTarget({ id: entry.id, checkout: entry._isCheckout });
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
              onClick={() => jump(Math.max(0, first - (last - first + 1)))}><ChevronLeft size={18} /></button>
            <label className="cal-jump">
              {days[selected].label}<ChevronDown size={14} />
              <select aria-label="Jump to date" value={selectedDate} onChange={event => jump(event.target.selectedIndex)}>
                {days.map(day => <option key={day.dateKey} value={day.dateKey}>{day.label}</option>)}
              </select>
            </label>
            <button type="button" className="icon-btn icon-btn--plain" aria-label="Next dates" disabled={!next}
              data-adjacent-day={next} data-target={!!next && drag?.day === next || undefined}
              onClick={() => jump(last + 1)}><ChevronRight size={18} /></button>
          </div>
          <div className="segmented cal-span" role="group" aria-label="Days shown">
            {(mobile ? mobileViews : desktopViews).map(([count, label]) => <button type="button" className="segmented__item segmented__item--sm"
              key={count} aria-pressed={span === count} onClick={() => setSpan(count)}>
              {label}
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
        <div className="cal-scroll" ref={scroller} onScroll={onScroll} role="region" aria-label="Trip schedule" tabIndex={0}
          data-span={span} data-drag={selection ? 'select' : drag?.action}>
          <div className="cal-grid" style={{ '--days': gridDays.length, '--span': Math.min(gridDays.length, span), '--hour': `${hourHeight}px` } as CSSProperties}>
            <div className="cal-row cal-head">
              <div className="cal-gutter">Time</div>
              {gridDays.map(day => (
                <button key={day.dateKey} type="button" className="cal-date" aria-label={day.label} data-date={day.dateKey}
                  aria-current={day.dateKey === (drag?.day || selectedDate) ? 'date' : undefined} onClick={() => setActiveDayKey(day.dateKey)}>
                  {formatTimelineDayLabel(day.dateKey, true)}
                </button>
              ))}
            </div>
            <div className="cal-flexible" data-single={gridDays.length === 1 || undefined}>
              <div className="cal-row cal-overviews">
                <div className="cal-gutter">Overview</div>
                {days.map(({ dateKey, label }) => {
                  const text = dayDescriptions[dateKey];
                  return <div key={dateKey} data-selected={dateKey === selectedDate || undefined}>
                    {currentTripId && isDayKey(dateKey) && <button type="button" className="cal-overview"
                      aria-label={`${text ? 'Edit' : 'Add'} day overview for ${label}`} aria-haspopup="dialog"
                      onClick={() => { setActiveDayKey(dateKey); setOverviewDay(dateKey); }}>
                      {text ? <span>{text}</span> : <><Plus size={14} />Add overview</>}
                    </button>}
                  </div>;
                })}
              </div>
              {hasFlexible && <div className="cal-row cal-untimed">
                <div className="cal-gutter">Any time</div>
                {days.map(day => <div className="cal-plans" key={day.dateKey} data-selected={day.dateKey === selectedDate || undefined}>
                  {day.flexible.map(entry => <EventButton key={timelineEntryId(entry)} entry={entry} date={day.dateKey} controls={controls}
                    onOpen={() => openEvent(entry, day.dateKey)} />)}
                  {proposedDays.find(d => d.dateKey === day.dateKey)?.flexible.some(showDrop) &&
                    <div className="cal-drop cal-drop--flexible" aria-hidden="true">{drag?.entry.title}</div>}
                </div>)}
              </div>}
            </div>
            <div className="cal-row cal-hours">
              <div className="cal-gutter">
                {Array.from({ length: 24 }, (_, hour) => <span key={hour}>{compactTime(formatTime(hour * 60))}</span>)}
              </div>
              {gridDays.map(day => (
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
        {days.some(day => day.timed.some(block => block.estimated)) &&
          <p className="cal-key">Est. = 2½ hours without an end time.</p>}
      </>}
      {(drag || selection || message) && <div className="cal-feedback" role="status">
        {selection ? <SelectionLabel dates={selection} /> : drag?.error || (proposed && <CalendarSchedule item={proposed} compact />) || message}
      </div>}
      {controls.recent && <CalendarUndo controls={controls} hidden={!!(drag || selection || message || draft || preview || overviewDay)} />}
      {overviewDay && currentTripId && <DayDescriptionEditor calendar tripId={currentTripId} dateKey={overviewDay}
        label={formatTimelineDayLabel(overviewDay)} description={dayDescriptions[overviewDay] || ''}
        onClose={() => setOverviewDay(null)} />}
      {draft && <ManualItemModal {...draft} onClose={() => setDraft(null)} />}
      {preview && <CalendarPreview item={preview} checkout={previewTarget?.checkout} onClose={() => setPreviewTarget(null)} onEdit={() => {
        setPreviewTarget(null);
        setEditingItem(preview);
      }} />}
    </main>
  );
}
