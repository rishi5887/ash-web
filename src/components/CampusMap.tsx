import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CAMPUS_LOCATIONS, getCategoryLabel, VTU_CAMPUS_CENTER } from '../constants/campus';
import type { ComplaintSummary, Coordinates } from '../types';

interface CampusMapProps {
  summaries: ComplaintSummary[];
  heightClass?: string;
  selectedLocation?: string;
  onSelectPreset?: (name: string, coords: Coordinates) => void;
}

function getMarkerColor(status: string, severity?: string): string {
  if (status === 'Resolved') return '#16a34a';
  if (severity === 'Critical') return '#dc2626';
  if (status === 'Awaiting Verification') return '#7c3aed';
  if (status === 'In Progress' || severity === 'High') return '#d97706';
  return '#0f172a';
}

export function CampusMap({
  summaries,
  heightClass = 'h-[420px]',
  selectedLocation,
  onSelectPreset,
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [VTU_CAMPUS_CENTER.lat, VTU_CAMPUS_CENTER.lng],
      zoom: 17,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // Render campus building anchor points for context
    for (const preset of CAMPUS_LOCATIONS) {
      const isSelected = selectedLocation === preset.name;
      const circle = L.circleMarker([preset.coords.lat, preset.coords.lng], {
        radius: isSelected ? 7 : 5,
        color: isSelected ? '#0f172a' : '#64748b',
        fillColor: isSelected ? '#0f172a' : '#ffffff',
        fillOpacity: 1,
        weight: isSelected ? 2 : 1.5,
      });

      const popupEl = document.createElement('div');
      popupEl.style.fontFamily = 'var(--font-sans)';
      const titleEl = document.createElement('p');
      titleEl.textContent = preset.name;
      titleEl.style.fontWeight = '600';
      titleEl.style.fontSize = '12px';
      titleEl.style.margin = '0 0 2px';
      popupEl.appendChild(titleEl);

      const zoneEl = document.createElement('p');
      zoneEl.textContent = `${preset.shortCode} · ${preset.zone}`;
      zoneEl.style.fontSize = '11px';
      zoneEl.style.color = '#64748b';
      zoneEl.style.margin = '0';
      popupEl.appendChild(zoneEl);

      circle.bindPopup(popupEl);
      if (onSelectPreset) {
        circle.on('click', () => onSelectPreset(preset.name, preset.coords));
      }
      circle.addTo(group);
    }

    // Render live complaint summary heat circles and markers
    for (const item of summaries) {
      if (!item.locationCoords) continue;
      const color = getMarkerColor(item.status, item.severity);
      const weightRadius = 18 + Math.min(28, (item.upvoteCount ?? 0) * 6 + (item.priorityScore ?? 30) * 0.15);

      if (item.status !== 'Resolved') {
        L.circle([item.locationCoords.lat, item.locationCoords.lng], {
          radius: weightRadius,
          color,
          fillColor: color,
          fillOpacity: 0.14,
          weight: 0,
        }).addTo(group);
      }

      const marker = L.circleMarker([item.locationCoords.lat, item.locationCoords.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      });

      const popup = document.createElement('div');
      popup.style.minWidth = '190px';
      popup.style.fontFamily = 'var(--font-sans)';

      const idEl = document.createElement('p');
      idEl.textContent = `${item.complaintId} · ${item.status}`;
      idEl.style.fontSize = '11px';
      idEl.style.fontWeight = '600';
      idEl.style.color = color;
      idEl.style.margin = '0 0 4px';
      popup.appendChild(idEl);

      const tEl = document.createElement('p');
      tEl.textContent = item.title;
      tEl.style.fontSize = '12px';
      tEl.style.fontWeight = '600';
      tEl.style.color = '#0f172a';
      tEl.style.margin = '0 0 4px';
      popup.appendChild(tEl);

      const metaEl = document.createElement('p');
      metaEl.textContent = `${item.location} · ${getCategoryLabel(item.category)}`;
      metaEl.style.fontSize = '11px';
      metaEl.style.color = '#475569';
      metaEl.style.margin = '0';
      popup.appendChild(metaEl);

      if ((item.upvoteCount ?? 0) > 0) {
        const upEl = document.createElement('p');
        upEl.textContent = `${item.upvoteCount} student confirmation(s)`;
        upEl.style.fontSize = '11px';
        upEl.style.color = '#0f172a';
        upEl.style.margin = '4px 0 0';
        popup.appendChild(upEl);
      }

      marker.bindPopup(popup);
      marker.addTo(group);
    }
  }, [summaries, selectedLocation, onSelectPreset]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="px-4 py-2.5 border-t border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
        <span>Critical: Red ring</span>
        <span aria-hidden="true">·</span>
        <span>In Progress / High: Amber ring</span>
        <span aria-hidden="true">·</span>
        <span>Awaiting Verification: Violet ring</span>
        <span aria-hidden="true">·</span>
        <span>Resolved: Green ring</span>
      </div>
    </div>
  );
}

interface LocationPinPickerProps {
  coords: Coordinates;
  onChange: (coords: Coordinates) => void;
}

export function LocationPinPicker({ coords, onChange }: LocationPinPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 17,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.circleMarker([coords.lat, coords.lng], {
      radius: 9,
      color: '#ffffff',
      weight: 2.5,
      fillColor: '#dc2626',
      fillOpacity: 1,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onChange({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    });

    markerRef.current = marker;
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLatLng([coords.lat, coords.lng]);
    }
    if (mapRef.current) {
      mapRef.current.panTo([coords.lat, coords.lng], { animate: true });
    }
  }, [coords.lat, coords.lng]);

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
      <div ref={containerRef} className="w-full h-56" />
      <div className="px-3 py-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
        <span>Click anywhere on the campus map to move the issue pin.</span>
        <span className="font-mono tabular-nums text-slate-700">
          {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
        </span>
      </div>
    </div>
  );
}
