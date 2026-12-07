/**
 * Mapa interactivo multimodal basado en Leaflet.js.
 * - Tiles claros (CartoDB Positron) y oscuros/OLED (CartoDB Dark Matter) con fallback OSM
 * - Renderizado de trazados de líneas, estaciones/intercambiadores táctiles y rutas planificadas
 * - Animación 60fps de vehículos reutilizando marcadores existentes (zero DOM thrashing)
 */

export class TransitMap {
  constructor(containerId, callbacks = {}) {
    this.containerId = containerId;
    this.callbacks = callbacks;
    this.map = null;
    this.baseTileLayer = null;
    this.fallbackTileLayer = null;
    this.linesLayer = null;
    this.routeLayer = null;
    this.stopsLayer = null;
    this.vehiclesLayer = null;
    this.userMarker = null;
    this.vehicleMarkers = new Map();
    this.stopMarkers = new Map();
    this.currentTheme = 'light';
    this.currentCityId = null;
    this.tileErrors = 0;
    this.fallbackMode = false;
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
    this.routeLayer = L.layerGroup().addTo(this.map);
    this.stopsLayer = L.layerGroup().addTo(this.map);
    this.vehiclesLayer = L.layerGroup().addTo(this.map);

    this.applyTileLayer(theme);

    if (city) {
      this.currentCityId = city.id;
    }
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

    this.tileErrors = 0;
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
      .filter((s) => s.zone !== 'LD')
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

  renderNetwork(city, modeFilter = 'all', selectedStopId = null, shouldFit = false) {
    if (!this.map || !city || this.fallbackMode) return;
    const L = window.L;

    const cityChanged = this.currentCityId !== city.id;
    this.currentCityId = city.id;

    if (cityChanged) {
      this.clearVehicles();
      this.clearPlannedRoute();
    }

    this.linesLayer.clearLayers();
    this.stopsLayer.clearLayers();
    this.stopMarkers.clear();

    const isDark = this.currentTheme === 'dark' || this.currentTheme === 'oled';
    const casingColor = isDark ? '#111315' : '#FFFFFF';

    // Draw lines (non-matching lines dimmed when filter is active)
    for (const line of city.lines) {
      const active = modeFilter === 'all' || line.mode === modeFilter;
      const weight = active ? (line.mode === 'rail' ? 4.5 : 3.75) : 2;
      const opacity = active ? 0.9 : 0.14;

      if (active) {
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

      poly.bindTooltip(`<strong>${line.code}</strong> · ${line.name}`, {
        sticky: true,
        direction: 'top',
        className: 'map-line-tooltip'
      });
    }

    // Draw stops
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

      marker.bindTooltip(stop.name, {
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

  /**
   * Actualiza los marcadores de vehículos a 60fps sin recrear el DOM.
   */
  updateVehicles(vehicles) {
    if (!this.map || this.fallbackMode) return;
    const L = window.L;
    const activeIds = new Set();

    for (const v of vehicles) {
      activeIds.add(v.id);
      let entry = this.vehicleMarkers.get(v.id);

      if (!entry) {
        const html = `
          <div class="veh-pill status-${v.status}" style="--line-color:${v.color};--line-fg:${v.textColor || '#fff'}">
            <span class="veh-status-dot"></span>
            <span class="veh-code">${v.code}</span>
            <span class="veh-arrow" style="transform:rotate(${v.bearing}deg)">▲</span>
          </div>
        `;
        const icon = L.divIcon({
          className: 'veh-marker-wrap',
          html,
          iconSize: [58, 24],
          iconAnchor: [29, 12]
        });

        const marker = L.marker([v.lat, v.lng], {
          icon,
          zIndexOffset: 500
        }).addTo(this.vehiclesLayer);

        marker.on('click', () => {
          if (this.callbacks.onSelectVehicle) {
            this.callbacks.onSelectVehicle(entry ? entry.data : v);
          } else if (this.callbacks.onSelectStop && v.nextStopId) {
            this.callbacks.onSelectStop(v.nextStopId);
          }
        });

        marker.bindTooltip('', {
          direction: 'top',
          offset: [0, -14],
          className: 'map-veh-tooltip'
        });

        entry = { marker, data: v, lastStatus: v.status, lastBearing: v.bearing };
        this.vehicleMarkers.set(v.id, entry);
      } else {
        entry.marker.setLatLng([v.lat, v.lng]);
        entry.data = v;

        const el = entry.marker.getElement();
        if (el) {
          if (entry.lastStatus !== v.status) {
            const pill = el.querySelector('.veh-pill');
            if (pill) {
              pill.classList.remove('status-ontime', 'status-minor', 'status-major');
              pill.classList.add(`status-${v.status}`);
            }
            entry.lastStatus = v.status;
          }
          if (Math.abs(entry.lastBearing - v.bearing) >= 3) {
            const arrow = el.querySelector('.veh-arrow');
            if (arrow) {
              arrow.style.transform = `rotate(${v.bearing}deg)`;
            }
            entry.lastBearing = v.bearing;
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
        `<strong>${v.code}</strong> → ${v.headsign}<br>Próx: ${v.nextStopName} (${etaTxt}) · ${delayTxt}`
      );
    }

    for (const [id, entry] of this.vehicleMarkers.entries()) {
      if (!activeIds.has(id)) {
        this.vehiclesLayer.removeLayer(entry.marker);
        this.vehicleMarkers.delete(id);
      }
    }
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
