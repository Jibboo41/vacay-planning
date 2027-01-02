import type { Location } from '../core/models';
import { hasCoordinates } from '../core/timelineDetails';

interface SearchResult { display_name: string; lat: string; lon: string }

export async function findPlaces(query: string, signal: AbortSignal, limit = 5): Promise<Location[]> {
  const params = new URLSearchParams({ q: query, format: 'json', limit: String(limit) });
  const response = await fetch('https://nominatim.openstreetmap.org/search?' + params, { signal });
  if (!response.ok) throw new Error('Search failed');
  const results: SearchResult[] = await response.json();
  return results.map(result => ({
    name: '', address: result.display_name, latitude: parseFloat(result.lat), longitude: parseFloat(result.lon),
  })).filter(place => place.address && hasCoordinates({ location: place }));
}
