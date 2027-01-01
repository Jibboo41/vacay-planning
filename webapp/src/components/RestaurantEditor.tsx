import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarPlus, Trash2, X } from 'lucide-react';
import { MEAL_TYPES, type Restaurant } from '../core/models';
import { regionKey, restaurantFromFields, restaurantGroups, type RestaurantFields } from '../core/restaurants';
import { hasCoordinates } from '../core/timelineDetails';
import { currentRestaurantIdeas, useTripStore } from '../store/useTripStore';
import RestaurantLocation from './RestaurantLocation';

interface Props {
  tripId: string;
  place: Restaurant;
  isNew?: boolean;
  reserve?: boolean;
  onClose: (result?: string) => void;
}

export default function RestaurantEditor({ tripId, place, isNew, reserve, onClose }: Props) {
  const items = useTripStore(state => state.items);
  const ideas = useTripStore(currentRestaurantIdeas);
  const groups = restaurantGroups(items, ideas);
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [scheduled, setScheduled] = useState(!!(reserve || place.startDate));
  const [fields, setFields] = useState<RestaurantFields>(() => ({
    title: place.title, region: place.foodDetails?.region || '', cuisine: place.foodDetails?.cuisine || '',
    description: place.description || '', website: place.foodDetails?.officialUrl || '',
    location: { ...place.location, address: place.location?.address || '' },
    meal: place.foodDetails?.mealType || '', date: place.startDate?.slice(0, 10) || '',
    time: place.startDate?.slice(11, 16) || '', confirmation: place.confirmationNumber || '',
  }));
  const region = groups.find(group => group.key === regionKey(fields.region));
  const center = region?.places.find(hasCoordinates) ?? items.find(item => hasCoordinates(item) &&
    !!fields.region.trim() && item.location.address?.toLowerCase().includes(regionKey(fields.region))) ?? items.find(hasCoordinates);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    if (reserve) el.querySelector<HTMLInputElement>('input[type=date]')?.focus();
    return () => el.close();
  }, [reserve]);

  function field(key: Exclude<keyof RestaurantFields, 'location'>) {
    return {
      value: fields[key],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setFields({ ...fields, [key]: event.target.value }),
    };
  }

  async function save(remove = false) {
    if (saving) return;
    if (remove && !window.confirm(place.startDate
      ? `Delete “${place.title}” from Restaurants, the timeline and the calendar? This won't cancel a booking with the restaurant.`
      : `Delete “${place.title}” from your restaurant ideas?`)) return;
    setError('');
    setSaving(true);
    try {
      const state = useTripStore.getState();
      const current = restaurantGroups(state.items, currentRestaurantIdeas(state))
        .flatMap(group => group.places).find(item => item.id === place.id);
      if (!isNew && (!current || current.startDate !== place.startDate || current.endDate !== place.endDate)) {
        throw new Error('This meal changed. Reopen it to see the latest details.');
      }
      const next = remove ? null : restaurantFromFields(current ?? place, {
        ...fields, date: scheduled ? fields.date : '', region: region?.name || fields.region,
      }, state.items);
      await state.saveRestaurant(tripId, place.id, next);
      onClose(next ? (next.foodDetails?.region || '') : undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.');
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save();
  }

  return (
    <dialog ref={dialog} className="restaurant-dialog" aria-labelledby="restaurant-heading"
      onCancel={event => { if (saving) event.preventDefault(); else onClose(); }}>
      <form onSubmit={submit}>
        <header className="modal-header">
          <h2 id="restaurant-heading" className="modal-title">{isNew ? 'Add restaurant' : reserve ? 'Add reservation' : 'Edit restaurant'}</h2>
          <button type="button" className="icon-btn icon-btn--plain" aria-label="Close restaurant editor"
            disabled={saving} onClick={() => onClose()}><X size={19} /></button>
        </header>
        <div className="restaurant-scroll">
          <fieldset className="restaurant-fields" disabled={saving}>
            <label className="edit-field-group">
              <span className="edit-field-label">Restaurant name</span>
              <input className="edit-field-input" required {...field('title')} placeholder="Name of the restaurant" />
            </label>
            <div className="restaurant-pair">
              <label className="edit-field-group">
                <span className="edit-field-label">Region</span>
                <input className="edit-field-input" list="restaurant-regions" {...field('region')} placeholder="City or area" />
                <datalist id="restaurant-regions">{groups.filter(group => group.name).map(group =>
                  <option key={group.key} value={group.name} />)}</datalist>
              </label>
              <label className="edit-field-group">
                <span className="edit-field-label">Cuisine</span>
                <input className="edit-field-input" {...field('cuisine')} placeholder="e.g. Italian" />
              </label>
            </div>
            <div className="restaurant-schedule">
              <label className="restaurant-schedule-toggle">
                <CalendarPlus size={17} />
                <span>{scheduled ? 'On the timeline and calendar' : 'Add a reservation'}</span>
                <input type="checkbox" aria-label="Add a reservation" checked={scheduled}
                  onChange={event => setScheduled(event.target.checked)} />
              </label>
              {scheduled && <>
                <div className="restaurant-pair">
                  <label className="edit-field-group">
                    <span className="edit-field-label">Date</span>
                    <input className="edit-field-input" type="date" required {...field('date')} />
                  </label>
                  <label className="edit-field-group">
                    <span className="edit-field-label">Time (optional)</span>
                    <input className="edit-field-input" type="time" {...field('time')} />
                  </label>
                </div>
                <div className="restaurant-pair">
                  <label className="edit-field-group">
                    <span className="edit-field-label">Meal</span>
                    <select className="edit-field-input" {...field('meal')}>
                      <option value="">Dining</option>
                      {MEAL_TYPES.map(meal => <option key={meal}>{meal}</option>)}
                    </select>
                  </label>
                  <label className="edit-field-group">
                    <span className="edit-field-label">Confirmation</span>
                    <input className="edit-field-input" placeholder="Optional" {...field('confirmation')} />
                  </label>
                </div>
              </>}
              {!scheduled && place.startDate && <p className="field-hint">Saving as an idea removes the scheduled meal and confirmation from your trip. It won’t cancel a booking with the restaurant.</p>}
            </div>
            <RestaurantLocation name={fields.title} region={fields.region} place={fields.location} center={center?.location}
              onChange={location => setFields({ ...fields, location })} />
            <label className="edit-field-group">
              <span className="edit-field-label">Website or booking link</span>
              <input className="edit-field-input" type="url" {...field('website')} placeholder="https://" />
            </label>
            <label className="edit-field-group">
              <span className="edit-field-label">Notes</span>
              <textarea className="edit-field-input" rows={2} {...field('description')} placeholder="What to order, who recommended it…" />
            </label>
          </fieldset>
        </div>
        {error && <p role="alert" className="field-error">{error}</p>}
        <footer className="restaurant-editor-actions">
          {!isNew && <button type="button" className="icon-btn icon-btn--danger" aria-label="Delete restaurant"
            title="Delete restaurant" disabled={saving} onClick={() => void save(true)}><Trash2 size={17} /></button>}
          <button type="button" className="btn btn--ghost" disabled={saving} onClick={() => onClose()}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Saving…' : scheduled ? 'Save reservation' : isNew || place.startDate ? 'Save as idea' : 'Save changes'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
