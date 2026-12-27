import { useEffect, useRef } from 'react';
import { CalendarDays, Hash, MapPin, Pencil, Pin, X } from 'lucide-react';
import { calendarEnd, calendarMinutes, splitStay } from '../core/calendar';
import type { ItineraryItem } from '../core/models';
import { formatTimelineDayLabel, timelineDayKey } from '../core/timelineDetails';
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
  onEdit: () => void;
  onClose: () => void;
}

export default function CalendarPreview({ item, onClose, onEdit }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const type = item.hikeDetails ? 'hiking' : item.type;
  const Icon = itemIcons[type] ?? itemIcons.unknown;
  const color = itemColors[type] ?? itemColors.unknown;
  const { name, address } = item.location;
  const place = name && name !== item.title && name !== address ? name : '';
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
          {(place || address) && <div className="cal-preview__row">
            <MapPin size={17} /><span>{place}{place && address && <br />}{address}</span>
          </div>}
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
