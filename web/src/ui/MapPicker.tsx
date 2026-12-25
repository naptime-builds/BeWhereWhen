import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Site } from '../engine/types';
import { estimateSkyBrightness, type SkyEstimate } from '../engine/lightPollution';
import { lookupPlace, type PlaceInfo } from '../engine/place';
import { LAYER_LABELS, makeLayer, type LayerId } from './mapLayers';
import { Sheet } from './Sheet';
import { SkyBadge } from './SkyBadge';

export interface PickedPlace {
  lat: number;
  lon: number;
  elevation: number | null;
  tz: string | null;
  sky: SkyEstimate | null;
}

interface Props {
  start: { lat: number; lon: number };
  sites: Site[];
  onUse: (p: PickedPlace) => void;
  onClose: () => void;
}

const LAYER_KEY = 'bewherewhen:map-layer';
const skyCache = new Map<string, SkyEstimate>();

export function MapPicker({ start, sites, onUse, onClose }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const layerRef = useRef<L.Layer | null>(null);
  const [layer, setLayer] = useState<LayerId>(() => (localStorage.getItem(LAYER_KEY) as LayerId) || 'hybrid');
  const [point, setPoint] = useState(start);
  const [place, setPlace] = useState<PlaceInfo | null>(null);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [sky, setSky] = useState<SkyEstimate | null>(null);
  const [skyLoading, setSkyLoading] = useState(false);
  const [skyError, setSkyError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  // Create the map once.
  useEffect(() => {
    const map = L.map(el.current!, { zoomControl: false, worldCopyJump: true }).setView([start.lat, start.lon], 10);
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: true }).addTo(map);
    const icon = L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] });
    const marker = L.marker([start.lat, start.lon], { icon, draggable: true, autoPan: true }).addTo(map);
    marker.on('dragend', () => {
      const p = marker.getLatLng().wrap();
      setPoint({ lat: p.lat, lon: p.lng });
    });
    map.on('click', (e: L.LeafletMouseEvent) => {
      const p = e.latlng.wrap();
      marker.setLatLng(e.latlng);
      setPoint({ lat: p.lat, lon: p.lng });
    });
    for (const s of sites) {
      L.circleMarker([s.lat, s.lon], { radius: 6, color: '#121826', weight: 2, fillColor: '#fbb315', fillOpacity: 1 })
        .bindTooltip(s.name, { direction: 'top', offset: [0, -6] })
        .on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          marker.setLatLng([s.lat, s.lon]);
          setPoint({ lat: s.lat, lon: s.lon });
        })
        .addTo(map);
    }
    mapRef.current = map;
    markerRef.current = marker;
    // The sheet slides in; let Leaflet measure its final size.
    const t = setTimeout(() => map.invalidateSize(), 250);
    return () => {
      clearTimeout(t);
      map.remove();
    };
  }, []);

  // Swap base layers.
  useEffect(() => {
    const map = mapRef.current!;
    if (layerRef.current) map.removeLayer(layerRef.current);
    layerRef.current = makeLayer(layer).addTo(map);
    localStorage.setItem(LAYER_KEY, layer);
  }, [layer]);

  // Look up elevation, time zone and sky brightness for the chosen point.
  useEffect(() => {
    const ctrl = new AbortController();
    let live = true;
    setPlace(null);
    setPlaceError(null);
    setSkyError(null);
    const key = `${point.lat.toFixed(2)},${point.lon.toFixed(2)}`;
    const cached = skyCache.get(key);
    setSky(cached ?? null);
    setSkyLoading(!cached);
    const timer = setTimeout(() => {
      lookupPlace(point.lat, point.lon, ctrl.signal)
        .then((p) => live && setPlace(p))
        .catch(() => live && setPlaceError('Could not look up elevation and time zone (offline or service busy). Your phone\'s time zone will be used; check it before saving.'));
      if (!cached) {
        estimateSkyBrightness(point.lat, point.lon)
          .then((s) => {
            skyCache.set(key, s);
            if (live) setSky(s);
          })
          .catch(() => live && setSkyError('Light-pollution estimate needs a connection.'))
          .finally(() => live && setSkyLoading(false));
      }
    }, 500);
    return () => {
      live = false;
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [point.lat, point.lon]);

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const ll: L.LatLngTuple = [pos.coords.latitude, pos.coords.longitude];
        markerRef.current!.setLatLng(ll);
        mapRef.current!.setView(ll, Math.max(mapRef.current!.getZoom(), 12));
        setPoint({ lat: ll[0], lon: ll[1] });
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  };

  return (
    <Sheet title="Pick a spot" onClose={onClose}>
      <div class="map-shell">
        <div class="seg map-layers" role="group" aria-label="Map layer">
          {(Object.keys(LAYER_LABELS) as LayerId[]).map((id) => (
            <button class={layer === id ? 'on' : ''} onClick={() => setLayer(id)}>{LAYER_LABELS[id]}</button>
          ))}
        </div>
        <div ref={el} class="map" />
        <button class="map-locate" onClick={locate} aria-label="Go to my location" disabled={locating}>{locating ? '…' : '◎'}</button>
      </div>
      <section class="card map-info">
        <div class="map-coords">
          <b>{point.lat.toFixed(5)}°, {point.lon.toFixed(5)}°</b>
          <span>
            {place ? `${place.elevation ?? '?'} m · ${place.tz ?? 'time zone unknown'}` : placeError ?? 'Looking up elevation and time zone…'}
          </span>
        </div>
        <SkyBadge sky={sky} loading={skyLoading} error={skyError} />
        <p class="hint">Tap the map or drag the pin to where the camera will stand. Yellow dots are your saved sites.</p>
        <button class="primary wide" onClick={() => onUse({ ...point, elevation: place?.elevation ?? null, tz: place?.tz ?? null, sky })}>
          Use this spot
        </button>
      </section>
    </Sheet>
  );
}
