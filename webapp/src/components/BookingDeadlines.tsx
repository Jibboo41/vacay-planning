import { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Circle, ExternalLink, Pencil } from 'lucide-react';
import { bookingDateLabel, type listBookingDeadlines } from '../core/activityBooking';
import { isDayKey } from '../core/timelineDetails';
import type { ItineraryItem } from '../core/models';
import { useTripStore } from '../store/useTripStore';

interface Props {
  deadlines: ReturnType<typeof listBookingDeadlines>;
}

export default function BookingDeadlines({ deadlines }: Props) {
  const updateItem = useTripStore(state => state.updateItem);
  const setEditingItem = useTripStore(state => state.setEditingItem);
  const [recent, setRecent] = useState<ItineraryItem | null>(null);
  const [busy, setBusy] = useState(false);
  const canUndo = useTripStore(state => recent && state.items.some(item =>
    item.id === recent.id && item.startDate === recent.startDate && item.activityBooking?.status === 'booked'
  ));

  useEffect(() => {
    if (!recent || busy) return;
    const timer = window.setTimeout(() => setRecent(null), 8000);
    return () => window.clearTimeout(timer);
  }, [recent, busy]);

  const markBooked = async (item: ItineraryItem) => {
    setBusy(true);
    setRecent(null);
    const saved = await updateItem(item.id, { activityBooking: { status: 'booked' } });
    if (saved) setRecent(item);
    setBusy(false);
  };

  const undo = async () => {
    if (!recent || !canUndo) return;
    setBusy(true);
    const saved = await updateItem(recent.id, { activityBooking: recent.activityBooking });
    if (saved) setRecent(null);
    setBusy(false);
  };

  const today = new Date().setHours(0, 0, 0, 0);

  return (
    <section className="booking-deadlines list-stack" aria-labelledby="booking-deadlines-heading">
      <div className="section-heading">
        <CalendarClock size={16} aria-hidden="true" />
        <h2 className="section-heading__label" id="booking-deadlines-heading">Booking Deadlines</h2>
        <span className="section-heading__meta">{deadlines.length} pending</span>
      </div>
      {!deadlines.length && !canUndo && !busy && (
        <p className="booking-deadlines__empty">Activities marked “Not booked” on the timeline will appear here.</p>
      )}
      {deadlines.map(({ item, bookBy, opensOn, url }) => {
        const date = item.startDate.slice(0, 10);
        const overdue = bookBy && new Date(`${bookBy}T00:00:00`).getTime() < today;
        return (
          <div className="card list-row booking-row" key={item.id}>
            <button
              type="button"
              className="check-toggle booking-row__check"
              aria-label={`Mark ${item.title} as booked`}
              title="Mark as booked on the timeline"
              onClick={() => markBooked(item)}
              disabled={busy}
            >
              <Circle size={22} aria-hidden="true" />
            </button>
            <div className="list-row__main">
              <span className="list-row__title">{item.title}</span>
              <div className="booking-row__dates">
                {bookBy && (
                  <span className={`booking-row__due${overdue ? ' list-row__meta--alert' : ''}`}>
                    {overdue && 'Overdue · '}Book by <time dateTime={bookBy}>{bookingDateLabel(bookBy)}</time>
                  </span>
                )}
                {opensOn && <span>Opens <time dateTime={opensOn}>{bookingDateLabel(opensOn)}</time></span>}
                {!bookBy && !opensOn && <span>No booking dates set</span>}
              </div>
              {isDayKey(date) && <div className="booking-row__activity">Activity on <time dateTime={date}>{bookingDateLabel(date)}</time></div>}
            </div>
            <div className="list-row__actions">
              {url && (
                <a className="btn btn--tonal btn--sm" href={url} target="_blank" rel="noopener noreferrer"
                  aria-label={`Book ${item.title} (opens in a new tab)`}>
                  Book <ExternalLink size={13} aria-hidden="true" />
                </a>
              )}
              <button type="button" className="icon-btn icon-btn--sm" onClick={() => setEditingItem(item)}
                aria-label={`Edit booking for ${item.title}`} title="Edit timeline item">
                <Pencil size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
      {recent && canUndo && (
        <div className="booking-deadlines__saved" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{recent.title} marked as booked</span>
          <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={undo}>Undo</button>
        </div>
      )}
    </section>
  );
}
