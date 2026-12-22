import { CircleHelp, CalendarClock, ExternalLink } from 'lucide-react';
import type { ItineraryItem } from '../core/models';
import { bookingDateLabel, pendingBookingDetails } from '../core/activityBooking';
import { BOOKING_STATUSES } from './activityBookingStatuses';

export function ActivityBookingBadge({ item, onEdit }: { item: ItineraryItem; onEdit: () => void }) {
  const status = BOOKING_STATUSES.find(entry => entry.value === item.activityBooking?.status);
  const Icon = status?.Icon || CircleHelp;
  return <button type="button" className={`activity-booking-badge booking-status--${status?.value || 'unset'}`} title={status?.label || 'Set booking status'} aria-label={`${status?.label || 'Set booking status'}: ${item.title}`} onClick={event => { event.stopPropagation(); onEdit(); }}><Icon size={19} aria-hidden="true" /></button>;
}

export function ActivityBookingTiming({ item }: { item: ItineraryItem }) {
  const details = pendingBookingDetails(item);
  if (!details) return null;
  const { opensOn, bookBy, url } = details;
  const window = item.activityBooking?.opensBefore;
  return <div className="activity-booking-timing">
    <div><CalendarClock size={16} aria-hidden="true" /><span>
      {opensOn && <>Booking opens <strong>{bookingDateLabel(opensOn)}</strong>{window && <span className="booking-lead-time"> · {window.amount} {window.unit} ahead</span>}</>}
      {bookBy && <span className="booking-deadline">Book by <strong>{bookingDateLabel(bookBy)}</strong></span>}
      {!opensOn && !bookBy && 'Not booked · Booking timing not set'}
    </span></div>
    {url && <a href={url} target="_blank" rel="noopener noreferrer" onClick={event => event.stopPropagation()}><ExternalLink size={14} aria-hidden="true" />Book</a>}
  </div>;
}
