import { useState, useEffect, useRef } from 'react';
import { X, Save, Download, Loader, Plus, Utensils } from 'lucide-react';
import { defaultEndFields } from '../../core/calendar';
import type { ItineraryItem } from '../../core/models';
import { parseAllTrailsUrl } from '../../data/api';
import ItemImageField from '../ItemImageField';
import ImportantNotesField from '../ImportantNotesField';
import { uploadItemImage } from '../../data/itemImages';
import { validateImageUrl } from '../../core/timelineDetails';
import { useTripStore } from '../../store/useTripStore';
import ActivityBookingFields from '../ActivityBookingFields';
import { rescheduleBooking, supportsActivityBooking, validateActivityBooking } from '../../core/activityBooking';

interface EditItineraryModalProps {
  item: ItineraryItem;
  isNew?: boolean;
  onClose: () => void;
  onSave: (id: string, updates: Partial<ItineraryItem>) => Promise<boolean>;
}

/** Split "2024-07-10T08:00:00" → ["2024-07-10", "08:00"] safely */
function splitDateTime(dateStr: string): [string, string] {
  const [datePart = '', timePart = ''] = dateStr.split('T');
  return [datePart, timePart.slice(0, 5)];
}

export default function EditItineraryModal({ item, onClose, onSave, isNew = false }: EditItineraryModalProps) {
  const [initDate, initTime] = splitDateTime(item.startDate);
  const [initEndDate, initEndTime] = item.endDate ? splitDateTime(item.endDate) : ['', ''];

  const [editingTripId] = useState(() => useTripStore.getState().currentTripId);
  const [imageUrl, setImageUrl] = useState(item.imageUrl || '');
  const [imageFile, setImageFile] = useState<Blob | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [groupId] = useState(item.groupId || '');
  const [sortOrder] = useState<number | undefined>(item.sortOrder);

  const [allTrailsUrl, setAllTrailsUrl] = useState('');
  const [isParsingAllTrails, setIsParsingAllTrails] = useState(false);

  const [title, setTitle]           = useState(item.title);
  const [type, setType]             = useState((item.type as string) === 'hike' ? 'hiking' : item.type);
  const [date, setDate]             = useState(initDate);
  // Derive from the last explicit booking edit so trying a date and switching
  // back restores the original deadline. Manual deadlines still get validated.
  const [bookingDraft, setBookingDraft] = useState({ value: item.activityBooking, date: initDate });
  const activityBooking = bookingDraft.value && date !== bookingDraft.date
    ? rescheduleBooking(bookingDraft.value, date) : bookingDraft.value;
  const startTime = useRef<HTMLInputElement>(null);
  const [endDate, setEndDate]       = useState(initEndDate);
  const [endTime, setEndTime]       = useState(initEndTime);
  const [endFields, setEndFields] = useState<'none' | 'date' | 'both' | 'addingTime'>(
    isNew || initEndTime ? 'both' : initEndDate ? 'date' : 'none',
  );
  const endLabel = type === 'flight' ? 'Landing' : 'End';
  // Entering only an end time means the same day. Clearing it removes that inference.
  const effectiveEndDate = endDate || (endTime ? date : '');
  const [confirmationNumber, setConfirmationNumber] = useState(item.confirmationNumber ?? '');
  const [importantNotes, setImportantNotes] = useState(item.importantNotes ?? '');
  const [locationName, setLocationName] = useState(item.location.name);
  const [address, setAddress]       = useState(item.location.address);
  const [lat, setLat]               = useState(item.location.latitude);
  const [lng, setLng]               = useState(item.location.longitude);
  const [cost, setCost]             = useState(item.cost?.toString() ?? '');
  const [paidAmount, setPaidAmount] = useState(item.paidAmount?.toString() ?? '');
  const [description, setDescription] = useState((item.description ?? '').replace(/<br\s*\/?>/gi, '\n'));

  // Hike specific
  const [hikeDiff, setHikeDiff] = useState<'Easy'|'Moderate'|'Hard'|'Expert'>(item.hikeDetails?.difficulty ?? 'Moderate');
  const [hikeDist, setHikeDist] = useState(item.hikeDetails?.distance ?? '');
  const [hikeDur, setHikeDur]   = useState(item.hikeDetails?.duration ?? '');
  const [hikeElev, setHikeElev] = useState(item.hikeDetails?.elevation ?? '');
  const [hikeLink, setHikeLink] = useState(item.hikeDetails?.allTrailsLink ?? '');

  const [foodMeal, setFoodMeal] = useState<'Breakfast'|'Lunch'|'Dinner'|'Snack'|'Dessert'>(item.foodDetails?.mealType ?? 'Dinner');
  const [foodHappyCow, setFoodHappyCow] = useState(item.foodDetails?.happyCowUrl ?? '');
  const [foodOfficial, setFoodOfficial]   = useState(item.foodDetails?.officialUrl ?? '');
  const [refundable, setRefundable] = useState(
    item.hotelDetails?.refundable ?? 
    item.rentalDetails?.refundable ?? 
    item.flightDetails?.refundable ?? 
    false
  );
  const [refundableCutoffDate, setRefundableCutoffDate] = useState(
    item.hotelDetails?.refundableCutoffDate ?? 
    item.rentalDetails?.refundableCutoffDate ?? 
    item.flightDetails?.refundableCutoffDate ?? 
    ''
  );
  const [bookingSource, setBookingSource] = useState(
    item.hotelDetails?.bookingSource ?? 
    item.rentalDetails?.bookingSource ?? 
    item.flightDetails?.bookingSource ?? 
    ''
  );

  const [suggestions, setSuggestions] = useState<{ name?: string; display_name: string; lat: string; lon: string }[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (address.length < 3) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=4`);
        const data = await res.json();
        setSuggestions(data);
      } catch { setSuggestions([]); }
      setIsSearching(false);
    }, 1000);
    return () => clearTimeout(t);
  }, [address]);

  function addEndTime() {
    const suggested = defaultEndFields(date, startTime.current?.value ?? initTime, endDate);
    setEndDate(suggested.date);
    setEndTime(suggested.time);
    setEndFields('addingTime');
  }

  const handleSave = async () => {
    if (saving || imageBusy) return;
    if (!date) { setSaveError('Choose a date before saving.'); return; }
    if (!title.trim()) { setSaveError('Add a title before saving.'); return; }
    setSaving(true);
    setSaveError('');
    let uploaded: Awaited<ReturnType<typeof uploadItemImage>> | undefined;
    try {
    if (useTripStore.getState().currentTripId !== editingTripId) throw new Error('The active trip changed. Reopen this item to edit it.');
    const savedBooking = supportsActivityBooking(type) && activityBooking ? validateActivityBooking(activityBooking, date || item.startDate) : undefined;
    let savedImageUrl = validateImageUrl(imageUrl);
    if (imageFile) { uploaded = await uploadItemImage(imageFile); savedImageUrl = uploaded.url; }
    if (useTripStore.getState().currentTripId !== editingTripId) throw new Error('The active trip changed. Reopen this item to edit it.');
    const time = startTime.current?.value ?? initTime;
    const startDateString = time ? `${date}T${time}:00` : date;
    const endDateString = endTime ? `${effectiveEndDate}T${endTime}:00` : effectiveEndDate || undefined;

    const saved = await onSave(item.id, {
      title: title.trim(),
      imageUrl: savedImageUrl || undefined,
      type,
      activityBooking: savedBooking,
      startDate: startDateString,
      endDate: endDateString,
      confirmationNumber: confirmationNumber || undefined,
      importantNotes: importantNotes.trim() || undefined,
      description: description || undefined,
      location: {
        ...item.location,
        name: locationName,
        address,
        latitude: lat,
        longitude: lng,
      },
      hikeDetails: (type === 'hiking' || type === 'hike') ? {
        difficulty: hikeDiff,
        distance: hikeDist,
        duration: hikeDur,
        elevation: hikeElev,
        allTrailsLink: hikeLink || undefined,
      } : undefined,
      foodDetails: type === 'food' ? {
        mealType: foodMeal,
        happyCowUrl: foodHappyCow || undefined,
        officialUrl: foodOfficial || undefined
      } : undefined,
      hotelDetails: type === 'hotel' ? {
        refundable,
        refundableCutoffDate: refundable ? (refundableCutoffDate || undefined) : undefined,
        bookingSource: bookingSource || undefined
      } : undefined,
      rentalDetails: type === 'rental-car' ? {
        refundable,
        refundableCutoffDate: refundable ? (refundableCutoffDate || undefined) : undefined,
        bookingSource: bookingSource || undefined
      } : undefined,
      flightDetails: type === 'flight' ? {
        refundable,
        refundableCutoffDate: refundable ? (refundableCutoffDate || undefined) : undefined,
        bookingSource: bookingSource || undefined
      } : undefined,
      cost: cost ? parseFloat(cost) : undefined,
      paidAmount: paidAmount ? parseFloat(paidAmount) : undefined,
      groupId,
      sortOrder
    });
    if (!saved) throw new Error(useTripStore.getState().lastSaveError || 'Could not save this item. Please try again.');
    onClose();
    } catch (cause) {
      await uploaded?.discard().catch(() => {});
      setSaveError(cause instanceof Error ? cause.message : 'Could not save this item. Please try again.');
    } finally { setSaving(false); }
  };

  const handleParseAllTrails = async () => {
    let rawUrl = allTrailsUrl.trim();
    if (!rawUrl) return;

    // --- Sanitization Logic ---
    // Handle mobile app share text (e.g. "Bear's Hump on AllTrails https://...")
    const httpsIdx = rawUrl.indexOf('https://');
    if (httpsIdx !== -1) {
      rawUrl = rawUrl.substring(httpsIdx);
    }
    // Remove query parameters (anything starting with ?)
    const cleanedUrl = rawUrl.split('?')[0];

    setIsParsingAllTrails(true);
    try {
      const currentTripId = useTripStore.getState().currentTripId;
      const tripTitleRaw = useTripStore.getState().trips.find(t => t.id === currentTripId)?.title || '';
      
      const hikeData = await parseAllTrailsUrl(cleanedUrl, tripTitleRaw);
      if (hikeData.title) {
        setLocationName(hikeData.title);
        if (!title || title === 'New Activity' || title === 'Hike') {
          setTitle(`Hike at ${hikeData.title}`);
        }
      }
      if (hikeData.difficulty) setHikeDiff(hikeData.difficulty as typeof hikeDiff);
      if (hikeData.distance) setHikeDist(hikeData.distance);
      if (hikeData.elevation) setHikeElev(hikeData.elevation);
      if (hikeData.duration) setHikeDur(hikeData.duration);
      if (hikeData.startAddress) setAddress(hikeData.startAddress);
      if (hikeData.startLat) setLat(hikeData.startLat);
      if (hikeData.startLng) setLng(hikeData.startLng);
      setHikeLink(cleanedUrl);
      setAllTrailsUrl('');
    } catch(err) {
      console.error(err);
      alert('Failed to parse AllTrails link. Ensure the URL is valid.');
    } finally {
      setIsParsingAllTrails(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => { if (!saving && !imageBusy) onClose(); }}>
      <div
        className="modal-sheet"
        role="dialog" aria-modal="true" aria-label={isNew ? "Add itinerary item" : "Edit itinerary details"}
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-pull-indicator" />
        {/* Header */}
        <div className="modal-header">
          <h2 className="modal-title">{isNew ? 'Add to timeline' : 'Edit details'}</h2>
          <button onClick={onClose} disabled={saving || imageBusy} className="icon-btn icon-btn--round" aria-label="Close item editor"><X size={18} /></button>
        </div>

        {/* Scrollable form body */}
        <div className="item-editor-scroll">
        <fieldset disabled={saving} className="item-editor-fields">
          {!isNew && <ItemImageField collapsible url={imageUrl} file={imageFile} disabled={saving} onBusyChange={setImageBusy} onChange={(url, file) => { setImageUrl(url); setImageFile(file); }} />}
          {/* Title */}
          <div className="edit-field-group">
            <label className="edit-field-label" htmlFor="item-title">Title</label>
            <input id="item-title"
              autoFocus={isNew && window.matchMedia('(pointer: fine)').matches}
              className="edit-field-input"
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Activity name"
            />
          </div>

          {/* Category */}
          <div className="edit-field-group">
            <label className="edit-field-label" htmlFor="item-type">Category</label>
            <select id="item-type"
              className="edit-field-input"
              value={type}
              onChange={e => setType(e.target.value as ItineraryItem['type'])}
            >
              <option value="activity">Activity</option>
              <option value="hiking">Hiking / Trail</option>
              <option value="hotel">Hotel / Lodging</option>
              <option value="flight">Flight Segment</option>
              <option value="rental-car">Rental Car</option>
              <option value="transit">Transit</option>
              <option value="food">Food & Dining</option>
              <option value="note">Note / Reminder</option>
            </select>
          </div>

          <div className="item-editor-dates">
            <div className="edit-field-group">
              <label className="edit-field-label" htmlFor="item-start-date">{type === 'flight' ? 'Takeoff date' : 'Date'}</label>
              <input
                className="edit-field-input"
                type="date" id="item-start-date"
                value={date}
                onInput={e => setDate(e.currentTarget.value)}
              />
            </div>

            <div className="edit-field-group">
              <label className="edit-field-label" htmlFor="item-start-time">{type === 'flight' ? 'Takeoff time' : 'Time (optional)'}</label>
              <input id="item-start-time" className="edit-field-input"
                type="time" ref={startTime} defaultValue={initTime} />
            </div>
          </div>
          {endFields === 'none' ? (
            <button type="button" className="btn btn--ghost btn--sm item-editor-add-end" onClick={addEndTime}>
              <Plus size={15} />Add end time
            </button>
          ) : <div className="item-editor-dates">
            <div className="edit-field-group">
              <div className="field-label-row">
                <label htmlFor="item-end-date" className="edit-field-label">{endLabel} date</label>
                {(effectiveEndDate || !isNew) && <button type="button" className="link-button" onClick={() => {
                  setEndDate('');
                  setEndTime('');
                  if (!isNew) setEndFields('none');
                }}>{effectiveEndDate ? 'Clear' : 'Cancel'}</button>}
              </div>
              <input
                id="item-end-date"
                className="edit-field-input"
                type="date"
                value={effectiveEndDate}
                onChange={e => {
                  setEndDate(e.target.value);
                  if (!e.target.value) setEndTime('');
                }}
              />
            </div>

            {endFields === 'date' ? (
              <button type="button" className="btn btn--ghost btn--sm item-editor-add-time" onClick={addEndTime}>
                <Plus size={15} />Add end time
              </button>
            ) : <div className="edit-field-group">
              <div className="field-label-row">
                <label htmlFor="item-end-time" className="edit-field-label">{endLabel} time</label>
                {endTime && <button type="button" className="link-button" onClick={() => {
                  setEndTime('');
                  if (!isNew) setEndFields(endDate ? 'date' : 'none');
                }}>Clear</button>}
              </div>
              <input
                id="item-end-time"
                className="edit-field-input"
                type="time"
                value={endTime}
                autoFocus={endFields === 'addingTime'}
                onChange={e => setEndTime(e.target.value)}
              />
            </div>}
          </div>}

          <ImportantNotesField value={importantNotes} onChange={setImportantNotes} />
          {supportsActivityBooking(type) && <ActivityBookingFields value={activityBooking} startDate={date || item.startDate}
            onChange={value => setBookingDraft({ value, date })} />}
          {type === 'note' ? (
            <div className="edit-field-group" style={{ marginBottom: 0 }}>
              <label className="edit-field-label">Note Content</label>
              <textarea
                className="edit-field-input"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Add notes, tips, or details…"
                rows={12}
                style={{ resize: 'none', lineHeight: '1.5' }}
              />
            </div>
          ) : (
            <>
              {/* Financials */}
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                <div className="edit-field-group" style={{ flex: 1, minWidth: '140px' }}>
                  <label className="edit-field-label">Estimated Cost ($)</label>
                  <input
                    className="edit-field-input"
                    type="number"
                    value={cost}
                    onChange={e => setCost(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div className="edit-field-group" style={{ flex: 1, minWidth: '140px' }}>
                  <label className="edit-field-label">Amount Paid ($)</label>
                  <input
                    className="edit-field-input"
                    type="number"
                    value={paidAmount}
                    onChange={e => setPaidAmount(e.target.value)}
                    placeholder="0.00"
                    style={{ color: cost && parseFloat(paidAmount) > parseFloat(cost) ? 'var(--sys-red)' : 'var(--sys-green)' }}
                  />
                </div>
              </div>

              {/* Conditional Food Details */}
              {type === 'food' && (
                <div className="edit-field-group">
                  <label className="edit-field-label">Meal</label>
                  <select className="edit-field-input" value={foodMeal} onChange={e => setFoodMeal(e.target.value as typeof foodMeal)}>
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Dinner">Dinner</option>
                    <option value="Snack">Snack</option>
                    <option value="Dessert">Dessert</option>
                  </select>
                </div>
              )}

              {/* Confirmation Number */}
              {type !== 'hiking' && type !== 'hike' && (
                <div className="edit-field-group">
                  <label className="edit-field-label">Confirmation Number</label>
                  <input
                    className="edit-field-input"
                    type="text"
                    value={confirmationNumber}
                    onChange={e => setConfirmationNumber(e.target.value)}
                    placeholder="e.g. AB12345 (Optional)"
                  />
                </div>
              )}

              {/* Conditional Hotel/Rental/Flight Details */}
              {(type === 'hotel' || type === 'rental-car' || type === 'flight') && (
                <div className={`form-panel ${type === 'rental-car' ? 'tone-purple' : 'tone-blue'}`}>
                   <div className="edit-field-group" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: refundable ? '16px' : '12px' }}>
                    <label className="edit-field-label" style={{ margin: 0 }}>Refundable Booking?</label>
                    <input 
                      type="checkbox" 
                      checked={refundable} 
                      onChange={e => setRefundable(e.target.checked)}
                      style={{ width: '22px', height: '22px', accentColor: type === 'rental-car' ? 'var(--sys-purple)' : 'var(--sys-blue)' }}
                    />
                  </div>

                  {refundable && (
                    <div className="edit-field-group" style={{ marginBottom: '16px' }}>
                      <label className="edit-field-label">Refundable Until (Cutoff Date)</label>
                      <input 
                        className="edit-field-input" 
                        type="date" 
                        value={refundableCutoffDate} 
                        onChange={e => setRefundableCutoffDate(e.target.value)}
                        style={{ colorScheme: 'inherit' }}
                      />
                    </div>
                  )}

                  <div className="edit-field-group" style={{ marginBottom: 0 }}>
                    <label className="edit-field-label">Booking Source / Agency</label>
                    <input 
                      className="edit-field-input" 
                      type="text" 
                      value={bookingSource} 
                      onChange={e => setBookingSource(e.target.value)} 
                      placeholder={type === 'flight' ? "e.g. United, Expedia, Chase Travel" : "e.g. Expedia, Direct, Turo"} 
                    />
                  </div>
                </div>
              )}

              {/* Location Search API + Address */}
              <div className="edit-field-group" style={{ position: 'relative' }}>
                <label className="edit-field-label">Search / Address</label>
                <input
                  className="edit-field-input"
                  type="text"
                  value={address}
                  onChange={e => { setAddress(e.target.value); setShowSuggestions(true); }}
                  onFocus={() => {
                    if (address === 'Location TBD') setAddress('');
                    setShowSuggestions(true);
                  }}
                  placeholder="Search for place or address..."
                />
                {isSearching && (
                   <div style={{ position: 'absolute', right: '14px', top: '40px', fontSize: '11px', color: 'var(--sys-blue)', fontWeight: 600 }}>Searching...</div>
                )}
                
                {showSuggestions && suggestions.length > 0 && (
                  <div className="suggestions">
                    {suggestions.map((s, i) => {
                      const sName = s.name || s.display_name.split(',')[0];
                      return (
                        <div
                          key={i}
                          className="suggestions__item"
                          onClick={() => {
                              setLocationName(sName);
                              setAddress(s.display_name);
                              setLat(parseFloat(s.lat));
                              setLng(parseFloat(s.lon));
                              setShowSuggestions(false);
                          }}
                        >
                          <div className="suggestions__name">{sName}</div>
                          <div className="suggestions__detail">{s.display_name}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Location Name */}
              <div className="edit-field-group">
                <label className="edit-field-label">Location Name</label>
                <input
                  className="edit-field-input"
                  type="text"
                  value={locationName}
                  onChange={e => setLocationName(e.target.value)}
                  onFocus={() => {
                    if (locationName === 'TBD' || locationName === 'Location TBD') {
                      setLocationName('');
                    }
                  }}
                  placeholder="Custom place name or title"
                />
              </div>

              {/* Conditional Hike Details */}
              {(type === 'hiking' || type === 'hike') && (
                <div className="form-panel tone-green">
                  <div className="form-panel__title">
                    <span style={{ fontSize: '18px' }}>🥾</span>
                    <span>Trail Stats</span>
                  </div>

                  <div className="edit-field-group" style={{ position: 'relative' }}>
                    <label className="edit-field-label" style={{ color: 'var(--sys-green-alt)', fontWeight: 700 }}>AllTrails Quick Import</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input 
                        className="edit-field-input" 
                        type="text" 
                        value={allTrailsUrl} 
                        onChange={e => setAllTrailsUrl(e.target.value)} 
                        placeholder="Paste AllTrails URL..." 
                        style={{ background: 'rgba(52, 199, 89, 0.05)', borderColor: 'rgba(52, 199, 89, 0.3)' }}
                      />
                      <button
                        type="button"
                        onClick={handleParseAllTrails}
                        disabled={isParsingAllTrails || !allTrailsUrl.trim()}
                        className="icon-btn icon-btn--success form-panel__action"
                        aria-label="Import trail stats from AllTrails"
                        title="Import trail stats"
                      >
                        {isParsingAllTrails ? <Loader size={18} className="spinning" /> : <Download size={18} />}
                      </button>
                    </div>
                  </div>
                  
                  <div className="edit-field-group">
                    <label className="edit-field-label">Difficulty</label>
                    <select className="edit-field-input" value={hikeDiff} onChange={e => setHikeDiff(e.target.value as typeof hikeDiff)}>
                      <option value="Easy">Easy</option>
                      <option value="Moderate">Moderate</option>
                      <option value="Hard">Hard</option>
                      <option value="Expert">Expert</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <div className="edit-field-group" style={{ flex: '1 1 90px', minWidth: 0, marginBottom: 0 }}>
                      <label className="edit-field-label">Distance</label>
                      <input className="edit-field-input" type="text" value={hikeDist} onChange={e => setHikeDist(e.target.value)} placeholder="e.g. 5.2 mi" />
                    </div>
                    <div className="edit-field-group" style={{ flex: '1 1 90px', minWidth: 0, marginBottom: 0 }}>
                      <label className="edit-field-label">Duration</label>
                      <input className="edit-field-input" type="text" value={hikeDur} onChange={e => setHikeDur(e.target.value)} placeholder="e.g. 3.5 hrs" />
                    </div>
                    <div className="edit-field-group" style={{ flex: '1 1 90px', minWidth: 0, marginBottom: 0 }}>
                      <label className="edit-field-label">Elevation</label>
                      <input className="edit-field-input" type="text" value={hikeElev} onChange={e => setHikeElev(e.target.value)} placeholder="e.g. 1,500 ft" />
                    </div>
                    <div className="edit-field-group" style={{ flex: '1 1 100%', minWidth: 0, marginBottom: 0, marginTop: '8px' }}>
                      <label className="edit-field-label">AllTrails Link</label>
                      <input className="edit-field-input" type="url" value={hikeLink} onChange={e => setHikeLink(e.target.value)} placeholder="https://www.alltrails.com/..." />
                    </div>
                  </div>
                </div>
              )}

              {type === 'food' && (
                <div className="form-panel tone-purple">
                  <div className="form-panel__title">
                    <Utensils size={18} />
                    <span>Dining Discovery</span>
                  </div>

                  <div className="edit-field-group">
                    <label className="edit-field-label">HappyCow Link</label>
                    <input 
                      className="edit-field-input" 
                      type="url" 
                      value={foodHappyCow} 
                      onChange={e => setFoodHappyCow(e.target.value)} 
                      placeholder="https://www.happycow.net/..." 
                      style={{ background: 'rgba(48, 209, 88, 0.05)', borderColor: 'rgba(48, 209, 88, 0.15)' }}
                    />
                  </div>
                  <div className="edit-field-group" style={{ marginBottom: 0 }}>
                    <label className="edit-field-label">Official Website</label>
                    <input 
                      className="edit-field-input" 
                      type="url" 
                      value={foodOfficial} 
                      onChange={e => setFoodOfficial(e.target.value)} 
                      placeholder="https://restaurant-site.com/..." 
                      style={{ background: 'rgba(10, 132, 255, 0.05)', borderColor: 'rgba(10, 132, 255, 0.15)' }}
                    />
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="edit-field-group" style={{ marginBottom: 0 }}>
                <label className="edit-field-label">Description</label>
                <textarea
                  className="edit-field-input"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Add notes, tips, or details…"
                  rows={4}
                  style={{ resize: 'none', lineHeight: '1.5' }}
                />
              </div>
            </>
          )}


          {isNew && <ItemImageField url={imageUrl} file={imageFile} disabled={saving} onBusyChange={setImageBusy} onChange={(url, file) => { setImageUrl(url); setImageFile(file); }} />}
        </fieldset>
        </div>

        {saveError && <p className="field-error" role="alert">{saveError}</p>}

        {/* Save button — fixed at bottom */}
        <div className="modal-footer modal-footer--safe">
          <button
            onClick={handleSave}
            disabled={saving || imageBusy}
            className="btn btn--primary btn--lg"
          >
            {saving ? <Loader size={18} className="spinning" /> : <Save size={18} />}
            {saving ? 'Saving…' : isNew ? 'Add item' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
