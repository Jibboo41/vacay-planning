import { BedDouble, CalendarClock, Car, MapPin, MountainSnow, Plane, PlaneLanding, StickyNote, TrainFront, Utensils, type LucideIcon } from 'lucide-react';
import type { ItineraryItem } from '../core/models';

export const itemIcons: Record<ItineraryItem['type'] | 'landing', LucideIcon> = {
  flight: Plane, landing: PlaneLanding, hotel: BedDouble, activity: MapPin,
  hike: MountainSnow, hiking: MountainSnow, 'rental-car': Car, transit: TrainFront,
  food: Utensils, note: StickyNote, unknown: CalendarClock,
};

export const itemColors: Record<keyof typeof itemIcons, string> = {
  flight: 'var(--accent-on-soft)', landing: 'var(--accent-on-soft)', hotel: 'var(--sys-orange)',
  activity: 'var(--sys-cyan)', hiking: 'var(--sys-green)', hike: 'var(--sys-green)',
  transit: 'var(--sys-indigo)', food: 'var(--sys-purple)', note: 'var(--sys-label-secondary)',
  unknown: 'var(--sys-label-secondary)', 'rental-car': 'var(--sys-cyan)',
};
