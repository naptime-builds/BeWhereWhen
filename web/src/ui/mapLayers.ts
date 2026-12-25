import L from 'leaflet';
import { NIGHT_LIGHTS_TILES } from '../engine/lightPollution';

export type LayerId = 'terrain' | 'satellite' | 'hybrid' | 'night';

export const LAYER_LABELS: Record<LayerId, string> = {
  terrain: 'Terrain',
  satellite: 'Satellite',
  hybrid: 'Hybrid',
  night: 'Night lights',
};

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const ESRI_ATTR = 'Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community';

const labels = () =>
  L.tileLayer(`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, {
    maxZoom: 19,
    maxNativeZoom: 18,
    attribution: 'Labels © Esri',
  });

/** Builds the tile layers for one base map. */
export function makeLayer(id: LayerId): L.Layer {
  switch (id) {
    case 'terrain':
      return L.tileLayer('https://tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        attribution: 'Map data © OpenStreetMap contributors, SRTM · Style © OpenTopoMap (CC-BY-SA)',
      });
    case 'satellite':
      return L.tileLayer(`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, maxNativeZoom: 18, attribution: ESRI_ATTR });
    case 'hybrid':
      return L.layerGroup([
        L.tileLayer(`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, maxNativeZoom: 18, attribution: ESRI_ATTR }),
        L.tileLayer(`${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, maxNativeZoom: 18 }),
        labels(),
      ]);
    case 'night':
      return L.layerGroup([
        L.tileLayer(NIGHT_LIGHTS_TILES, {
          maxZoom: 12,
          maxNativeZoom: 8,
          attribution: 'Night lights: NASA Earth Observatory / GIBS, VIIRS Black Marble 2016',
        }),
        labels(),
      ]);
  }
}
