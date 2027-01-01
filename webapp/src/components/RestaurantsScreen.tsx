import { useState } from 'react';
import { CalendarCheck, CalendarPlus, ExternalLink, MapPin, Pencil, Plus, Utensils } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { currentRestaurantIdeas, useTripStore } from '../store/useTripStore';
import { regionKey, restaurantGroups } from '../core/restaurants';
import { formatTimelineDayLabel, hasCoordinates, timelineDayKey } from '../core/timelineDetails';
import { safeBookingUrl } from '../core/activityBooking';
import type { Restaurant } from '../core/models';
import RestaurantEditor from './RestaurantEditor';
import Linkified from './Linkified';
import '../restaurants.css';

function website(place: Restaurant) {
  const info = place.foodDetails;
  try { return safeBookingUrl(info?.officialUrl || info?.happyCowUrl || ''); }
  catch { return ''; }
}

function scheduledLabel(date: string) {
  const time = date.includes('T')
    ? new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Any time';
  return formatTimelineDayLabel(timelineDayKey(date)) + ' · ' + time;
}

interface Editor { place: Restaurant; isNew?: boolean; reserve?: boolean }

export default function RestaurantsScreen({ tripId }: { tripId: string }) {
  const items = useTripStore(state => state.items);
  const ideas = useTripStore(currentRestaurantIdeas);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const groups = restaurantGroups(items, ideas);
  const places = groups.flatMap(group => group.places);
  const [filter, setFilter] = useState<string | null>(null);
  const selected = groups.find(group => group.key === filter);
  const [editor, setEditor] = useState<Editor | null>(() => {
    const place = places.find(item => item.id === params.get('edit'));
    return place ? { place } : null;
  });

  function add() {
    setEditor({ isNew: true, place: {
      id: crypto.randomUUID(), type: 'food', title: '',
      location: { name: '', address: '', latitude: null, longitude: null },
      foodDetails: { region: selected?.name },
    } });
  }

  function showMap(place: Restaurant) {
    const state = useTripStore.getState();
    if (!state.activeFilters.includes('food')) state.toggleFilter('food');
    if (place.startDate) {
      const day = timelineDayKey(place.startDate);
      if (state.hiddenDayFilters.includes(day)) state.toggleDayFilter(day);
    }
    state.setFocusedLocation({ lat: place.location.latitude!, lng: place.location.longitude! });
    navigate('/map');
  }

  return (
    <main className="screen restaurants-screen">
      <header className="screen-header screen-header--stacked">
        <div className="screen-header__row">
          <div className="screen-header__titles">
            <h1 className="page-title">Restaurants</h1>
            <p className="page-subtitle">{ideas.length} {ideas.length === 1 ? 'idea' : 'ideas'} · {places.length - ideas.length} scheduled</p>
          </div>
          <button type="button" className="btn btn--primary restaurant-add" aria-label="Add restaurant" onClick={add}>
            <Plus size={17} />Add<span> restaurant</span>
          </button>
        </div>
        {groups.length > 0 && <div className="day-pill-bar restaurant-regions" role="group" aria-label="Filter by region">
          <button type="button" className="day-pill" aria-pressed={!selected} onClick={() => setFilter(null)}>All regions</button>
          {groups.map(group => <button type="button" key={group.key} className="day-pill"
            aria-pressed={selected?.key === group.key} onClick={() => setFilter(group.key)}>{group.name || 'Unassigned'}</button>)}
        </div>}
      </header>
      <div className="screen-body">
        {!groups.length && <div className="empty-state">
          <div className="empty-state__icon"><Utensils size={25} /></div>
          <h2 className="empty-state__title">Where would you like to eat?</h2>
          <p className="empty-state__text">Save ideas by region and pin them on the map. Add a reservation when you’re ready to put a meal on the timeline and calendar.</p>
          <button type="button" className="btn btn--tonal" onClick={add}>Add your first restaurant</button>
        </div>}
        {(selected ? [selected] : groups).map(group => (
          <section className="restaurant-group" key={group.key}>
            <h2>{group.name || 'Unassigned'} <span>{group.places.length}</span></h2>
            <div className="restaurant-list">
              {group.places.map(place => {
                const info = place.foodDetails;
                const link = website(place);
                const pinned = hasCoordinates(place);
                return (
                  <article className="restaurant-row" key={place.id}>
                    <div className="restaurant-heading">
                      <div>
                        <h3>{place.title}</h3>
                        {info?.cuisine && <p>{info.cuisine}</p>}
                      </div>
                      <button type="button" className="icon-btn icon-btn--plain" aria-label={`Edit ${place.title}`}
                        title="Edit restaurant" onClick={() => setEditor({ place })}><Pencil size={16} /></button>
                    </div>
                    {place.location?.address && <p className="restaurant-address">{place.location.address}</p>}
                    {place.description && <p className="restaurant-notes"><Linkified text={place.description} /></p>}
                    <div className="restaurant-actions">
                      <button type="button" className="restaurant-map-link" onClick={() => pinned ? showMap(place) : setEditor({ place })}>
                        <MapPin size={15} />{pinned ? 'Map' : 'Add pin'}
                      </button>
                      {link && <a href={link} rel="noopener noreferrer" target="_blank"><ExternalLink size={14} />Website</a>}
                      {place.startDate
                        ? <button type="button" className="restaurant-scheduled" onClick={() => setEditor({ place })}>
                          <CalendarCheck size={15} />{scheduledLabel(place.startDate)}
                        </button>
                        : <button type="button" className="btn btn--sm btn--tonal" onClick={() => setEditor({ place, reserve: true })}>
                          <CalendarPlus size={15} />Add reservation
                        </button>}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      {editor && <RestaurantEditor tripId={tripId} {...editor} onClose={region => {
        if (region !== undefined && filter !== null) setFilter(regionKey(region));
        if (params.has('edit')) setParams({}, { replace: true });
        setEditor(null);
      }} />}
    </main>
  );
}
