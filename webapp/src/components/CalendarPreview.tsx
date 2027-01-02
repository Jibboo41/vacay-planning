import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronRight, Hash, MapPin, Pencil, Pin, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { calendarEnd, calendarMinutes, splitStay } from '../core/calendar';
import type { ItineraryItem } from '../core/models';
import { formatTimelineDayLabel, hasCoordinates, timelineDayKey } from '../core/timelineDetails';
import { findPlaces } from '../data/places';
import { useTripStore } from '../store/useTripStore';
import { ActivityBookingTiming } from './ActivityBookingBadge';
import { BOOKING_STATUSES } from './activityBookingStatuses';
import ItemThumbnail from './ItemThumbnail';
import Linkified from './Linkified';
import { itemColors, itemIcons } from './itineraryIcons';

function dateAndTime(value: string, short: boolean) {
  const date = formatTimelineDayLabel(timelineDayKey(value), short);
  if (calendarMinutes(value) === null) return date;
  const time = new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `${date} · ${time}`;
}

export function CalendarSchedule({ item, compact = false }: { item: ItineraryItem; compact?: boolean }) {
  const end = calendarEnd(item);
  const startLabel = dateAndTime(item.startDate, compact);
  if (!end) return <>{startLabel} · Any time</>;
  const endLabel = dateAndTime(end, compact);
  if (splitStay(item)) return <>
    {item.type === 'hotel' ? 'Check-in' : 'Pick-up'} · {startLabel}<br />
    {item.type === 'hotel' ? 'Check-out' : 'Return'} · {endLabel}
  </>;
  const sameDay = timelineDayKey(item.startDate) === timelineDayKey(end);
  const timedEnd = calendarMinutes(end) !== null;
  if (sameDay && !timedEnd) return <>{startLabel}</>;
  return <>
    {startLabel}{sameDay && calendarMinutes(item.startDate) === null ? ' · Ends ' : ' – '}
    {sameDay ? new Date(end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : endLabel}
    {end !== item.endDate && ' (est.)'}
  </>;
}

interface Props {
  item: ItineraryItem;
  checkout?: boolean;
  onEdit: () => void;
  onClose: () => void;
}

function locationText(value?: string) {
  const text = value?.trim() || '';
  return /^(location )?tbd$/i.test(text) ? '' : text;
}

function PreviewLocation({ item, checkout }: Pick<Props, 'item' | 'checkout'>) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'idle' | 'finding' | 'missing'>('idle');
  const request = useRef<AbortController | null>(null);
  const address = locationText(item.location.address);
  const name = locationText(item.location.name);
  const place = name !== address && name !== item.title ? name : '';
  const query = address || name;
  const pinned = hasCoordinates(item);
  useEffect(() => () => request.current?.abort(), []);

  if (!query && !pinned) return null;

  async function showMap() {
    const { focusMapItem, currentTripId } = useTripStore.getState();
    if (pinned) {
      focusMapItem(item, checkout);
      navigate('/map');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setStatus('finding');
    try {
      const [match] = await findPlaces(query, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]), 1);
      if (controller.signal.aborted || useTripStore.getState().currentTripId !== currentTripId) return;
      if (!match) return setStatus('missing');
      // A lookup is a preview. Don't write a guessed position to the itinerary.
      focusMapItem({ ...item, location: match }, checkout);
      navigate('/map', { state: { lookup: { tripId: currentTripId, itemId: item.id, location: match } } });
    } catch {
      if (!controller.signal.aborted) setStatus('missing');
    }
  }

  return <>
    <button type="button" className="cal-preview__row cal-preview__map" onClick={showMap}
      disabled={status === 'finding'} aria-label={`Show ${place || item.title} on map${address ? ', ' + address : ''}`}>
      <MapPin size={17} />
      <span>{place}{place && address && <br />}{address}{!place && !address && (pinned ? 'View on map' : name)}</span>
      <ChevronRight size={16} />
    </button>
    {status === 'finding' && <p role="status">Finding location…</p>}
    {status === 'missing' && <p role="status">Couldn’t find a pin.{' '}
      <a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query)}
        target="_blank" rel="noopener noreferrer">Search Google Maps</a>
    </p>}
  </>;
}

export default function CalendarPreview({ item, checkout, onClose, onEdit }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const type = item.hikeDetails ? 'hiking' : item.type;
  const Icon = itemIcons[type] ?? itemIcons.unknown;
  const color = itemColors[type] ?? itemColors.unknown;
  const booking = BOOKING_STATUSES.find(status => status.value === item.activityBooking?.status);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog ref={dialog} className="cal-preview" aria-labelledby="cal-preview-title"
      onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="cal-preview__content">
        <header>
          <ItemThumbnail imageUrl={item.imageUrl} title={item.title} icon={<Icon size={22} />} color={color}
            background={`color-mix(in srgb, ${color} 12%, transparent)`} />
          <h2 id="cal-preview-title">{item.title}</h2>
          <button className="icon-btn icon-btn--plain" type="button" aria-label="Close preview" onClick={onClose}><X size={19} /></button>
        </header>
        <div className="cal-preview__details">
          <div className="cal-preview__row"><CalendarDays size={17} /><span><CalendarSchedule item={item} /></span></div>
          <PreviewLocation key={JSON.stringify(item.location)} item={item} checkout={checkout} />
          {booking && <div className={`cal-preview__row booking-status--${booking.value}`}>
            <booking.Icon size={17} />{booking.label}
          </div>}
          {item.confirmationNumber && <div className="cal-preview__row"><Hash size={17} />
            <span>Confirmation <strong>{item.confirmationNumber}</strong></span>
          </div>}
          {item.importantNotes && <div className="travel-card__important">
            <Pin size={16} /><p><Linkified text={item.importantNotes} /></p>
          </div>}
          {item.description && <p><Linkified text={item.description} /></p>}
          <ActivityBookingTiming item={item} />
        </div>
        <footer>
          {item.cost != null && <span>Cost <strong>{item.cost.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</strong></span>}
          <button type="button" className="btn btn--primary" onClick={onEdit}><Pencil size={15} />Edit</button>
        </footer>
      </div>
    </dialog>
  );
}
