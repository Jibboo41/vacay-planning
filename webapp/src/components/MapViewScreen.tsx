import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Location } from '../core/models';
import { currentRestaurantIdeas, useTripStore } from '../store/useTripStore';
import { restaurantPins } from '../core/restaurants';
import { MapContainer, TileLayer, Popup, Polyline, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Loader, X, RefreshCw, ArrowRight, MapPin, Maximize, Layers, ChevronDown, ChevronUp, Check } from 'lucide-react';
import MapItemMarker from './MapItemMarker';
import { itemColors } from './itineraryIcons';
import { hasCoordinates, formatTimelineDayLabel, timelineDayKey as getDayKey, type TimelineEntry } from '../core/timelineDetails';

const DAY_PALETTE = ['var(--sys-blue)', 'var(--sys-green)', 'var(--sys-orange)', 'var(--sys-purple)', '#FF6B6B', 'var(--sys-cyan)'];

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function mapsUrl(lat: number, lng: number, name: string) {
  return isIOS()
    ? `maps://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(name)}`
    : `https://maps.google.com/?q=${encodeURIComponent(name)}&ll=${lat},${lng}`;
}



interface RouteSegment {
  type: 'driving' | 'flight';
  coords: [number, number][];
}

interface DayRoute {
  dayKey: string;
  color: string;
  segments: RouteSegment[];
  distance: number; 
}

async function fetchOSRMRoute(stops: any[], signal?: AbortSignal): Promise<[number, number][]> {
  const waypoints = stops
    .map(s => `${s.location.longitude!},${s.location.latitude!}`)
    .join(';');
  const url =
    `https://router.project-osrm.org/route/v1/driving/${waypoints}` +
    `?overview=full&geometries=geojson&continue_straight=false`;
  const res = await fetch(url, { signal });
  const data = await res.json();
  if (data.code !== 'Ok' || !data.routes?.[0]) throw new Error('OSRM no route');
  return (data.routes[0].geometry.coordinates as [number, number][]).map(
    ([lng, lat]) => [lat, lng]
  );
}


function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap();
  const { focusedLocation, setFocusedLocation } = useTripStore();
  const hasInitialFit = useRef(false);

  useEffect(() => {
    // A navigation request takes precedence over fitting the trip. Apply it once
    // without leaving a zoom callback running if the user immediately goes back.
    if (focusedLocation) {
      hasInitialFit.current = true;
      map.setView([focusedLocation.lat, focusedLocation.lng], 15, { animate: false });
      setFocusedLocation(null);
      return;
    }
    if (hasInitialFit.current || !positions.length) return;
    hasInitialFit.current = true;
    if (positions.length === 1) {
      map.setView(positions[0], 12, { animate: false });
    } else {
      map.fitBounds(L.latLngBounds(positions), {
        paddingTopLeft: [32, 132],
        paddingBottomRight: [32, 72],
        maxZoom: 15,
        animate: false,
      });
    }
  }, [positions, map, focusedLocation, setFocusedLocation]);
  return null;
}

/**
 * Forces Leaflet to recalibrate its size/center when the container dimensions change.
 * Vital for split-screen layouts where the pane width is dynamic.
 */
function ResizeHandler() {
  const map = useMap();
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    if (!map) return;

    const handleResize = () => {
      // Use requestAnimationFrame to ensure the browser has finished layout
      requestAnimationFrame(() => {
        if (!isMounted.current) return;
        
        try {
          // Robust safety check: ensure map is initialized, has a container, and is not in the middle of being destroyed
          const container = map.getContainer();
          const isLoaded = (map as any)._loaded;
          const hasPanes = (map as any)._panes;

          if (isLoaded && hasPanes && container && container.offsetWidth > 0) {
            map.invalidateSize({ animate: false });
          }
        } catch (e) {
          // Silently handle any edge cases where Leaflet's internal state is inconsistent
          console.warn('Map resize suppressed due to inconsistent state:', e);
        }
      });
    };

    const container = map.getContainer();
    const observer = new ResizeObserver(handleResize);
    
    if (container) {
      observer.observe(container);
    }

    return () => {
      observer.disconnect();
    };
  }, [map]);
  return null;
}

export default function MapViewScreen() {
  const { currentTripId, items, activeFilters, hiddenDayFilters, toggleDayFilter, showAllDays, showAllFilters, setFocusedLocation } = useTripStore();
  // Keep the temporary search result out of the trip's route and distance calculations.
  const lookup: { tripId: string; itemId: string; location: Location } | undefined = useLocation().state?.lookup;
  const matchedItem = lookup && lookup.tripId === currentTripId && hasCoordinates(lookup)
    ? items.find(item => item.id === lookup.itemId && !hasCoordinates(item) && activeFilters.includes(item.type))
    : undefined;
  const [legendOpen, setLegendOpen] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const ideas = useTripStore(currentRestaurantIdeas);
  const pins = useMemo(() => restaurantPins(ideas, items, activeFilters), [ideas, items, activeFilters]);
  const hasLocations = items.some(hasCoordinates) || ideas.some(hasCoordinates);

  const mappable = useMemo(() => {
    const list: (TimelineEntry & { _isFlightTakeoff?: boolean })[] = [];
    items.forEach(item => {
      if (!hasCoordinates(item)) return;
      if (!activeFilters.includes(item.type)) return;

      const startKey = getDayKey(item.startDate);
      if (!hiddenDayFilters.includes(startKey)) {
        list.push({ ...item, _renderDate: item.startDate });
      }

      if (item.endDate && (item.type === 'hotel' || item.type === 'rental-car')) {
        const endKey = getDayKey(item.endDate);
        if (endKey !== startKey && !hiddenDayFilters.includes(endKey)) {
          list.push({ ...item, _renderDate: item.endDate, _isCheckout: true });
        }
      }
    });

    // Synchronize sorting with TimelineScreen: Day -> sortOrder -> Time
    const sorted = list.sort((a, b) => {
      const dayA = getDayKey(a._renderDate), dayB = getDayKey(b._renderDate);
      if (dayA !== dayB) return dayA.localeCompare(dayB);
      
      const aOrder = a._isCheckout ? (a.endSortOrder ?? a.sortOrder ?? 0) : (a.sortOrder ?? 0);
      const bOrder = b._isCheckout ? (b.endSortOrder ?? b.sortOrder ?? 0) : (b.sortOrder ?? 0);
      
      if (aOrder !== bOrder) return aOrder - bOrder;
      return a._renderDate.localeCompare(b._renderDate);
    });

    // ─── Special Logic for Flights: Discover Landing Point ──────────────────
    // Only flag if it's the LAST flight in a sequence
    sorted.forEach((item, idx) => {
      if (item.type === 'flight') {
        const next = sorted[idx + 1];
        if (!next || next.type !== 'flight') {
          item._isFlightTakeoff = true;
        }
      }
    });

    return sorted;
  }, [items, activeFilters, hiddenDayFilters]);


  const [dayRoutes, setDayRoutes] = useState<DayRoute[]>([]);
  const [routeStatus, setRouteStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const routeCache = useRef<Map<string, RouteSegment[]>>(new Map());
  const [flightLandings, setFlightLandings] = useState<Record<string, { lat: number, lng: number, name: string }>>({});
  const [refreshTick, setRefreshTick] = useState(0);

  const handleRefresh = () => {
    routeCache.current.clear();
    setFlightLandings({});
    setRefreshTick(prev => prev + 1);
  };

  // ─── Geocode Landing Airports ─────────────────────────────────────────────
  useEffect(() => {
    const flights = items.filter(i => i.type === 'flight' && hasCoordinates(i));
    if (flights.length === 0) return;

    const parseAndGeocode = async () => {
      const { addDebugLog } = useTripStore.getState();
      const newLandings: Record<string, { lat: number, lng: number, name: string }> = { ...flightLandings };
      let changed = false;

      for (const f of flights) {
        if (newLandings[f.id]) continue;

        // Simple regex for IATA codes or "to [City]"
        const title = f.title + " " + (f.description || "");
        // Match "to JFK", "to London", "to San Francisco", etc.
        const match = title.match(/to\s+([A-Z]{3}|[A-Za-z\s]+)/i);
        const query = match ? match[1].trim() : null;

        if (query) {
          try {
            // If it looks like an IATA code (3 upper chars), prioritize that
            const isIATA = query.length === 3 && query === query.toUpperCase();
            // Extract the target city and clean it for query
            const cityQuery = query.split(',')[0].trim();
            const refinedQuery = isIATA ? `${query} Airport` : `${query} International Airport ${cityQuery}`;
            
            addDebugLog('Directions', `Nominatim Query: ${refinedQuery}`);
            const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(refinedQuery)}&format=json&limit=1&countrycodes=us`);
            const data = await res.json();
            
            if (data?.[0]) {
              addDebugLog('Directions', `Nominatim Result: ${data[0].display_name}`);
              newLandings[f.id] = { 
                lat: parseFloat(data[0].lat), 
                lng: parseFloat(data[0].lon),
                name: data[0].display_name.split(',')[0]
              };
              changed = true;
            }
          } catch (e) {}
        }
      }
      if (changed) setFlightLandings(newLandings);
    };

    parseAndGeocode();
  }, [items, refreshTick]);

  const allPositions: [number, number][] = useMemo(() => {
    const pos: [number, number][] = mappable.map(i => [i.location.latitude!, i.location.longitude!]);
    // Ideas participate in map bounds only. They have no day or route order.
    for (const pin of pins) pos.push([pin.location.latitude!, pin.location.longitude!]);
    if (matchedItem && lookup) pos.push([lookup.location.latitude!, lookup.location.longitude!]);
    // Add flight landing points to bounds only if the parent flight is visible
    Object.entries(flightLandings).forEach(([id, l]) => {
      if (mappable.some(m => m.id === id)) {
        pos.push([l.lat, l.lng]);
      }
    });
    return pos;
  }, [mappable, flightLandings, pins, matchedItem, lookup]);

  const center = allPositions[0];
  const markers: TimelineEntry[] = matchedItem && lookup
    ? [...mappable, { ...matchedItem, location: lookup.location, _renderDate: matchedItem.startDate }]
    : mappable;

  const byDayMap = useMemo(() => {
    const map = new Map<string, typeof mappable>();
    for (const item of mappable) {
      const key = getDayKey(item._renderDate);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    }
    return map;
  }, [mappable]);

  const dayKeys = useMemo(() => [...byDayMap.keys()].sort(), [byDayMap]);

  const allTripDayKeys = useMemo(() => {
    const keys = new Set<string>();
    items.forEach(item => {
      if (!hasCoordinates(item) || !activeFilters.includes(item.type)) return;
      keys.add(getDayKey(item.startDate));
      if (item.endDate && (item.type === 'hotel' || item.type === 'rental-car')) {
        keys.add(getDayKey(item.endDate));
      }
    });
    return [...keys].sort();
  }, [items, activeFilters]);

  useEffect(() => {
    if (mappable.length < 2) {
      setDayRoutes([]);
      setRouteStatus('done');
      return;
    }
    
    let isMounted = true;
    const { addDebugLog } = useTripStore.getState();
    setRouteStatus('loading');

    const fetchAllRoutes = async () => {
      try {
        const results: DayRoute[] = [];
        const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

        // Process days sequentially with a small delay between days to be polite to the OSRM server
        // and avoid triggering rate limits (429 errors).
        for (let i = 0; i < dayKeys.length; i++) {
          if (!isMounted) break;
          const key = dayKeys[i];
          const baseStops = byDayMap.get(key) || [];
          const colorIdx = allTripDayKeys.indexOf(key);
          const color = DAY_PALETTE[colorIdx !== -1 ? (colorIdx % DAY_PALETTE.length) : (i % DAY_PALETTE.length)];

          // ─── Phase 60: Hotel-Origin Routing Logic ─────────────────────────────
          // Find if there's an active stay (hotel/rental) that covers this day.
          const activeStay = items.find(item => {
            if (item.type !== 'hotel' && item.type !== 'rental-car') return false;
            if (!hasCoordinates(item) || !activeFilters.includes(item.type)) return false;
            const startK = getDayKey(item.startDate);
            const endK = item.endDate ? getDayKey(item.endDate) : startK;
            return key >= startK && key <= endK;
          });

          let stops = [...baseStops];
          if (activeStay) {
            const startK = getDayKey(activeStay.startDate);
            const endK = activeStay.endDate ? getDayKey(activeStay.endDate) : startK;
            
            const isCheckinDay = key === startK;
            const isCheckoutDay = key === endK;

            // Prepend stay if it's NOT the check-in day (meaning we started the day there)
            // and the first stop isn't already this stay.
            if (!isCheckinDay && stops[0]?.id !== activeStay.id) {
              stops = [{ ...activeStay, _renderDate: key }, ...stops];
            }
            // Append stay if it's NOT the checkout day (meaning we sleep there tonight)
            // and the last stop isn't already this stay.
            if (!isCheckoutDay && stops[stops.length - 1]?.id !== activeStay.id) {
              stops.push({ ...activeStay, _renderDate: key });
            }
          }
          // ──────────────────────────────────────────────────────────────────────

          const cacheKey = stops.map(s => {
            const landing = s.type === 'flight' ? flightLandings[s.id] : null;
            const lKey = landing ? `-${landing.lat.toFixed(4)}-${landing.lng.toFixed(4)}` : '';
            return `${s.id}-${s.location.latitude?.toFixed(4)}-${s.location.longitude?.toFixed(4)}${lKey}`;
          }).join('|');
          
          if (routeCache.current.has(cacheKey)) {
            results.push({ dayKey: key, color, segments: routeCache.current.get(cacheKey)!, distance: 0 });
            continue;
          }

          // Small delay before each "new" routing calculation to reduce concurrency
          if (i > 0) await sleep(400);

          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 12000); // Increased timeout

            addDebugLog('Directions', `Calculating Day: ${key}`, { stops: stops.length });
            
            const segments: RouteSegment[] = [];
            for (let j = 0; j < stops.length; j++) {
              const start = stops[j];
              const next = stops[j+1];
              
              if (start.type === 'flight') {
                const startPos: [number, number] = [start.location.latitude!, start.location.longitude!];
                
                if (start._isFlightTakeoff && flightLandings[start.id]) {
                  const landing = flightLandings[start.id];
                  segments.push({ type: 'flight', coords: [startPos, [landing.lat, landing.lng]] });
                  
                  if (next) {
                    try {
                      // Transition route
                      const transitionCoords = await fetchOSRMRoute([
                        { location: { latitude: landing.lat, longitude: landing.lng } },
                        next
                      ], controller.signal);
                      segments.push({ type: 'driving', coords: transitionCoords });
                    } catch (e) {
                      segments.push({ type: 'driving', coords: [[landing.lat, landing.lng], [next.location.latitude!, next.location.longitude!]] });
                    }
                  }
                } else if (next) {
                  segments.push({ type: 'flight', coords: [startPos, [next.location.latitude!, next.location.longitude!]] });
                }
              } else if (next) {
                // Normal driving segment with internal retry
                let drivingCoords: [number, number][] | null = null;
                let lastErr = '';

                for (let attempt = 1; attempt <= 2; attempt++) {
                  try {
                    drivingCoords = await fetchOSRMRoute([start, next], controller.signal);
                    break;
                  } catch (e: any) {
                    lastErr = e.message;
                    if (attempt < 2) await sleep(500);
                  }
                }

                if (drivingCoords && drivingCoords.length >= 2) {
                  segments.push({ type: 'driving', coords: drivingCoords });
                } else {
                  addDebugLog('Directions', `Fallback to straight line: ${start.title} -> ${next.title} (${lastErr})`);
                  segments.push({ type: 'driving', coords: [[start.location.latitude!, start.location.longitude!], [next.location.latitude!, next.location.longitude!]] });
                }
              }
            }
            
            clearTimeout(timeoutId);
            routeCache.current.set(cacheKey, segments);
            results.push({ dayKey: key, color, segments, distance: 0 });
          } catch (err: any) {
            addDebugLog('Directions', `Day ${key} failed: ${err.message}`);
            results.push({ dayKey: key, color, segments: [], distance: 0 });
          }
        }

        if (isMounted) {
          setDayRoutes(results);
          setRouteStatus('done');
        }
      } catch (err: any) {
        if (isMounted) setRouteStatus('error');
      }
    };

    fetchAllRoutes();

    return () => { isMounted = false; };
  }, [dayKeys, byDayMap, mappable.length, allTripDayKeys, flightLandings, items, activeFilters, refreshTick]);

  const crossDayLines: [number, number][][] = [];
  for (let i = 0; i < dayKeys.length - 1; i++) {
    const dayI = byDayMap.get(dayKeys[i]);
    const dayNext = byDayMap.get(dayKeys[i + 1]);
    if (dayI && dayNext) {
      const lastOfDay = dayI.at(-1);
      const firstOfNext = dayNext.at(0);
      if (lastOfDay && firstOfNext) {
        crossDayLines.push([
          [lastOfDay.location.latitude!, lastOfDay.location.longitude!],
          [firstOfNext.location.latitude!, firstOfNext.location.longitude!],
        ]);
      }
    }
  }

  return (
    <div className="map-screen">
      <div className="screen-header map-screen__header">
        <div className="screen-header__titles">
          <h1 className="page-title">Destinations</h1>
          {center && <p className="page-subtitle">
            {mappable.length > 0 && <>{mappable.length} stop{mappable.length !== 1 ? 's' : ''} · {dayKeys.length} day{dayKeys.length !== 1 ? 's' : ''}</>}
            {pins.length > 0 && <>{mappable.length > 0 && ' · '}{pins.length} dining idea{pins.length !== 1 ? 's' : ''}</>}
            {matchedItem && <>{(mappable.length > 0 || pins.length > 0) && ' · '}Address match</>}
          </p>}
        </div>
        {center && <div className="screen-header__actions">
          <button className="icon-btn icon-btn--plain" aria-label="Fit all visible stops" title="Fit all visible stops"
            onClick={() => { setFocusedLocation(null); setFitRequest(value => value + 1); }}>
            <Maximize size={18} />
          </button>
          {mappable.length > 1 && <button
            className="icon-btn icon-btn--plain"
            onClick={handleRefresh}
            disabled={routeStatus === 'loading'}
            aria-label="Recalculate routes"
            title="Recalculate routes"
          >
            <RefreshCw size={17} className={routeStatus === 'loading' ? 'spinning' : ''} />
          </button>}
        </div>}
      </div>

      {!center ? (
        <div className="empty-state map-empty">
          <MapPin size={30} />
          <h2 className="empty-state__title">{hasLocations ? 'All stops are hidden' : 'No places pinned yet'}</h2>
          {hasLocations ?
            <button className="btn btn--tonal" onClick={() => {
              showAllDays();
              if (!allTripDayKeys.length) showAllFilters();
            }}>{allTripDayKeys.length ? 'Show all days' : 'Show all stops'}</button> :
            <p className="empty-state__text">Choose a location for a timeline item or pin a restaurant idea to see it here.</p>}
        </div>
      ) : (
      <MapContainer
        center={center}
        zoom={10}
        style={{ flex: 1, width: '100%' }}
        zoomControl={false}
      >
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
          attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a> and contributors'
          maxZoom={19}
        />

        <FitBounds key={fitRequest} positions={allPositions} />
        <ResizeHandler />

        {dayRoutes.map(route =>
          route.segments.map((seg, sIdx) => (
            <Polyline
              key={`${route.dayKey}-${sIdx}`}
              positions={seg.coords}
              pathOptions={{
                color:   route.color,
                weight:  6,
                opacity: seg.type === 'flight' ? 0.7 : 0.9,
                dashArray: seg.type === 'flight' ? '12, 12' : undefined,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          ))
        )}

        {crossDayLines.map((line, i) => (
          <Polyline
            key={`cross-${i}`}
            positions={line}
            pathOptions={{
              color:     'rgba(180, 180, 200, 0.4)',
              weight:    3,
              dashArray: '8, 8',
              lineCap:   'round',
            }}
          />
        ))}

        {pins.map(place => (
          <MapItemMarker key={place.id} type="food" title={place.title} imageUrl={place.imageUrl}
            position={[place.location.latitude!, place.location.longitude!]}>
            <Popup className="custom-popup">
              <div className="map-popup">
                <p className="map-popup__kicker" style={{ color: itemColors.food, paddingRight: 16 }}>
                  Idea{place.foodDetails?.region && ` · ${place.foodDetails.region}`}
                </p>
                <p className="map-popup__title">{place.title}</p>
                {place.location.address && <p className="map-popup__address">{place.location.address}</p>}
                <Link className="btn btn--tonal btn--sm map-popup__action" to={`/restaurants?edit=${encodeURIComponent(place.id)}`}>Edit or add reservation</Link>
                <a href={mapsUrl(place.location.latitude!, place.location.longitude!, place.title)}
                  target="_blank" rel="noopener noreferrer" className="btn btn--primary btn--sm map-popup__action">
                  {isIOS() ? ' Maps' : 'Google Maps'} <ArrowRight size={14} />
                </a>
              </div>
            </Popup>
          </MapItemMarker>
        ))}

        {markers.map(item => (
          <MapItemMarker
            key={`${item.id}-${item._isCheckout ? 'out' : 'base'}`}
            position={[item.location.latitude!, item.location.longitude!]}
            type={item.type} imageUrl={item.imageUrl} isCheckout={item._isCheckout}
            title={item.title}
          >
            <Popup className="custom-popup">
              <div className="map-popup">
                <p className="map-popup__kicker" style={{ color: itemColors[item.type] || 'var(--sys-blue)' }}>
                  {item.id === matchedItem?.id ? 'Address match · OpenStreetMap' : formatTimelineDayLabel(getDayKey(item._renderDate))}
                  {item._isCheckout && (item.type === 'hotel' ? ' · Check-out' : ' · Return')}
                </p>
                <p className="map-popup__title">
                  {item.title}
                </p>
                {item.location.address && (
                  <p className="map-popup__address">
                    {item.location.address}
                  </p>
                )}
                <a
                  href={mapsUrl(item.location.latitude!, item.location.longitude!, item.title)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary btn--sm btn--block map-popup__action"
                >
                  <span>{isIOS() ? ' Maps' : 'Google Maps'}</span>
                   <ArrowRight size={14} />
                </a>
              </div>
            </Popup>
          </MapItemMarker>
        ))}

        {/* Flight Landing Markers */}
        {Object.entries(flightLandings)
          .filter(([id]) => mappable.some(m => m.id === id)) // Only show if parent flight is visible
          .map(([id, landing]) => {
          return (
            <MapItemMarker key={`landing-${id}`} position={[landing.lat, landing.lng]} type="landing" title={landing.name}>
              <Popup className="custom-popup">
                <div className="map-popup">
                  <p className="map-popup__kicker">
                    Destination
                  </p>
                  <p className="map-popup__title">
                    {landing.name}
                  </p>
                  <a
                    href={mapsUrl(landing.lat, landing.lng, landing.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn--primary btn--sm btn--block map-popup__action"
                  >
                    Open in Maps
                  </a>
                </div>
              </Popup>
            </MapItemMarker>
          );
        })}
      </MapContainer>
      )}

      {routeStatus === 'loading' && (
        <div className="map-toast" role="status">
          <Loader size={18} className="spinning" />
          <span>Calculating routes…</span>
        </div>
      )}

      {routeStatus === 'error' && (
        <div className="map-toast map-toast--danger" role="alert">
          <button aria-label="Dismiss route error" onClick={() => setRouteStatus('done')}><X size={18} /></button>
          <span>Couldn’t load routes. Try refreshing the map.</span>
        </div>
      )}

      {center && allTripDayKeys.length > 1 && (
        <div className="map-legend">
          <button type="button" className="map-legend__title" onClick={() => setLegendOpen(!legendOpen)} aria-expanded={legendOpen}>
            <Layers size={16} />
            {dayKeys.length === allTripDayKeys.length ? 'Map days' : `${dayKeys.length} of ${allTripDayKeys.length} days`}
            {legendOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
          {legendOpen && <div className="map-legend__list">
            {dayKeys.length < allTripDayKeys.length && <button className="btn btn--ghost btn--sm" onClick={showAllDays}>Show all days</button>}
            {allTripDayKeys.map((key, i) => {
              const isHidden = hiddenDayFilters.includes(key);
              return (
                <button type="button" key={key} onClick={() => toggleDayFilter(key)} aria-pressed={!isHidden}
                  className={`map-legend__day${isHidden ? ' map-legend__day--hidden' : ''}`}>
                  <span className="map-legend__swatch" style={{ background: DAY_PALETTE[i % DAY_PALETTE.length] }} />
                  <span>{formatTimelineDayLabel(key)}</span>
                  {!isHidden && <Check size={14} />}
                </button>
              );
            })}
            <div className="map-legend__note"><span className="map-legend__dash" />Between days</div>
          </div>}
        </div>
      )}
    </div>
  );
}
