import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, Pin } from 'lucide-react';
import { calendarTitle } from '../core/calendar';
import type { TimelineEntry } from '../core/timelineDetails';
import { CalendarSchedule } from './CalendarPreview';
import { BOOKING_STATUSES } from './activityBookingStatuses';
import ItemThumbnail from './ItemThumbnail';
import { itemColors, itemIcons } from './itineraryIcons';

interface Props {
  id: string;
  anchor: HTMLButtonElement;
  entry: TimelineEntry;
  onDismiss: () => void;
}

export default function CalendarTooltip({ id, anchor, entry, onDismiss }: Props) {
  const tip = useRef<HTMLDivElement>(null);
  const type = entry.hikeDetails ? 'hiking' : entry.type;
  const Icon = itemIcons[type] ?? itemIcons.unknown;
  const color = itemColors[type] ?? itemColors.unknown;
  const { name, address } = entry.location;
  const place = name && name !== entry.title ? name : address;
  const booking = BOOKING_STATUSES.find(status => status.value === entry.activityBooking?.status);

  useLayoutEffect(() => {
    const el = tip.current!;
    const rect = anchor.getBoundingClientRect();
    const { width, height } = el.getBoundingClientRect();
    const gap = 10;
    // Prefer the side of the event so its title and resize handles stay visible.
    let left = rect.right + gap;
    let top = rect.top + (rect.height - height) / 2;
    if (left + width > window.innerWidth - gap) {
      left = rect.left - width - gap;
      if (left < gap) {
        left = rect.left + (rect.width - width) / 2;
        top = rect.bottom + gap + height <= window.innerHeight - gap ? rect.bottom + gap : rect.top - height - gap;
      }
    }
    el.style.left = Math.max(gap, Math.min(left, window.innerWidth - width - gap)) + 'px';
    el.style.top = Math.max(gap, Math.min(top, window.innerHeight - height - gap)) + 'px';

    function escape(event: KeyboardEvent) { if (event.key === 'Escape') onDismiss(); }
    function leave(event: PointerEvent) {
      if (!anchor.contains(event.target as Node)) onDismiss();
    }
    window.addEventListener('keydown', escape);
    window.addEventListener('pointerover', leave);
    window.addEventListener('pointerdown', onDismiss, true);
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('resize', onDismiss);
    window.addEventListener('blur', onDismiss);
    return () => {
      window.removeEventListener('keydown', escape);
      window.removeEventListener('pointerover', leave);
      window.removeEventListener('pointerdown', onDismiss, true);
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('resize', onDismiss);
      window.removeEventListener('blur', onDismiss);
    };
  }, [anchor, onDismiss, entry]);

  return createPortal(
    <div ref={tip} className="cal-tooltip" role="tooltip" id={id}>
      <div className="cal-tooltip__heading">
        <ItemThumbnail title={entry.title} imageUrl={entry.imageUrl} icon={<Icon size={19} />} color={color}
          background={`color-mix(in srgb, ${color} 12%, transparent)`} />
        <strong>{calendarTitle(entry)}</strong>
      </div>
      <div><CalendarSchedule item={entry} compact /></div>
      {place && <div className="cal-tooltip__row"><MapPin size={14} /><span>{place}</span></div>}
      {booking && <div className={`cal-tooltip__row booking-status--${booking.value}`}>
        <booking.Icon size={14} />{booking.label}
      </div>}
      {entry.importantNotes && <div className="cal-tooltip__row cal-tooltip__note">
        <Pin size={14} /><span>{entry.importantNotes}</span>
      </div>}
      {entry.description && <p>{entry.description}</p>}
    </div>,
    document.body,
  );
}
