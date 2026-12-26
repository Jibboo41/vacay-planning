import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Map, RefreshCw, CalendarPlus, CalendarDays, ArrowUp, ArrowDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTripStore } from '../store/useTripStore';
import TimelineItem from './TimelineItem';
import TimelineSearch from './TimelineSearch';
import DayDescription from './DayDescription';
import { formatTimelineDayLabel, groupTimeline, timelineDayKey as getDayKey, hasCoordinates, timelineEntryId, type DayGroup, type TimelineEntry } from '../core/timelineDetails';
import type { ItineraryItem } from '../core/models';

function scrollBehavior() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
}

// ─── Draggable Card Wrapper ───────────────────────────────────────────────────

interface DraggableCardProps {
  item: TimelineEntry;
  expanded: boolean;
  onToggle: () => void;
  isDragging: boolean;
  isDropTarget: boolean;
  onPress: () => void;
  // HTML5 drag (desktop)
  onDragStart: (id: string) => void;
  onDragEnter: (id: string) => void;
  onDragEnd: () => void;
  onDrop: (overId: string) => void;
  // iOS touch
  onGripTouchStart: (id: string) => void;
  groupPosition?: 'start' | 'middle' | 'end' | 'single';
}

function DraggableCard({
  item, isDragging, isDropTarget, onPress,
  onDragStart, onDragEnter, onDragEnd, onDrop,
  onGripTouchStart, expanded, onToggle, groupPosition
}: DraggableCardProps) {
  const dragId = timelineEntryId(item);
  const gripHandler = (e: React.TouchEvent) => {
    e.preventDefault();
    onGripTouchStart(dragId);
  };

  return (
    <div
      data-drag-id={dragId}
      tabIndex={-1}
      draggable={true}
      onMouseDownCapture={event => {
        // Allow selecting text in a note without starting a card drag.
        event.currentTarget.draggable = !(event.target as Element).closest('textarea, [role="note"]');
      }}
      onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(dragId); }}
      onDragEnter={e => { e.preventDefault(); onDragEnter(dragId); }}
      onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); onDrop(dragId); }}
      onDragEnd={onDragEnd}
      style={{
        position: 'relative',
        opacity: isDragging ? 0.35 : 1,
        transition: 'opacity 0.15s ease',
      }}
    >
      {isDropTarget && (
        <div className="drop-line-container">
          <div className="drop-line" />
        </div>
      )}

      <TimelineItem
        item={item}
        onPress={onPress}
        onGripTouchStart={gripHandler}
        isCheckout={item._isCheckout}
        groupPosition={groupPosition}
        isExpanded={expanded}
        onToggle={onToggle}
      />
    </div>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────────────

interface TimelineScreenProps {
  /** Overrides the header title, which otherwise shows the trip name. */
  title?: string;
}

export default function TimelineScreen({ title }: TimelineScreenProps = {}) {
  const { items, dayDescriptions, currentTripId, trips, weather, reorderItems, openAddMenu, setEditingItem, activeDayKey, setActiveDayKey, showAllFilters, activeFilters, isWeatherRefreshing } = useTripStore();
  const currentTrip = trips.find(t => t.id === currentTripId);

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const scrollLock = useRef<number | undefined>(undefined);

  // Shared drag state (used by both HTML5 and touch paths)
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const dayRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const pillBarRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const initialDay = useRef(activeDayKey);
  const touchRef = useRef<{
    draggingId: string | null;
    dropTargetId: string | null;
    ghost: HTMLElement | null;
    onMove: ((e: TouchEvent) => void) | null;
    onEnd: ((event: TouchEvent) => void) | null;
  }>({ draggingId: null, dropTargetId: null, ghost: null, onMove: null, onEnd: null });

  const dayGroups = useMemo(() => groupTimeline(items, dayDescriptions, activeFilters), [items, dayDescriptions, activeFilters]);
  const hiddenCount = items.filter(item => !activeFilters.includes(item.type)).length;

  const getScrollContainer = () => {
    return document.querySelector('.split-left') || window;
  };

  const dayMapUrl = (group: DayGroup) => {
    // 1. Gather all items for this day that have valid lat/lng and are NOT flights.
    const drivingItems = group.items.filter(item => item.type !== 'flight' && item.type !== 'note' && hasCoordinates(item));

    // 2. Identify active stay for Hotel-Origin routing
    const activeStay = items.find(item => {
      if (item.type !== 'hotel' && item.type !== 'rental-car') return false;
      if (!hasCoordinates(item) || !activeFilters.includes(item.type)) return false;
      const startK = getDayKey(item.startDate);
      const endK = item.endDate ? getDayKey(item.endDate) : startK;
      return group.dateKey >= startK && group.dateKey <= endK;
    });

    let stops: ItineraryItem[] = [...drivingItems];
    if (activeStay) {
      const startK = getDayKey(activeStay.startDate);
      const endK = activeStay.endDate ? getDayKey(activeStay.endDate) : startK;
      
      const isCheckinDay = group.dateKey === startK;
      const isCheckoutDay = group.dateKey === endK;

      if (!isCheckinDay && stops[0]?.id !== activeStay.id) {
        stops = [activeStay, ...stops];
      }
      if (!isCheckoutDay && stops[stops.length - 1]?.id !== activeStay.id) {
        stops.push(activeStay);
      }
    }

    // 3. Filter consecutive duplicate coordinates to avoid redundant waypoints
    const uniqueDrivingItems: ItineraryItem[] = [];
    stops.forEach(item => {
      const prev = uniqueDrivingItems[uniqueDrivingItems.length - 1];
      if (!prev) {
        uniqueDrivingItems.push(item);
      } else if (prev.location.latitude !== item.location.latitude || prev.location.longitude !== item.location.longitude) {
        uniqueDrivingItems.push(item);
      }
    });

    if (uniqueDrivingItems.length === 0) return;

    if (uniqueDrivingItems.length === 1) {
      const point = uniqueDrivingItems[0];
      const url = `https://www.google.com/maps/search/?api=1&query=${point.location.latitude},${point.location.longitude}`;
      return url;
    }

    const origin = uniqueDrivingItems[0];
    const destination = uniqueDrivingItems[uniqueDrivingItems.length - 1];
    const waypoints = uniqueDrivingItems.slice(1, -1);

    let url = `https://www.google.com/maps/dir/?api=1&origin=${origin.location.latitude},${origin.location.longitude}&destination=${destination.location.latitude},${destination.location.longitude}`;
    
    if (waypoints.length > 0) {
      const waypointsStr = waypoints.map(wp => `${wp.location.latitude},${wp.location.longitude}`).join('|');
      url += `&waypoints=${waypointsStr}`;
    }

    return url;
  };

  // Measure against the actual sticky header, including the phone's safe area.
  useEffect(() => {
    const container = getScrollContainer();
    // On return from the calendar, keep the selected day in view.
    const initialHeading = dayRefs.current[initialDay.current];
    if (initialHeading && headerRef.current) {
      const top = initialHeading.getBoundingClientRect().top - headerRef.current.getBoundingClientRect().bottom;
      container.scrollBy({ top, behavior: 'instant' });
      scrollLock.current = window.setTimeout(() => { scrollLock.current = undefined; }, 300);
    }
    initialDay.current = '';
    let frame = 0;
    function updateDay() {
      frame = 0;
      if (scrollLock.current || !headerRef.current) return;
      const top = headerRef.current.getBoundingClientRect().bottom + 24;
      let key = dayGroups[0]?.dateKey ?? '';
      for (const group of dayGroups) {
        const heading = dayRefs.current[group.dateKey];
        if (heading && heading.getBoundingClientRect().top > top) break;
        key = group.dateKey;
      }
      if (key !== useTripStore.getState().activeDayKey) setActiveDayKey(key);
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(updateDay); };
    // A save may replace every item. Keep an explicitly selected short final day in view.
    if (!dayGroups.some(group => group.dateKey === useTripStore.getState().activeDayKey)) schedule();
    container.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [dayGroups, setActiveDayKey]);

  useEffect(() => () => window.clearTimeout(scrollLock.current), []);

  useEffect(() => {
    const pill = pillRefs.current[activeDayKey];
    const bar = pillBarRef.current;
    if (!bar || !pill) return;
    const left = pill.offsetLeft - (bar.clientWidth - pill.offsetWidth) / 2;
    bar.scrollTo({ left, behavior: scrollBehavior() });
  }, [activeDayKey]);

  const scrollToDay = (key: string, entryId?: string) => {
    const heading = dayRefs.current[key];
    if (!heading) return;
    if (entryId) setExpanded(prev => new Set(prev).add(entryId));
    setActiveDayKey(key);
    window.clearTimeout(scrollLock.current);
    scrollLock.current = window.setTimeout(() => { scrollLock.current = undefined; }, 800);
    requestAnimationFrame(() => {
      const card = entryId && heading.parentElement?.querySelector<HTMLElement>(`[data-drag-id="${CSS.escape(entryId)}"]`);
      const target = card || heading;
      if (!headerRef.current) return;
      const top = target.getBoundingClientRect().top - headerRef.current.getBoundingClientRect().bottom;
      getScrollContainer().scrollBy({ top: top - (card ? 12 : 0), behavior: scrollBehavior() });
      target.focus({ preventScroll: true });
    });
  };

  // ── HTML5 drag handlers (desktop) ─────────────────────────────────────────
  const handleDragStart = (id: string) => setDraggingId(id);
  const handleDragEnter = (id: string) => { if (id !== draggingId) setDropTargetId(id); };
  const handleDragEnd = () => { setDraggingId(null); setDropTargetId(null); };

  const handleDrop = (overId: string) => {
    if (!draggingId) return;
    if (overId.startsWith('end-of-')) {
      const targetDayKey = overId.replace('end-of-', '');
      reorderItems(draggingId, null, targetDayKey, true); // true for bottom
    } else if (overId.startsWith('start-of-')) {
      const targetDayKey = overId.replace('start-of-', '');
      reorderItems(draggingId, null, targetDayKey, false); // false for top
    } else if (draggingId !== overId) {
      const isOverCheckout = overId.endsWith('-checkout') || overId.endsWith('-return');
      const rawOverId = overId.replace('-checkout', '').replace('-return', '');
      const overItem = items.find(i => i.id === rawOverId);
      if (overItem) {
        const targetDayKey = (isOverCheckout && overItem.endDate) ? getDayKey(overItem.endDate) : getDayKey(overItem.startDate);
        reorderItems(draggingId, rawOverId, targetDayKey);
      }
    }
    handleDragEnd();
  };

  // ── Touch drag (iOS Safari) ───────────────────────────────────────────────
  const startTouchDrag = useCallback((id: string) => {
    const ts = touchRef.current;
    const cardEl = document.querySelector(`[data-drag-id="${CSS.escape(id)}"]`) as HTMLElement | null;
    if (!cardEl) return;
    const rect = cardEl.getBoundingClientRect();

    const ghost = cardEl.cloneNode(true) as HTMLElement;
    Object.assign(ghost.style, {
      position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`,
      zIndex: '999', pointerEvents: 'none', opacity: '0.88', transform: 'scale(1.04) rotate(1deg)',
      boxShadow: '0 20px 60px rgba(0,0,0,0.65)', margin: '0', transition: 'transform 0.12s, box-shadow 0.12s',
      borderRadius: '16px', overflow: 'hidden',
    });
    document.body.appendChild(ghost);
    ts.ghost = ghost;
    ts.draggingId = id;
    setDraggingId(id);

    const offsetY = 50;

    ts.onMove = (e: TouchEvent) => {
      e.preventDefault(); 
      const t = e.touches[0];
      if (ts.ghost) {
        ts.ghost.style.left = `${t.clientX - rect.width / 2}px`;
        ts.ghost.style.top = `${t.clientY - offsetY}px`;
      }
      const elUnder = document.elementFromPoint(t.clientX, t.clientY);
      const cardUnder = elUnder?.closest('[data-drag-id]');
      const newTarget = cardUnder?.getAttribute('data-drag-id') ?? null;
      
      // Stickiness logic: if we hit a new target, update it. 
      // If we hit nothing, keep the old target as long as we're within the scrollable area
      // this prevents 'flickering' and 'picky' drops.
      if (newTarget) {
        if (newTarget !== ts.dropTargetId) {
          ts.dropTargetId = newTarget;
          setDropTargetId(newTarget);
        }
      } else {
        // Only clear if we are completely out of any day section
        const isOverDaySection = !!elUnder?.closest('.day-section-content') || !!elUnder?.closest('.day-section-header');
        if (!isOverDaySection && ts.dropTargetId) {
          ts.dropTargetId = null;
          setDropTargetId(null);
        }
      }
    };

    ts.onEnd = (event: TouchEvent) => {
      ts.ghost?.remove();
      ts.ghost = null;
      if (ts.onMove) document.removeEventListener('touchmove', ts.onMove);
      if (ts.onEnd) {
        document.removeEventListener('touchend', ts.onEnd);
        document.removeEventListener('touchcancel', ts.onEnd);
      }
      
      const fromId = ts.draggingId;
      const toId   = ts.dropTargetId;
      
      // Clear state
      ts.draggingId   = null;
      ts.dropTargetId = null;
      setDraggingId(null);
      setDropTargetId(null);

      // Execute drop if we have source and target
      if (event.type === 'touchend' && fromId && toId && fromId !== toId) {
        if (toId.startsWith('end-of-')) {
          reorderItems(fromId, null, toId.replace('end-of-', ''), true);
        } else if (toId.startsWith('start-of-')) {
          reorderItems(fromId, null, toId.replace('start-of-',''), false);
        } else {
          const isOverCheckout = toId.endsWith('-checkout') || toId.endsWith('-return');
          const rawToId = toId.replace('-checkout', '').replace('-return', '');
          const overItem = items.find(i => i.id === rawToId);
          if (overItem) {
            const targetDayKey = (isOverCheckout && overItem.endDate) ? getDayKey(overItem.endDate) : getDayKey(overItem.startDate);
            reorderItems(fromId, rawToId, targetDayKey);
          }
        }
      }
    };
    document.addEventListener('touchmove', ts.onMove, { passive: false });
    document.addEventListener('touchend', ts.onEnd);
    document.addEventListener('touchcancel', ts.onEnd);
  }, [items, reorderItems]);

  useEffect(() => () => {
    const ts = touchRef.current;
    ts.ghost?.remove();
    if (ts.onMove) document.removeEventListener('touchmove', ts.onMove);
    if (ts.onEnd) {
      document.removeEventListener('touchend', ts.onEnd);
      document.removeEventListener('touchcancel', ts.onEnd);
    }
  }, []);

  // ── Modals ─────────────────────────────────────────────────────────────────
  const handlePressItem = (item: ItineraryItem) => {
    if (draggingId) return;
    setEditingItem(item);
  };

  return (
    <>
      <header ref={headerRef} className="screen-header screen-header--stacked timeline-header">
        <div className="screen-header__row">
          <h1 className="page-title screen-header__titles">
            {title || currentTrip?.title || 'Itinerary'}
          </h1>
          <Link className="timeline-find timeline-calendar-link" to="/calendar" title="Calendar view" aria-label="Calendar view">
            <CalendarDays size={17} /><span>Calendar</span>
          </Link>
          {dayGroups.length > 0 && <TimelineSearch key={currentTripId} groups={dayGroups} descriptions={dayDescriptions} onSelect={scrollToDay} />}
        </div>

        <div className="day-timeline-strip">
          <div className="day-pill-bar" ref={pillBarRef}>
            {dayGroups.map((group) => (
              <button
                key={group.dateKey}
                ref={el => { pillRefs.current[group.dateKey] = el; }}
                className={`day-pill ${activeDayKey === group.dateKey ? 'day-pill--active' : ''}`}
                aria-label={group.label}
                aria-current={activeDayKey === group.dateKey ? 'date' : undefined}
                onClick={() => scrollToDay(group.dateKey)}
              >
                {formatTimelineDayLabel(group.dateKey, true)}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="timeline-main">
        {hiddenCount > 0 && <div className="timeline-filter-notice">
          {hiddenCount} {hiddenCount === 1 ? 'item hidden' : 'items hidden'} by filters
          <button className="btn btn--ghost btn--sm" onClick={showAllFilters}>Show all</button>
        </div>}
        {!dayGroups.length && <div className="empty-state">
          <CalendarPlus size={30} />
          <h2 className="empty-state__title">Start your itinerary</h2>
          <p className="empty-state__text">Paste a booking or add your first stop.</p>
          <button className="btn btn--primary" onClick={() => openAddMenu()}>Add to timeline</button>
        </div>}
        {dayGroups.map((group) => {
          const mapUrl = dayMapUrl(group);
          const dayWeather = weather?.forecast.filter(f => f.date === group.dateKey);
          let high: number | null = null;
          let low: number | null = null;
          
          if (dayWeather && dayWeather.length > 0) {
            high = Math.max(...dayWeather.map(w => w.tempHigh));
            low = Math.min(...dayWeather.map(w => w.tempLow));
          }

          return (
              <div className="day-section-content" key={`${currentTripId}-${group.dateKey}`}>
                <div tabIndex={-1} className="day-section-header" data-day-key={group.dateKey} ref={el => { dayRefs.current[group.dateKey] = el; }}>
                  <h2 className="day-section-label">{group.label}</h2>
                  {mapUrl && <a className="day-map-link" href={mapUrl} target="_blank" rel="noopener noreferrer"
                    aria-label={`Open ${group.label} in Google Maps`} title="Open in Google Maps">
                    <Map size={16} /><span>Map day</span>
                  </a>}
                  {isWeatherRefreshing ? (
                    <div className="spinning" style={{ display: 'flex', alignItems: 'center', opacity: 0.6 }}>
                      <RefreshCw size={14} color="var(--sys-blue)" />
                    </div>
                  ) : (high !== null && low !== null && (
                    <span className="day-section-temps">
                      <span className="temp-high"><ArrowUp aria-label="High" size={13} />{Math.round(high)}°</span>
                      <span className="temp-low"><ArrowDown aria-label="Low" size={13} />{Math.round(low)}°</span>
                    </span>
                  ))}
                </div>

                {currentTripId && <DayDescription tripId={currentTripId} dateKey={group.dateKey} label={group.label} description={dayDescriptions[group.dateKey] || ''} />}

                <div
                  className="start-day-drop-zone"
                  data-drag-id={`start-of-${group.dateKey}`}
                  onDragEnter={() => handleDragEnter(`start-of-${group.dateKey}`)}
                  onDragOver={e => e.preventDefault()}
                  onDrop={() => handleDrop(`start-of-${group.dateKey}`)}
                  style={{ pointerEvents: draggingId ? 'auto' : 'none' }}
                >
                  {dropTargetId === `start-of-${group.dateKey}` && (
                    <div className="drop-line-container" style={{ top: '8px' }}>
                      <div className="drop-line" />
                    </div>
                  )}
                </div>

              {group.items.map((item, idx) => {
                const dragId = timelineEntryId(item);
                const prev = group.items[idx - 1];
                const next = group.items[idx + 1];
                const hasGroup = !!item.groupId;
                let groupPosition: 'start' | 'middle' | 'end' | 'single' = 'single';
                if (hasGroup) {
                  const samePrev = prev?.groupId === item.groupId;
                  const sameNext = next?.groupId === item.groupId;
                  if (samePrev && sameNext) groupPosition = 'middle';
                  else if (samePrev) groupPosition = 'end';
                  else if (sameNext) groupPosition = 'start';
                }

                return (
                  <DraggableCard
                    key={dragId}
                    item={item}
                    isDragging={draggingId === dragId}
                    isDropTarget={dropTargetId === dragId}
                    onPress={() => handlePressItem(item)}
                    onDragStart={handleDragStart}
                    onDragEnter={handleDragEnter}
                    onDragEnd={handleDragEnd}
                    onDrop={handleDrop}
                    onGripTouchStart={startTouchDrag}
                    expanded={expanded.has(dragId)}
                    onToggle={() => setExpanded(prev => {
                      const next = new Set(prev);
                      if (next.has(dragId)) next.delete(dragId);
                      else next.add(dragId);
                      return next;
                    })}
                    groupPosition={groupPosition}
                  />
                );
              })}

              <div
                className="end-day-drop-zone"
                data-drag-id={`end-of-${group.dateKey}`}
                onDragEnter={() => handleDragEnter(`end-of-${group.dateKey}`)}
                onDragOver={e => e.preventDefault()}
                onDrop={() => handleDrop(`end-of-${group.dateKey}`)}
              >
                {dropTargetId === `end-of-${group.dateKey}` && (
                  <div className="drop-line-container">
                    <div className="drop-line" style={{ top: '8px' }} />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </main>
    </>
  );
}
