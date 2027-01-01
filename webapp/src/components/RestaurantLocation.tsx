import { useEffect, useRef, useState } from 'react';
import { Check, MapPin, Search } from 'lucide-react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import type { Location } from '../core/models';
import { hasCoordinates } from '../core/timelineDetails';

interface SearchResult { display_name: string; lat: string; lon: string }

async function findPlaces(query: string, signal: AbortSignal): Promise<Location[]> {
  const params = new URLSearchParams({ q: query, format: 'json', limit: '5' });
  const response = await fetch('https://nominatim.openstreetmap.org/search?' + params, { signal });
  if (!response.ok) throw new Error('Search failed');
  const results: SearchResult[] = await response.json();
  return results.map(result => ({
    name: '', address: result.display_name, latitude: Number(result.lat), longitude: Number(result.lon),
  })).filter(place => place.address && hasCoordinates({ location: place }));
}

const marker = L.divIcon({ className: 'restaurant-pin', iconSize: [20, 20] });

function ChoosePoint({ place, onChange }: { place: Location; onChange: (location: Location) => void }) {
  useMapEvents({
    click: ({ latlng }) => onChange({ ...place, latitude: latlng.lat, longitude: latlng.lng }),
  });
  return hasCoordinates({ location: place })
    ? <Marker position={[place.latitude!, place.longitude!]} icon={marker} interactive={false} /> : null;
}

interface Props {
  name: string;
  region: string;
  place: Location;
  onChange: (location: Location) => void;
  center?: Location;
}

export default function RestaurantLocation({ name, region, place, onChange, center }: Props) {
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<{ query: string; matches: Location[]; message?: string }>();
  const [showMap, setShowMap] = useState(false);
  const request = useRef<AbortController | null>(null);
  const pinned = hasCoordinates({ location: place });
  const origin = pinned ? place : center;
  const query = place.address.trim() || [name.trim(), region.trim()].filter(Boolean).join(', ');
  const matches = result?.query === query ? result.matches : [];

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    return () => controller.abort();
  }, [query]);

  async function search() {
    if (!query || searching || !request.current) return;
    const { signal } = request.current;
    setSearching(true);
    setResult(undefined);
    setShowMap(false);
    try {
      const results = await findPlaces(query, signal);
      if (signal.aborted) return;
      setResult({ query, matches: results, message: results.length ? undefined : 'No results. Try a street address or place the pin yourself.' });
    } catch {
      if (!signal.aborted) setResult({ query, matches: [], message: 'Search is unavailable. Try again or place the pin yourself.' });
    } finally {
      setSearching(false);
    }
  }

  function choose(location: Location) {
    setResult(undefined);
    onChange(location);
  }

  return (
    <div className="edit-field-group restaurant-location">
      <label className="edit-field-label" htmlFor="restaurant-address">Address or place</label>
      <div className="restaurant-search">
        <input id="restaurant-address" className="edit-field-input" value={place.address}
          placeholder="Optional street address"
          onChange={event => choose({ ...place, address: event.target.value, latitude: null, longitude: null })}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void search(); } }} />
        <button type="button" className="btn btn--tonal" disabled={!query || searching} onClick={search}>
          <Search size={16} />{searching ? 'Finding…' : 'Find'}
        </button>
      </div>
      <div className="restaurant-pin-options">
        {pinned ? <span><Check size={15} />Pinned on map</span> :
          <span>{place.address.trim() ? 'Select a match or drop a pin to show it on the map.' : 'Find by name and region, or drop a pin.'}</span>}
        <button type="button" disabled={searching} onClick={() => { setResult(undefined); setShowMap(!showMap); }} aria-expanded={showMap}>
          <MapPin size={14} />{showMap ? 'Hide map' : pinned ? 'Adjust pin' : 'Drop pin'}
        </button>
      </div>
      {result?.query === query && result.message && <p className="field-hint" role="status">{result.message}</p>}
      {matches.length > 0 && <div className="restaurant-matches">
        {matches.map((match, index) => <button type="button" key={index} onClick={() => choose(match)}>
          <MapPin size={16} />{match.address}
        </button>)}
        <small>Search by © OpenStreetMap contributors</small>
      </div>}
      {showMap && <>
        <p className="field-hint">Tap the restaurant’s location to place or move its pin.</p>
        <MapContainer className="restaurant-map" center={origin ? [origin.latitude!, origin.longitude!] : [25, 0]}
          zoom={pinned ? 16 : origin ? 12 : 1} scrollWheelZoom={false}>
          <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
            attribution="Tiles © Esri" maxZoom={19} />
          <ChoosePoint place={place} onChange={choose} />
        </MapContainer>
      </>}
    </div>
  );
}
