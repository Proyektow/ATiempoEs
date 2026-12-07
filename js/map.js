/**
 * Mapa interactivo multimodal basado en Leaflet.js.
 * - Tiles OpenStreetMap con estética claro / grafito / OLED
 * - Renderizado de trazados de líneas, halo de línea activa con flechas SVG direccionales
 * - Marcadores SVG direccionales por modo (Bus vs Convoy Tren/Metro con pulso de aproximación < 120m)
 * - Interpolación suave (Lerp) 60fps en requestAnimationFrame y seguimiento de vehículo
 */

import { computeBearing } from './gtfs-engine.js';

function lerpAngle(current, target, factor) {
  const diff = ((((target - current) % 360) + 540) % 360) - 180;
  return (current + diff * factor + 360) % 360;
}

function createVehicleHtml(v) {
  const approachingCls = v.approachingStation ? 'is-approaching' : '';
  const selectedCls = v.isSelected ? 'is-selected' : '';
  const modeIcon =
    v.mode === 'bus'
      ? `<svg class="veh-mode-svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="14" height="12" rx="3"/><rect x="5" y="5" width="10" height="4.5" rx="1" fill="#0B1215" fill-opacity="0.28"/><circle cx="6.5" cy="13" r="1.2"/><circle cx="13.5" cy="13" r="1.2"/><path d="M5 15v2m10-2v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
      : `<svg class="veh-mode-svg" viewBox="0 0 24 18" fill="currentColor" aria-hidden="true"><rect x="2" y="3" width="20" height="11" rx="4"/><rect x="5" y="5.2" width="6" height="4" rx="1" fill="#0B1215" fill-opacity="0.28"/><rect x="13" y="5.2" width="6" height="4" rx="1" fill="#0B1215" fill-opacity="0.28"/><circle cx="6.5" cy="15.5" r="1.4"/><circle cx="17.5" cy="15.5" r="1.4"/></svg>`;

  return `
    <div class="veh-marker-root mode-${v.mode} status-${v.status} ${approachingCls} ${selectedCls}" style="--line-color:${v.color};--line-fg:${v.textColor || '#fff'}">
      <div class="veh-bearing-ring" style="transform:rotate(${v.bearing}deg)">
        <svg class="veh-heading-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0L13 10L8 7.4L3 10Z" fill="currentColor"/></svg>
      </div>
      <div class="veh-body-pill">
        <span class="veh-status-dot"></span>
        ${modeIcon}
        <span class="veh-code">${v.code}</span>
      </div>
    </div>
  `;
}

export class TransitMap {
  constructor(containerId, callbacks = {}) {
    this.containerId = containerId;
    this.callbacks = callbacks;
    this.map = null;
    this.baseTileLayer = null;
    this.linesLayer = null;
    this.activeLineLayer = null;
    this.routeLayer = null;
    this.stopsLayer = null;
    this.vehiclesLayer = null;
    this.userMarker = null;
    this.placeMarker = null;
    this.vehicleMarkers = new Map();
    this.stopMarkers = new Map();
    this.currentTheme = 'light';
    this.currentCityId = null;
    this.highlightedLineId = null;
    this.followingVehicleId = null;
    this.selectedVehicleId = null;
    this.fallbackMode = false;
    this.animRafId = null;
    this.lastAnimTs = 0;
  }

  init(city, theme = 'light') {
    this.currentTheme = theme;
    const container = document.getElementById(this.containerId);
    if (!container) return false;

    if (typeof window === 'undefined' || typeof window.L === 'undefined') {
      this.fallbackMode = true;
      container.innerHTML =
        '<div class="map-fallback-notice"><strong>Radar offline sin tiles</strong><span>Las salidas en tiempo real y el planificador siguen 100% operativos.</span></div>';
      return false;
    }

    const L = window.L;
    this.map = L.map(container, {
      center: city ? city.center : [40.425, -3.694],
      zoom: city ? city.zoom : 12,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
      tapTolerance: 18
    });

    this.map.attributionControl.setPrefix('');

    this.linesLayer = L.layerGroup().addTo(this.map);
    this.activeLineLayer = L.layerGroup().addTo(this.map);
    this.routeLayer = L.layerGroup().addTo(this.map);
    this.stopsLayer = L.layerGroup().addTo(this.map);
    this.vehiclesLayer = L.layerGroup().addTo(this.map);

    this.map.on('dragstart', () => {
      if (this.followingVehicleId) {
        this.followingVehicleId = null;
        if (this.callbacks.onFollowStop) this.callbacks.onFollowStop();
      }
    });

    this.applyTileLayer(theme);

    if (city) {
      this.currentCityId = city.id;
    }
    this.startAnimationLoop();
    return true;
  }

  getTileUrl() {
    return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  }

  applyTileLayer(theme) {
    if (!this.map || this.fallbackMode) return;
    const L = window.L;

    if (this.baseTileLayer) {
      this.map.removeLayer(this.baseTileLayer);
    }

    this.baseTileLayer = L.tileLayer(this.getTileUrl(theme), {
      maxZoom: 19,
      crossOrigin: true,
      attribution: '&copy; OpenStreetMap'
    });

    this.baseTileLayer.addTo(this.map);
    this.baseTileLayer.bringToBack();
  }

  setTheme(theme) {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.applyTileLayer(theme);
  }

  fitCity(city) {
    if (!this.map || !city) return;
    const L = window.L;
    const points = city.stops
      .filter((s) => s.zone !== 'LD' && !s.remoteZone)
      .map((s) => [s.lat, s.lng]);

    if (points.length >= 2) {
      const bounds = L.latLngBounds(points);
      this.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13, animate: true });
    } else {
      this.map.setView(city.center, city.zoom, { animate: true });
    }
  }

  focusStop(stop, zoom = 14) {
    if (!this.map || !stop) return;
    this.map.setView([stop.lat, stop.lng], Math.max(this.map.getZoom(), zoom), {
      animate: true,
      duration: 0.35
    });
  }

  zoomIn() {
    if (this.map) this.map.zoomIn();
  }

  zoomOut() {
    if (this.map) this.map.zoomOut();
  }

  invalidateSize() {
    if (!this.map) return;
    setTimeout(() => {
      if (this.map) this.map.invalidateSize({ pan: false });
    }, 80);
  }

  setUserLocation(lat, lng) {
    if (!this.map || this.fallbackMode) return;
    const L = window.L;
    if (!this.userMarker) {
      const icon = L.divIcon({
        className: 'user-gps-marker',
        html: '<span class="user-gps-pulse"></span><span class="user-gps-dot"></span>',
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });
      this.userMarker = L.marker([lat, lng], { icon, interactive: false, zIndexOffset: 900 }).addTo(this.map);
    } else {
      this.userMarker.setLatLng([lat, lng]);
    }
  }

  setPlacePin(place) {
    if (!this.map || this.fallbackMode || !place) return;
    const L = window.L;
    this.clearPlacePin();
    const icon = L.divIcon({
      className: 'place-pin-wrap',
      html: '<div class="place-pin-dot"></div>',
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
    this.placeMarker = L.marker([place.lat, place.lng], { icon, zIndexOffset: 850 })
      .addTo(this.map)
      .bindTooltip(`<strong>${place.name}</strong><br>${place.subtitle || ''}`, {
        direction: 'top',
        offset: [0, -10]
      });
    this.map.setView([place.lat, place.lng], 15, { animate: true });
    this.placeMarker.openTooltip();
  }

  clearPlacePin() {
    if (this.placeMarker && this.map) {
      this.map.removeLayer(this.placeMarker);
      this.placeMarker = null;
    }
  }

  renderNetwork(city, modeFilter = 'all', selectedStopId = null, shouldFit = false) {
    if (!this.map || !city || this.fallbackMode) return;
    const L = window.L;

    const cityChanged = this.currentCityId !== city.id;
    this.currentCityId = city.id;

    if (cityChanged) {
      this.clearVehicles();
      this.clearPlannedRoute();
      this.clearHighlightedLine();
      this.clearPlacePin();
      this.followingVehicleId = null;
      this.selectedVehicleId = null;
    }

    this.linesLayer.clearLayers();
    this.stopsLayer.clearLayers();
    this.stopMarkers.clear();

    const isDark = this.currentTheme === 'dark' || this.currentTheme === 'oled';
    const casingColor = isDark ? '#111315' : '#FFFFFF';
    const hasHighlightedLine = Boolean(this.highlightedLineId);

    for (const line of city.lines) {
      const active =
        (modeFilter === 'all' || line.mode === modeFilter) &&
        (!hasHighlightedLine || line.id === this.highlightedLineId);
      const weight = active ? (line.mode === 'rail' ? 4.5 : 3.75) : 2;
      const opacity = active ? 0.88 : 0.14;

      if (active && !hasHighlightedLine) {
        L.polyline(line.polyline, {
          color: casingColor,
          weight: weight + 3,
          opacity: 0.72,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: false
        }).addTo(this.linesLayer);
      }

      const poly = L.polyline(line.polyline, {
        color: line.color,
        weight,
        opacity,
        dashArray: line.longDistance ? '8 6' : null,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(this.linesLayer);

      poly.bindTooltip(`<strong>${line.code}</strong> · ${line.name} <br><small>Pulsa para ver termómetro</small>`, {
        sticky: true,
        direction: 'top',
        className: 'map-line-tooltip'
      });

      poly.on('click', () => {
        if (this.callbacks.onSelectLine) {
          this.callbacks.onSelectLine(line.id);
        }
      });
    }

    for (const stop of city.stops) {
      const matchesMode = modeFilter === 'all' || stop.modes.includes(modeFilter);
      if (!matchesMode && stop.id !== selectedStopId) continue;

      const isSelected = stop.id === selectedStopId;
      const radius = isSelected ? 9 : stop.hub ? 7 : 5.5;
      const strokeColor = isSelected ? '#F59E0B' : isDark ? '#F8F9FA' : '#111315';
      const fillColor = isSelected ? '#1B4332' : stop.hub ? '#1B4332' : isDark ? '#272C33' : '#FFFFFF';

      const marker = L.circleMarker([stop.lat, stop.lng], {
        radius,
        color: strokeColor,
        weight: isSelected ? 3.5 : stop.hub ? 2.5 : 2,
        fillColor,
        fillOpacity: 1,
        bubblingMouseEvents: false
      }).addTo(this.stopsLayer);

      const codeText = stop.code ? ` · #${stop.code}` : '';
      marker.bindTooltip(`${stop.name}${codeText}`, {
        direction: 'top',
        offset: [0, -6],
        className: 'map-stop-tooltip'
      });

      marker.on('click', () => {
        if (this.callbacks.onSelectStop) {
          this.callbacks.onSelectStop(stop.id);
        }
      });

      this.stopMarkers.set(stop.id, marker);
    }

    if (shouldFit || cityChanged) {
      this.fitCity(city);
    }
  }

  /**
   * Dibuja la polilínea completa de la línea con halo luminoso y flechas direccionales SVG.
   */
  highlightLine(city, lineId, direction = 0, shouldFit = true) {
    if (!this.map || !city || this.fallbackMode) return;
    const L = window.L;
    const line = city.lines.find((l) => l.id === lineId);
    if (!line || !line.polyline || line.polyline.length < 2) {
      this.clearHighlightedLine();
      return;
    }

    this.highlightedLineId = lineId;
    this.activeLineLayer.clearLayers();

    const coords = direction === 1 ? [...line.polyline].reverse() : [...line.polyline];
    const isDark = this.currentTheme === 'dark' || this.currentTheme === 'oled';
    const casingColor = isDark ? '#0B0D10' : '#FFFFFF';

    // Outer luminous halo
    L.polyline(coords, {
      color: line.color,
      weight: 14,
      opacity: 0.25,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false
    }).addTo(this.activeLineLayer);

    // Inner crisp casing
    L.polyline(coords, {
      color: casingColor,
      weight: 8.5,
      opacity: 0.92,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false
    }).addTo(this.activeLineLayer);

    // Core line
    L.polyline(coords, {
      color: line.color,
      weight: 5.5,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false
    }).addTo(this.activeLineLayer);

    // Directional SVG chevron arrows at midpoints of segments
    for (let i = 0; i < coords.length - 1; i += 1) {
      const a = coords[i];
      const b = coords[i + 1];
      const midLat = (a[0] + b[0]) / 2;
      const midLng = (a[1] + b[1]) / 2;
      const bearing = Math.round(computeBearing(a[0], a[1], b[0], b[1]));
      const arrowIcon = L.divIcon({
        className: 'line-dir-arrow-wrap',
        html: `<div class="line-dir-arrow" style="--line-color:${line.color};transform:rotate(${bearing}deg)"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2L14 12L8 9.2L2 12Z" fill="currentColor"/></svg></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });
      L.marker([midLat, midLng], { icon: arrowIcon, interactive: false, zIndexOffset: 240 }).addTo(
        this.activeLineLayer
      );
    }

    if (shouldFit) {
      this.map.fitBounds(L.latLngBounds(coords), { padding: [44, 44], maxZoom: 14, animate: true });
    }
  }

  clearHighlightedLine() {
    this.highlightedLineId = null;
    if (this.activeLineLayer) this.activeLineLayer.clearLayers();
  }

  updateSelectedStopHighlight(city, selectedStopId) {
    if (!this.map || !city || this.fallbackMode) return;
    const isDark = this.currentTheme === 'dark' || this.currentTheme === 'oled';
    for (const stop of city.stops) {
      const marker = this.stopMarkers.get(stop.id);
      if (!marker) continue;
      const isSelected = stop.id === selectedStopId;
      marker.setStyle({
        radius: isSelected ? 9 : stop.hub ? 7 : 5.5,
        color: isSelected ? '#F59E0B' : isDark ? '#F8F9FA' : '#111315',
        weight: isSelected ? 3.5 : stop.hub ? 2.5 : 2,
        fillColor: isSelected ? '#1B4332' : stop.hub ? '#1B4332' : isDark ? '#272C33' : '#FFFFFF'
      });
      if (isSelected) marker.bringToFront();
    }
  }

  setSelectedVehicle(vehicleId) {
    this.selectedVehicleId = vehicleId || null;
    for (const [id, entry] of this.vehicleMarkers.entries()) {
      const el = entry.marker.getElement();
      if (!el) continue;
      const root = el.querySelector('.veh-marker-root');
      if (root) {
        root.classList.toggle('is-selected', id === this.selectedVehicleId);
      }
    }
  }

  followVehicle(vehicleId) {
    this.followingVehicleId = vehicleId || null;
    this.setSelectedVehicle(vehicleId);
    if (vehicleId && this.vehicleMarkers.has(vehicleId) && this.map) {
      const entry = this.vehicleMarkers.get(vehicleId);
      this.map.setView([entry.currentLat, entry.currentLng], Math.max(this.map.getZoom(), 14), {
        animate: true
      });
    }
  }

  stopFollowingVehicle() {
    this.followingVehicleId = null;
  }

  startAnimationLoop() {
    if (this.animRafId) return;
    const step = (ts) => {
      const dt = this.lastAnimTs ? Math.min(0.1, (ts - this.lastAnimTs) / 1000) : 0.016;
      this.lastAnimTs = ts;

      if (this.map && !this.fallbackMode && !document.hidden) {
        const factor = Math.min(1, dt * 8.5);
        for (const [id, entry] of this.vehicleMarkers.entries()) {
          const dLat = entry.targetLat - entry.currentLat;
          const dLng = entry.targetLng - entry.currentLng;
          if (Math.abs(dLat) > 1e-7 || Math.abs(dLng) > 1e-7) {
            entry.currentLat += dLat * factor;
            entry.currentLng += dLng * factor;
            entry.marker.setLatLng([entry.currentLat, entry.currentLng]);
          }
          entry.currentBearing = lerpAngle(entry.currentBearing, entry.targetBearing, factor);
          const el = entry.marker.getElement();
          if (el) {
            const ring = el.querySelector('.veh-bearing-ring');
            if (ring) {
              ring.style.transform = `rotate(${Math.round(entry.currentBearing)}deg)`;
            }
          }
          if (this.followingVehicleId === id) {
            this.map.panTo([entry.currentLat, entry.currentLng], { animate: false });
          }
        }
      }

      this.animRafId = requestAnimationFrame(step);
    };
    this.animRafId = requestAnimationFrame(step);
  }

  setTargetVehicles(vehicles) {
    if (!this.map || this.fallbackMode) return;
    const L = window.L;
    const activeIds = new Set();

    for (const v of vehicles) {
      activeIds.add(v.id);
      let entry = this.vehicleMarkers.get(v.id);

      if (!entry) {
        const enriched = { ...v, isSelected: v.id === this.selectedVehicleId };
        const icon = L.divIcon({
          className: 'veh-marker-wrap',
          html: createVehicleHtml(enriched),
          iconSize: [74, 30],
          iconAnchor: [37, 15]
        });

        const marker = L.marker([v.lat, v.lng], {
          icon,
          zIndexOffset: v.id === this.selectedVehicleId ? 750 : 500
        }).addTo(this.vehiclesLayer);

        marker.on('click', () => {
          const currentData = entry ? entry.data : v;
          if (this.callbacks.onSelectVehicle) {
            this.callbacks.onSelectVehicle(currentData);
          } else if (this.callbacks.onSelectStop && currentData.nextStopId) {
            this.callbacks.onSelectStop(currentData.nextStopId);
          }
        });

        marker.bindTooltip('', {
          direction: 'top',
          offset: [0, -16],
          className: 'map-veh-tooltip'
        });

        entry = {
          marker,
          data: v,
          currentLat: v.lat,
          currentLng: v.lng,
          targetLat: v.lat,
          targetLng: v.lng,
          currentBearing: v.bearing,
          targetBearing: v.bearing,
          lastStatus: v.status,
          lastApproaching: Boolean(v.approachingStation)
        };
        this.vehicleMarkers.set(v.id, entry);
      } else {
        entry.targetLat = v.lat;
        entry.targetLng = v.lng;
        entry.targetBearing = v.bearing;
        entry.data = v;

        const el = entry.marker.getElement();
        if (el) {
          const root = el.querySelector('.veh-marker-root');
          if (root) {
            if (entry.lastStatus !== v.status) {
              root.classList.remove('status-ontime', 'status-minor', 'status-major');
              root.classList.add(`status-${v.status}`);
              entry.lastStatus = v.status;
            }
            if (entry.lastApproaching !== Boolean(v.approachingStation)) {
              root.classList.toggle('is-approaching', Boolean(v.approachingStation));
              entry.lastApproaching = Boolean(v.approachingStation);
            }
            root.classList.toggle('is-selected', v.id === this.selectedVehicleId);
          }
        }
      }

      const delayTxt =
        v.stopped
          ? 'Detenido en línea'
          : v.delayMinutes >= 4
            ? `+${v.delayMinutes} min demora`
            : 'En hora';
      const etaMin = Math.max(0, Math.round(v.etaNextStopSec / 60));
      const etaTxt = etaMin === 0 ? 'En parada' : `${etaMin} min`;
      entry.marker.setTooltipContent(
        `<strong>${v.code}</strong> · ${v.unitCode || ''}<br>Dir. ${v.headsign}<br>Próx: ${v.nextStopName} (${etaTxt}) · ${delayTxt}`
      );
    }

    for (const [id, entry] of this.vehicleMarkers.entries()) {
      if (!activeIds.has(id)) {
        this.vehiclesLayer.removeLayer(entry.marker);
        this.vehicleMarkers.delete(id);
        if (this.followingVehicleId === id) {
          this.followingVehicleId = null;
          if (this.callbacks.onFollowStop) this.callbacks.onFollowStop();
        }
      }
    }
  }

  /**
   * Alias compatible con versión anterior.
   */
  updateVehicles(vehicles) {
    this.setTargetVehicles(vehicles);
  }

  clearVehicles() {
    if (this.vehiclesLayer) this.vehiclesLayer.clearLayers();
    this.vehicleMarkers.clear();
  }

  drawPlannedRoute(route) {
    if (!this.map || !route || this.fallbackMode) return;
    const L = window.L;
    this.routeLayer.clearLayers();

    const allPoints = [];
    for (const leg of route.legs) {
      if (!leg.coords || leg.coords.length < 2) continue;
      allPoints.push(...leg.coords);

      if (leg.type === 'walk') {
        L.polyline(leg.coords, {
          color: '#F59E0B',
          weight: 5,
          dashArray: '6 8',
          opacity: 0.95
        }).addTo(this.routeLayer);
      } else {
        L.polyline(leg.coords, {
          color: '#FFFFFF',
          weight: 9,
          opacity: 0.9
        }).addTo(this.routeLayer);
        L.polyline(leg.coords, {
          color: leg.lineColor || '#1B4332',
          weight: 5.5,
          opacity: 1
        }).addTo(this.routeLayer);
      }
    }

    if (allPoints.length >= 2) {
      this.map.fitBounds(L.latLngBounds(allPoints), {
        padding: [42, 42],
        maxZoom: 14,
        animate: true
      });
    }
  }

  clearPlannedRoute() {
    if (this.routeLayer) this.routeLayer.clearLayers();
  }
}
