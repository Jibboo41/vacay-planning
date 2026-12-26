import ItemThumbnail from './ItemThumbnail';
import React, { useState, useEffect } from 'react';
import { GripVertical, ChevronDown, ChevronUp, Hash, DollarSign, CreditCard, Trash2, Globe, Star, Copy, Check, ExternalLink, Mountain, MoveHorizontal, Timer, MapPin, Pin } from 'lucide-react';
import { itemIcons, itemColors } from './itineraryIcons';
import { formatTimelineDayLabel, hasCoordinates, timelineDayKey as getDayKey } from '../core/timelineDetails';
import { useNavigate } from 'react-router-dom';
import { useTripStore } from '../store/useTripStore';
import type { ItineraryItem } from '../core/models';
import Linkified from './Linkified';
import { ActivityBookingBadge, ActivityBookingTiming } from './ActivityBookingBadge';
import { supportsActivityBooking } from '../core/activityBooking';

interface TimelineItemProps {
  item: ItineraryItem;
  isExpanded: boolean;
  onToggle: () => void;
  onPress: () => void;
  onGripTouchStart?: (e: React.TouchEvent) => void;
  isCheckout?: boolean;
  groupPosition?: 'start' | 'middle' | 'end' | 'single';
}

function getTimeLabel(value?: string) {
  if (!value?.includes('T')) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function getDayLabel(value: string) {
  return formatTimelineDayLabel(getDayKey(value));
}

function ItemSchedule({ item, isCheckout }: { item: ItineraryItem; isCheckout?: boolean }) {
  const start = getTimeLabel(isCheckout ? item.endDate : item.startDate);
  const days = item.endDate ? Math.round((Date.parse(getDayKey(item.endDate)) - Date.parse(getDayKey(item.startDate))) / 86_400_000) : 0;
  const splitStay = (item.type === 'hotel' || item.type === 'rental-car') && days !== 0;
  const end = !splitStay && !isCheckout && getTimeLabel(item.endDate);
  let label = '';
  if (item.type === 'hotel') {
    label = isCheckout ? 'Check-out' : 'Check-in';
    if (!isCheckout && days > 0) label += ` · ${days} ${days === 1 ? 'night' : 'nights'}`;
  } else if (item.type === 'rental-car') label = isCheckout ? 'Return' : 'Pick-up';
  else if (item.type === 'food') label = item.foodDetails?.mealType || 'Dining';
  else if (item.type === 'flight' && !end) label = 'Departure';
  if (!start && !end && !label) return null;

  return (
    <div className="travel-card__schedule">
      {(start || end) && <span>
        {start}
        {end && <>{start ? ' – ' : 'Ends '}{end}{days > 0 && <sup>+{days}</sup>}</>}
      </span>}
      {label && <span className="travel-card__kind">{label}</span>}
    </div>
  );
}

function Confirmation({ value }: { value: string }) {
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!status) return;
    const id = window.setTimeout(() => setStatus(''), 2800);
    return () => window.clearTimeout(id);
  }, [status]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('Copied');
    } catch {
      setStatus('Select the number to copy it.');
    }
  };
  return (
    <div className="travel-card__facts" onClick={event => event.stopPropagation()}>
      <div className="travel-card__fact travel-card__confirmation">
        <Hash size={14} /><span>Confirmation</span>
        <strong>{value}</strong>
        <button type="button" className="btn btn--ghost btn--sm" onClick={copy} aria-label="Copy confirmation number">
          {status === 'Copied' ? <Check size={15} /> : <Copy size={15} />}
          {status === 'Copied' ? 'Copied' : 'Copy'}
        </button>
        <span role="status" className={status === 'Copied' ? 'sr-only' : ''}>{status}</span>
      </div>
    </div>
  );
}

export default function TimelineItem({ item, onPress, onGripTouchStart, isCheckout, groupPosition, isExpanded, onToggle }: TimelineItemProps) {
  const navigate = useNavigate();
  const setFocusedLocation = useTripStore(s => s.setFocusedLocation);
  const tintedBackgrounds = useTripStore(s => s.tintedBackgrounds);
  const weather = useTripStore(s => s.weather);

  const type = item.hikeDetails ? 'hiking' : item.type;
  const Icon = itemIcons[type] ?? itemIcons.unknown;
  const color = itemColors[type] ?? itemColors.unknown;
  const hasMap = hasCoordinates(item);
  const { name, address, latitude, longitude } = item.location;
  const place = name && name !== address && name !== item.title ? name : '';
  const locationText = <>
    {hasMap && <MapPin size={13} />}
    <span className="travel-card__location-text">
      {place && <span className="travel-card__place">{place}</span>}
      {address && (!place || isExpanded) && <span className="travel-card__address">{address}</span>}
      {!place && !address && hasMap && <span className="travel-card__place">View on map</span>}
    </span>
  </>;
  const dateKey = getDayKey(isCheckout && item.endDate ? item.endDate : item.startDate);
  const forecast = isExpanded && hasMap && weather?.forecast.find(f =>
    f.date === dateKey && f.lat?.toFixed(3) === latitude?.toFixed(3) && f.lon?.toFixed(3) === longitude?.toFixed(3)
  );
  const cardClassName = [
    'travel-card fade-in',
    isExpanded && 'expanded',
    item.isStarred && 'travel-card--starred',
    tintedBackgrounds && 'travel-card--tinted',
    groupPosition && groupPosition !== 'single' && `travel-card--group-${groupPosition}`,
  ].filter(Boolean).join(' ');

  return (
    <div
      className={cardClassName}
      onClick={onToggle}
      style={{ '--item-color': color } as React.CSSProperties}
    >
      {(groupPosition === 'middle' || groupPosition === 'end') && <div className="travel-card__seam" />}
      <div className="travel-card__body">
        <ItemThumbnail imageUrl={item.imageUrl} title={item.title} icon={<Icon size={21} />} color={color} background="var(--item-tint)" onEdit={onPress} />
        <div className="travel-card__main">
          {item.type !== 'note' && <ItemSchedule item={item} isCheckout={isCheckout} />}
          <div className="travel-card__title-row">
            <h3 className="travel-card__title">{item.title}</h3>
            {supportsActivityBooking(item.type) && <ActivityBookingBadge item={item} onEdit={onPress} />}
          </div>
          {item.type === 'note' && item.description ? (
            <div className="travel-card__note-text"><Linkified text={item.description} /></div>
          ) : hasMap ? (
            <button className="travel-card__location travel-card__location--link" type="button"
              aria-label={`Show ${place || item.title} on map`}
              onClick={event => {
                event.stopPropagation();
                const { hiddenDayFilters, toggleDayFilter } = useTripStore.getState();
                if (hiddenDayFilters.includes(dateKey)) toggleDayFilter(dateKey);
                setFocusedLocation({ lat: latitude!, lng: longitude! });
                navigate('/map');
              }}>
              {locationText}
            </button>
          ) : (place || address) && <div className="travel-card__location">{locationText}</div>}
        </div>
        {item.type !== 'note' && <button type="button" aria-pressed={!!item.isStarred}
          className={`travel-card__star${item.isStarred ? ' travel-card__star--on' : ''}`}
          aria-label={`Star ${item.title}`}
          title={item.isStarred ? 'Remove star' : 'Star this item'}
          onClick={event => {
            event.stopPropagation();
            useTripStore.getState().updateItem(item.id, { isStarred: !item.isStarred });
          }}>
          <Star size={16} fill={item.isStarred ? 'currentColor' : 'none'} />
        </button>}
        <button type="button" className="travel-card__chevron" aria-expanded={isExpanded}
          aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${item.title}`} onClick={event => { event.stopPropagation(); onToggle(); }}>
          {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
        <div className="drag-handle" title="Drag to move" onClick={event => event.stopPropagation()} onTouchStart={onGripTouchStart}>
          <GripVertical size={16} />
        </div>
      </div>

      {item.importantNotes?.trim() && (
        <div className="travel-card__important" role="note" aria-label="Important notes">
          <Pin size={16} aria-hidden="true" />
          <p><Linkified text={item.importantNotes} /></p>
        </div>
      )}
      {supportsActivityBooking(item.type) && <ActivityBookingTiming item={item} />}

      {isExpanded && (
        <div className="expand-content travel-card__details" onClick={event => event.stopPropagation()}>
          {forecast && <div className="travel-card__chips">
            <span className="item-chip item-chip--md">{forecast.condition} · High {Math.round(forecast.tempHigh)}° · Low {Math.round(forecast.tempLow)}°</span>
          </div>}
          {isCheckout ? (
            <div className="travel-card__chips">
              <div className="item-chip item-chip--md item-chip--tone tone-orange">
                {item.type === 'hotel' ? 'Check-in' : 'Pick-up'} {getTimeLabel(item.startDate)}
                {item.endDate && getDayKey(item.startDate) !== getDayKey(item.endDate) && ` (${getDayLabel(item.startDate)})`}
              </div>
            </div>
          ) : (item.type === 'hotel' || item.type === 'rental-car') && item.endDate && getDayKey(item.startDate) !== getDayKey(item.endDate) ? (
            // Hotel/rental checkout date: show in expanded view (not shown collapsed)
            <div className="travel-card__chips">
              <div className="item-chip item-chip--md">
                {item.type === 'hotel' ? 'Check-out' : 'Return'} {getTimeLabel(item.endDate)}
                {` (${getDayLabel(item.endDate)})`}
              </div>
            </div>
          ) : null}

          {(item.type === 'hiking' || item.type === 'hike') && item.hikeDetails && (
            <div className="travel-card__chips">
              <div className="item-chip item-chip--md item-chip--tone tone-green">
                {item.hikeDetails.difficulty}
              </div>
              {item.hikeDetails.distance && (
                <div className="item-chip item-chip--md item-chip--strong">
                  <MoveHorizontal size={13} /> {item.hikeDetails.distance}
                </div>
              )}
              {item.hikeDetails.elevation && (
                <div className="item-chip item-chip--md item-chip--strong">
                  <Mountain size={13} /> +{item.hikeDetails.elevation}
                </div>
              )}
              {item.hikeDetails.duration && (
                <div className="item-chip item-chip--md item-chip--strong">
                  <Timer size={13} /> {item.hikeDetails.duration}
                </div>
              )}
              {item.hikeDetails.allTrailsLink && (
                <div
                  role="button"
                  className="item-chip item-chip--md item-chip--tone item-chip--link tone-green"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // window.top.open is often more reliable for bypassing shell restrictions in PWAs
                    const win = window.top || window;
                    win.open(item.hikeDetails!.allTrailsLink, '_blank', 'noopener,noreferrer');
                  }}
                >
                  <ExternalLink size={13} /> AllTrails
                </div>
              )}
            </div>
          )}

          {item.type === 'food' && item.foodDetails && (item.foodDetails.happyCowUrl || item.foodDetails.officialUrl) && (
            <div className="travel-card__chips">
              {item.foodDetails.happyCowUrl && (
                <div
                  role="button"
                  className="item-chip item-chip--md item-chip--tone item-chip--link tone-green"
                  onClick={(e) => {
                    e.preventDefault(); e.stopPropagation();
                    window.open(item.foodDetails!.happyCowUrl!, '_blank', 'noopener,noreferrer');
                  }}
                >
                  <ExternalLink size={13} /> HappyCow
                </div>
              )}
              {item.foodDetails.officialUrl && (
                <div
                  role="button"
                  className="item-chip item-chip--md item-chip--tone item-chip--link tone-blue"
                  onClick={(e) => {
                    e.preventDefault(); e.stopPropagation();
                    window.open(item.foodDetails!.officialUrl!, '_blank', 'noopener,noreferrer');
                  }}
                >
                  <Globe size={11} /> Website
                </div>
              )}
            </div>
          )}

          {item.type !== 'note' && item.description && (
            <div className="travel-card__description">
              <Linkified text={item.description} />
            </div>
          )}

          {item.confirmationNumber && <Confirmation value={item.confirmationNumber} />}

          {(item.type === 'hotel' || item.type === 'rental-car' || item.type === 'flight') && (item.hotelDetails || item.rentalDetails || item.flightDetails) && (
            <div className="travel-card__chips">
              {(item.hotelDetails?.refundable || item.rentalDetails?.refundable || item.flightDetails?.refundable) && (
                <div className={`item-chip item-chip--md item-chip--tone ${item.type === 'hotel' ? 'tone-orange' : item.type === 'rental-car' ? 'tone-purple' : 'tone-blue'}`}>
                  <Check size={13} /> Refundable
                </div>
              )}
              {(item.hotelDetails?.refundableCutoffDate || item.rentalDetails?.refundableCutoffDate || item.flightDetails?.refundableCutoffDate) && (
                <div className="item-chip item-chip--md item-chip--tone tone-orange">
                  Refund until {(() => {
                    const dStr = item.hotelDetails?.refundableCutoffDate || item.rentalDetails?.refundableCutoffDate || item.flightDetails?.refundableCutoffDate;
                    if (!dStr) return '';
                    return getDayLabel(dStr);
                  })()}
                </div>
              )}
              {(item.hotelDetails?.bookingSource || item.rentalDetails?.bookingSource || item.flightDetails?.bookingSource) && (
                <div className="item-chip item-chip--md">
                  via <strong>{item.hotelDetails?.bookingSource || item.rentalDetails?.bookingSource || item.flightDetails?.bookingSource}</strong>
                </div>
              )}
            </div>
          )}

          {(item.cost !== undefined || item.paidAmount !== undefined) && (
            <div className="travel-card__facts">
              {item.cost !== undefined && item.cost !== null && (
                <div className="travel-card__fact">
                  <DollarSign size={14} />
                  <span>Cost:</span>
                  <strong>${(item.cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </div>
              )}
              {item.paidAmount !== undefined && item.paidAmount !== null && (
                <div className="travel-card__fact">
                  <CreditCard size={14} />
                  <span>Paid:</span>
                  <strong className={(item.cost && item.paidAmount > item.cost) ? 'is-over' : 'is-paid'}>
                    ${(item.paidAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
              )}
            </div>
          )}

          <div className="travel-card__actions">
            <button
              onClick={(e) => { e.stopPropagation(); onPress(); }}
              className="details-btn btn btn--tonal btn--grow"
            >
              Edit
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm(`Delete "${item.title}"?`)) {
                  useTripStore.getState().deleteItem(item.id);
                }
              }}
              className="icon-btn icon-btn--lg icon-btn--danger"
              aria-label="Delete"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
