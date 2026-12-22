import { useMemo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Marker } from 'react-leaflet';
import L from 'leaflet';
import { itemIcons, itemColors } from './itineraryIcons';

interface Props {
  position: [number, number];
  title: string;
  type: keyof typeof itemIcons;
  imageUrl?: string;
  isCheckout?: boolean;
  children: ReactNode;
}

export default function MapItemMarker({ position, type, title, imageUrl, isCheckout, children }: Props) {
  // Leaflet owns the marker container. React renders the same symbols used on the timeline inside it.
  const { face, icon } = useMemo(() => {
    const face = document.createElement('div');
    face.className = 'map-item-pin';
    face.style.setProperty('--pin-color', isCheckout ? 'var(--sys-red)' : (itemColors[type] || itemColors.unknown));
    const icon = L.divIcon({ className: 'map-item-marker', html: face, iconSize: [40, 46], iconAnchor: [20, 45], popupAnchor: [0, -42] });
    return { face, icon };
  }, [type, isCheckout]);
  const Icon = itemIcons[type] ?? itemIcons.unknown;

  return <Marker position={position} icon={icon} title={title} alt={title}>
    {createPortal(<div className="map-item-pin__face">
      <span className="map-item-pin__symbol" aria-hidden="true"><Icon size={18} /></span>
      {imageUrl && <img key={imageUrl} className="map-item-pin__photo" src={imageUrl} alt="" referrerPolicy="no-referrer"
        decoding="async" draggable={false} onError={event => { event.currentTarget.hidden = true; }} />}
    </div>, face)}
    {children}
  </Marker>;
}
