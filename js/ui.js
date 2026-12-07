/**
 * Capa de renderizado e interacción UI para ATiempoEs.
 * Mantiene el estado visual sincronizado sin recargar el mapa Leaflet.
 */

import {
  SPAIN_NETWORKS,
  CITY_ORDER,
  MODE_LABELS,
  REPORT_TYPES,
  FARE_PROFILES
} from './data-spain.js';
import {
  getStopDepartures,
  formatEuro,
  planMultimodalRoute,
  searchUniversalLocal,
  formatDistanceMeters,
  getLineDirectionInfo,
  haversineMeters
} from './gtfs-engine.js';
import {
  isPro,
  getLicenseState,
  FREE_MAX_FAVORITES,
  PRO_PLANS,
  PRO_BENEFITS,
  getSmartCommuteAlerts
} from './licensing.js';
import {
  buildFavoriteCards,
  getActiveCommuteSlot
} from './favorites.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderOccupancyBars(occ) {
  const level = occ ? occ.level : 1;
  const label = occ ? occ.label : 'Baja';
  return `
    <span class="occupancy-bars level-${level}" title="Ocupación ${label}" aria-label="Ocupación ${label}">
      <span class="occ-bar"></span>
      <span class="occ-bar"></span>
      <span class="occ-bar"></span>
    </span>
    <span>${label}</span>
  `;
}

function formatAgeLabel(minutesAgo, createdAt) {
  const mins = createdAt ? Math.max(1, Math.round((Date.now() - createdAt) / 60000)) : minutesAgo || 1;
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.round(mins / 60);
  return `Hace ${hrs} h`;
}

export class UIManager {
  constructor(actions) {
    this.actions = actions;
    this.activeModal = null;
    this.toastTimer = null;
  }

  showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    container.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      container.innerHTML = '';
    }, 3200);
  }

  updateHeader(state) {
    const city = state.city;
    const cityLabel = document.getElementById('current-city-name');
    const regionLabel = document.getElementById('header-region-label');
    if (cityLabel && city) cityLabel.textContent = city.name;
    if (regionLabel && city) regionLabel.textContent = city.region;

    const statusPill = document.getElementById('network-status-pill');
    const statusText = document.getElementById('network-status-text');
    const hasPack = state.offlinePacks.some((p) => p.cityId === city.id);
    if (statusPill && statusText) {
      statusPill.classList.remove('is-offline', 'is-gps', 'is-hybrid');
      if (state.feedStatus.mode === 'offline') {
        statusPill.classList.add('is-offline');
        statusText.textContent = hasPack ? 'Túnel Offline' : 'Offline';
      } else if (state.feedStatus.rtConnected) {
        statusPill.classList.add('is-gps');
        statusText.textContent = state.feedStatus.badgeLabel || 'En vivo · GPS';
      } else {
        statusPill.classList.add('is-hybrid');
        statusText.textContent = state.feedStatus.badgeLabel || 'En vivo · Horario + Alertas';
      }
    }

    const proBtn = document.getElementById('btn-pro-badge');
    if (proBtn) {
      if (isPro()) {
        proBtn.classList.add('is-pro');
        proBtn.innerHTML = '<span>PRO Activo</span>';
      } else {
        proBtn.classList.remove('is-pro');
        proBtn.innerHTML = '<span>VíaLibre PRO</span>';
      }
    }

    const alertsBadge = document.getElementById('nav-alerts-count');
    if (alertsBadge) {
      alertsBadge.textContent = String(state.reports.length);
    }

    const vehiclesCount = document.getElementById('live-vehicles-count');
    if (vehiclesCount) {
      vehiclesCount.textContent = `${state.liveVehicleCount || 0} en ruta`;
    }
  }

  setActiveTab(tabId) {
    document.querySelectorAll('.tab-view').forEach((el) => {
      el.classList.toggle('is-active', el.id === `view-${tabId}`);
    });
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === tabId);
    });
  }

  setModeFilterButtons(modeFilter) {
    document.querySelectorAll('#mode-filters .filter-chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === modeFilter);
    });
  }

  renderRouteOverlayBanner(route) {
    const banner = document.getElementById('route-overlay-banner');
    const label = document.getElementById('route-overlay-label');
    if (!banner || !label) return;
    if (!route) {
      banner.classList.add('hidden');
      return;
    }
    banner.classList.remove('hidden');
    label.textContent = `Ruta activa: ${route.totalMinutes} min · ${route.departureTime} → ${route.arrivalTime}`;
  }

  renderUniversalSearch(state) {
    const panel = document.getElementById('universal-search-panel');
    const clearBtn = document.getElementById('btn-clear-search');
    const nearbyBtn = document.getElementById('btn-nearby-stops');
    const q = (state.searchQuery || '').trim();

    if (clearBtn) clearBtn.classList.toggle('hidden', q.length === 0);
    if (nearbyBtn) nearbyBtn.classList.toggle('is-active', Boolean(state.nearbyActive));
    if (!panel) return;

    if (!state.searchOpen && q.length === 0) {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      return;
    }

    panel.classList.remove('hidden');

    if (q.length === 0) {
      const recents = Array.isArray(state.recentSearches) ? state.recentSearches : [];
      const recentsHtml = recents.length
        ? recents
            .map(
              (item) =>
                `<button type="button" class="recent-chip" data-recent-query="${escapeHtml(item)}">${escapeHtml(item)}</button>`
            )
            .join('')
        : '<span style="font-size:0.78rem;color:var(--text-muted)">Prueba "Abando", "Parada 1042", "L1", "34" o una calle de España.</span>';

      panel.innerHTML = `
        <div class="search-panel-inner">
          <div class="search-panel-head">
            <span class="search-cat-title">Búsquedas recientes</span>
            <button type="button" class="btn-link-quiet" id="btn-search-nearby-inline">Paradas cercanas</button>
          </div>
          <div class="recent-chips-row">${recentsHtml}</div>
        </div>
      `;
      return;
    }

    const refCoords = state.userCoords || { lat: state.city.center[0], lng: state.city.center[1] };
    const local = searchUniversalLocal(SPAIN_NETWORKS, state.cityId, q, refCoords);
    const places = Array.isArray(state.nominatimResults) ? state.nominatimResults : [];

    const stopsHtml = local.stops.length
      ? local.stops
          .map((res) => {
            const distText = res.distanceMeters !== null ? formatDistanceMeters(res.distanceMeters) : '';
            const chips = res.lines
              .slice(0, 4)
              .map(
                (l) =>
                  `<span class="mini-code-tag" style="background:${l.color};color:${l.textColor || '#fff'}">${escapeHtml(l.code)}</span>`
              )
              .join('');
            return `
              <button type="button" class="search-res-item" data-pick-search-stop="${escapeHtml(res.cityId)}::${escapeHtml(res.stop.id)}">
                <div class="search-res-main">
                  <div class="search-res-title">
                    <span>${escapeHtml(res.stop.name)}</span>
                    <span class="stop-code-badge tabular">#${escapeHtml(res.code)}</span>
                  </div>
                  <div class="search-res-sub">
                    <span>${escapeHtml(res.cityName)}</span>
                    ${distText ? `<span>· ${escapeHtml(distText)}</span>` : ''}
                    <span class="search-res-chips">${chips}</span>
                  </div>
                </div>
              </button>
            `;
          })
          .join('')
      : '<div class="search-empty-row">Sin paradas coincidentes</div>';

    const linesHtml = local.lines.length
      ? local.lines
          .map((res) => {
            return `
              <button type="button" class="search-res-item" data-pick-search-line="${escapeHtml(res.cityId)}::${escapeHtml(res.line.id)}">
                <span class="line-badge" style="--line-color:${res.line.color};--line-fg:${res.line.textColor || '#fff'}">${escapeHtml(res.line.code)}</span>
                <div class="search-res-main">
                  <div class="search-res-title">${escapeHtml(res.originName)} ↔ ${escapeHtml(res.destName)}</div>
                  <div class="search-res-sub">${escapeHtml(res.line.operator)} · ${escapeHtml(res.cityName)} · Cada ${res.headwayMin} min</div>
                </div>
                <span class="search-action-pill">Trazado</span>
              </button>
            `;
          })
          .join('')
      : '<div class="search-empty-row">Sin líneas coincidentes</div>';

    const placesHtml = state.nominatimLoading
      ? '<div class="search-empty-row">Buscando direcciones en OpenStreetMap...</div>'
      : places.length
        ? places
            .map(
              (pl) => `
                <button type="button" class="search-res-item" data-pick-search-place="${escapeHtml(pl.id)}">
                  <div class="search-res-main">
                    <div class="search-res-title">${escapeHtml(pl.name)}</div>
                    <div class="search-res-sub">${escapeHtml(pl.subtitle)}</div>
                  </div>
                  <span class="search-action-pill">Ir allí</span>
                </button>
              `
            )
            .join('')
        : `<div class="search-empty-row">${q.length < 3 ? 'Escribe 3+ letras para buscar calles o lugares.' : 'Sin direcciones en España para esa consulta.'}</div>`;

    panel.innerHTML = `
      <div class="search-panel-inner">
        <div class="search-cat-group">
          <div class="search-cat-title">Paradas y Estaciones (${local.stops.length})</div>
          <div class="search-cat-list">${stopsHtml}</div>
        </div>
        <div class="search-cat-group">
          <div class="search-cat-title">Líneas y Rutas (${local.lines.length})</div>
          <div class="search-cat-list">${linesHtml}</div>
        </div>
        <div class="search-cat-group">
          <div class="search-cat-title">Direcciones / Puntos de Interés</div>
          <div class="search-cat-list">${placesHtml}</div>
        </div>
      </div>
    `;
  }

  renderVehicleFloatingCard(state) {
    const card = document.getElementById('vehicle-live-card');
    if (!card) return;
    if (!state.selectedVehicleId || !Array.isArray(state.liveVehicles)) {
      card.classList.add('hidden');
      card.innerHTML = '';
      return;
    }

    const v = state.liveVehicles.find((item) => item.id === state.selectedVehicleId);
    if (!v) {
      card.classList.add('hidden');
      card.innerHTML = '';
      return;
    }

    const isFollowing = state.followingVehicleId === v.id;
    const etaMin = Math.max(0, Math.round(v.etaNextStopSec / 60));
    const etaText = etaMin === 0 ? 'Entrando en parada' : `En ${etaMin} min`;
    const distText = formatDistanceMeters(v.distanceToNextStopMeters);

    card.classList.remove('hidden');
    card.innerHTML = `
      <div class="veh-card-top">
        <div style="display:flex;align-items:center;gap:8px;min-width:0">
          <span class="line-badge" style="--line-color:${v.color};--line-fg:${v.textColor || '#fff'}">${escapeHtml(v.code)}</span>
          <div style="min-width:0">
            <div class="veh-card-title">${escapeHtml(v.unitCode || v.code)} · Dir. ${escapeHtml(v.headsign)}</div>
            <div class="veh-card-sub">Próx: <strong>${escapeHtml(v.nextStopName)}</strong> (${escapeHtml(etaText)}${distText ? ` · ${distText}` : ''})</div>
          </div>
        </div>
        <button type="button" id="btn-close-vehicle-card" class="btn-icon-quiet" aria-label="Cerrar tarjeta de vehículo">&times;</button>
      </div>
      <div class="veh-card-bottom">
        <div class="veh-card-metrics">
          <span class="tabular">${v.speedKmh} km/h</span>
          <span>·</span>
          ${renderOccupancyBars(v.occupancy)}
          <span>·</span>
          <span>${v.stopped ? 'Detenido' : v.delayMinutes >= 4 ? `+${v.delayMinutes} min` : 'En hora'}</span>
        </div>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn-pill-action" data-open-line="${escapeHtml(v.lineId)}">Ver línea</button>
          <button type="button" id="btn-follow-vehicle" class="btn-pill-action ${isFollowing ? 'is-primary' : ''}">
            ${isFollowing ? 'Siguiendo' : 'Seguir este vehículo'}
          </button>
        </div>
      </div>
    `;
  }

  renderLineThermometer(state) {
    const { city, selectedLineId, selectedLineDirection, expandedThermoStopId, favorites, delaysMap, liveVehicles, offlinePacks } = state;
    const line = city.lines.find((l) => l.id === selectedLineId);
    if (!line) return '';

    const dir = selectedLineDirection === 1 ? 1 : 0;
    const dirInfo = getLineDirectionInfo(city, line, dir, Date.now());
    const liveDelay = delaysMap.get(line.id);
    const isOfflinePackReady = offlinePacks.some((p) => p.cityId === city.id);
    const vehiclesOnLine = (liveVehicles || []).filter((v) => v.lineId === line.id && v.direction === dir);

    const statusBadge =
      liveDelay && liveDelay.stopped
        ? '<span class="thermo-status-badge is-major">Servicio detenido</span>'
        : liveDelay && liveDelay.delayMinutes >= 4
          ? `<span class="thermo-status-badge is-minor">Demora +${liveDelay.delayMinutes} min</span>`
          : '<span class="thermo-status-badge is-ok">Servicio normal</span>';

    const stopsHtml = dirInfo.orderedStops
      .map((stop, idx) => {
        const isLast = idx === dirInfo.orderedStops.length - 1;
        const isExpanded = expandedThermoStopId === stop.id;
        const isPinned = favorites.some((f) => f.stopId === stop.id);
        const otherLines = city.lines.filter((l) => l.id !== line.id && l.stops.includes(stop.id));

        const transfersHtml = otherLines
          .map(
            (ol) =>
              `<button type="button" class="mini-code-tag mini-code-btn" data-open-line="${escapeHtml(ol.id)}" style="background:${ol.color};color:${ol.textColor || '#fff'}" title="Ver línea ${escapeHtml(ol.code)}">${escapeHtml(ol.code)}</button>`
          )
          .join('');

        // Vehicles currently inside segment `idx` (between stop `idx` and `idx + 1`)
        const segVehicles = vehiclesOnLine.filter((v) => v.segmentIndex === idx);
        const segVehiclesHtml = segVehicles
          .map((sv) => {
            const pct = Math.max(12, Math.min(82, Math.round(sv.segmentProgress * 100)));
            return `
              <button type="button" class="thermo-veh-marker" style="top:${pct}%;--line-color:${line.color}" data-select-vehicle="${escapeHtml(sv.id)}" title="${escapeHtml(sv.unitCode)} · ${sv.speedKmh} km/h">
                <span class="thermo-veh-dot"></span>
                <span>${escapeHtml(sv.unitCode)}</span>
              </button>
            `;
          })
          .join('');

        let expandedHtml = '';
        if (isExpanded) {
          const stopDeps = getStopDepartures(city, stop.id, Date.now(), delaysMap, {
            limit: 6,
            isOffline: state.feedStatus.mode === 'offline' && isOfflinePackReady
          });
          const lineDeps = stopDeps.filter((d) => d.lineId === line.id && d.direction === dir);
          const shownDeps = (lineDeps.length ? lineDeps : stopDeps).slice(0, 3);
          const timesChips = shownDeps.length
            ? shownDeps
                .map(
                  (d) =>
                    `<span class="thermo-time-pill status-${d.status} tabular">${escapeHtml(d.etaLabel)} <small>(${escapeHtml(d.estimatedTime)})</small></span>`
                )
                .join('')
            : '<span class="thermo-time-pill">Sin pasos próximos</span>';

          expandedHtml = `
            <div class="thermo-stop-detail">
              <div class="thermo-times-row">${timesChips}</div>
              <div class="thermo-detail-actions">
                <button type="button" class="btn-pill-action ${isPinned ? 'is-pinned' : ''}" data-pin-stop-id="${escapeHtml(stop.id)}">
                  ${isPinned ? '★ Fijada' : '☆ Fijar parada'}
                </button>
                <button type="button" class="btn-pill-action" data-select-stop="${escapeHtml(stop.id)}">
                  Ver salidas completas
                </button>
              </div>
            </div>
          `;
        }

        return `
          <div class="thermo-stop-row ${isLast ? 'is-last' : ''}" style="--line-color:${line.color}">
            <div class="thermo-rail-col">
              <span class="thermo-node ${stop.hub ? 'is-hub' : ''} ${isExpanded ? 'is-active' : ''}"></span>
              ${!isLast ? `<div class="thermo-rail-line">${segVehiclesHtml}</div>` : ''}
            </div>
            <div class="thermo-content-col">
              <button type="button" class="thermo-stop-trigger" data-thermo-stop="${escapeHtml(stop.id)}">
                <div>
                  <span class="thermo-stop-name">${escapeHtml(stop.name)}</span>
                  ${stop.code ? `<span class="stop-code-badge tabular">#${escapeHtml(stop.code)}</span>` : ''}
                </div>
                <span class="thermo-chevron">${isExpanded ? '▾' : '▸'}</span>
              </button>
              ${transfersHtml ? `<div class="thermo-transfers">Corresp.: ${transfersHtml}</div>` : ''}
              ${expandedHtml}
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <article class="bento-card thermometer-card" aria-label="Ficha de línea y termómetro de paradas">
        <div class="thermo-header">
          <div style="display:flex;align-items:flex-start;gap:10px;min-width:0">
            <span class="line-badge" style="--line-color:${line.color};--line-fg:${line.textColor || '#fff'}">${escapeHtml(line.code)}</span>
            <div style="min-width:0">
              <h2 class="station-title">${escapeHtml(line.tag)} · ${escapeHtml(line.operator)}</h2>
              <div class="station-meta">
                <span>Frecuencia cada ${dirInfo.headwayMin} min</span>
                <span>·</span>
                <span>${vehiclesOnLine.length} en sentido</span>
                ${statusBadge}
              </div>
            </div>
          </div>
          <button type="button" id="btn-close-line-view" class="btn-icon-quiet" title="Cerrar ficha de línea" aria-label="Volver a estación">&times;</button>
        </div>

        <div class="thermo-dir-switcher" role="group" aria-label="Sentido de la línea">
          <button type="button" class="thermo-dir-btn ${dir === 0 ? 'is-active' : ''}" data-line-direction="0">${escapeHtml(dirInfo.label0)}</button>
          <button type="button" class="thermo-dir-btn ${dir === 1 ? 'is-active' : ''}" data-line-direction="1">${escapeHtml(dirInfo.label1)}</button>
        </div>

        <div class="thermo-timeline">
          ${stopsHtml}
        </div>
      </article>
    `;
  }

  renderMapSheet(state) {
    const container = document.getElementById('map-sheet-body');
    if (!container || !state.city) return;

    const { city, selectedStopId, selectedLineId, modeFilter, favorites, delaysMap, offlinePacks, userCoords, nearbyActive } = state;
    const isOfflinePackReady = offlinePacks.some((p) => p.cityId === city.id);
    const nowMs = Date.now();

    if (selectedLineId) {
      container.innerHTML = this.renderLineThermometer(state);
      return;
    }

    const selectedStop = city.stops.find((s) => s.id === selectedStopId) || city.stops[0];
    const isPinned = favorites.some((f) => f.stopId === selectedStop.id);

    const departures = getStopDepartures(city, selectedStop.id, nowMs, delaysMap, {
      limit: 8,
      modeFilter,
      isOffline: state.feedStatus.mode === 'offline' && isOfflinePackReady
    });

    const refCoords = userCoords || (nearbyActive ? { lat: city.center[0], lng: city.center[1] } : null);

    const stopsWithDist = city.stops
      .filter((stop) => modeFilter === 'all' || stop.modes.includes(modeFilter))
      .map((stop) => ({
        stop,
        distanceMeters: refCoords
          ? Math.round(haversineMeters(refCoords.lat, refCoords.lng, stop.lat, stop.lng))
          : null
      }));

    if (refCoords) {
      stopsWithDist.sort((a, b) => a.distanceMeters - b.distanceMeters);
    }

    const departuresHtml =
      departures.length === 0
        ? `<div class="dep-row"><div class="dep-main"><div class="dep-headsign">Sin salidas próximas para el filtro ${escapeHtml(MODE_LABELS[modeFilter])}</div><div class="dep-sub">Cambia el filtro a "Todos" para ver el resto de modos.</div></div></div>`
        : departures
            .map((dep) => {
              const delayBadge =
                dep.stopped
                  ? '· Detenido'
                  : dep.delayMinutes >= 4
                    ? `· +${dep.delayMinutes} min`
                    : '· En hora';
              return `
                <div class="dep-row status-${dep.status}">
                  <button type="button" class="line-badge line-badge-btn" data-open-line="${escapeHtml(dep.lineId)}" style="--line-color:${dep.color};--line-fg:${dep.textColor}" title="Abrir termómetro de ${escapeHtml(dep.code)}">${escapeHtml(dep.code)}</button>
                  <div class="dep-main">
                    <div class="dep-headsign">Dir. ${escapeHtml(dep.headsign)}</div>
                    <div class="dep-sub">
                      <span>${escapeHtml(dep.platform)}</span>
                      ${renderOccupancyBars(dep.occupancy)}
                      <span>${delayBadge}</span>
                    </div>
                  </div>
                  <div class="dep-eta-col">
                    <div class="dep-eta-main status-${dep.status}">${escapeHtml(dep.etaLabel)}</div>
                    <div class="dep-eta-sub">${escapeHtml(dep.estimatedTime)}</div>
                  </div>
                </div>
              `;
            })
            .join('');

    const stopsListHtml = stopsWithDist
      .slice(0, 14)
      .map(({ stop, distanceMeters }) => {
        const stopLines = city.lines.filter((l) => l.stops.includes(stop.id));
        const tags = stopLines
          .map(
            (l) =>
              `<span class="mini-code-tag" style="background:${l.color};color:${l.textColor || '#fff'}">${escapeHtml(l.code)}</span>`
          )
          .join('');
        const distBadge = distanceMeters !== null ? formatDistanceMeters(distanceMeters) : `Zona ${stop.zone}`;
        return `
          <button type="button" class="stop-mini-card ${stop.id === selectedStop.id ? 'is-selected' : ''}" data-select-stop="${escapeHtml(stop.id)}">
            <div>
              <div class="stop-mini-name">
                ${escapeHtml(stop.name)}
                ${stop.code ? `<span class="stop-code-badge tabular">#${escapeHtml(stop.code)}</span>` : ''}
              </div>
              <div class="stop-mini-lines">${tags}</div>
            </div>
            <span class="tabular" style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(distBadge)}</span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <article class="bento-card" aria-label="Ficha de estación seleccionada">
        <div class="station-header">
          <div>
            <h2 class="station-title">${escapeHtml(selectedStop.name)}</h2>
            <div class="station-meta">
              ${selectedStop.code ? `<span class="stop-code-badge tabular">Parada #${escapeHtml(selectedStop.code)}</span>` : ''}
              <span>Zona ${escapeHtml(selectedStop.zone)}</span>
              <span>·</span>
              <span>${selectedStop.modes.map((m) => MODE_LABELS[m] || m).join(' · ')}</span>
              ${isOfflinePackReady ? '<span>· Offline listo</span>' : ''}
            </div>
          </div>
          <div class="station-actions">
            <button type="button" class="btn-pill-action ${isPinned ? 'is-pinned' : ''}" id="btn-toggle-pin-selected" data-stop-id="${escapeHtml(selectedStop.id)}">
              ${isPinned ? '★ Fijada' : '☆ Fijar'}
            </button>
            <button type="button" class="btn-pill-action" id="btn-plan-from-selected" data-stop-id="${escapeHtml(selectedStop.id)}">
              Ir desde aquí
            </button>
          </div>
        </div>

        <div class="departures-list">
          ${departuresHtml}
        </div>
      </article>

      <h3 class="section-mini-title">${refCoords ? 'Paradas cercanas ordenadas por distancia' : 'Estaciones y paradas'} (${stopsWithDist.length})</h3>
      <div class="stops-mini-grid">
        ${stopsListHtml || '<div class="bento-card">No se encontraron paradas para este modo.</div>'}
      </div>
    `;
  }

  renderFavoritesTab(state) {
    const container = document.getElementById('favorites-view-content');
    if (!container || !state.city) return;

    const { city, favorites, commuteMode, delaysMap, reports, alarmState, offlinePacks } = state;
    const isOfflinePackReady = offlinePacks.some((p) => p.cityId === city.id);
    const activeSlot = getActiveCommuteSlot(commuteMode);
    const cards = buildFavoriteCards(city, favorites, commuteMode, Date.now(), delaysMap, isOfflinePackReady);
    const smartAlerts = getSmartCommuteAlerts(city, favorites, reports);

    const alarmHtml = alarmState
      ? `
        <div class="alarm-banner ${alarmState.triggered ? 'is-ringing' : ''}">
          <div style="flex:1;min-width:220px">
            <strong>${alarmState.triggered ? '¡Prepárate para bajar en la próxima parada!' : `Alarma armada: ${escapeHtml(alarmState.destStopName)}`}</strong>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px">
              Línea ${escapeHtml(alarmState.lineCode)} · ${
                alarmState.triggered
                  ? 'Aviso activado por vibración y timbre local.'
                  : `Faltan ${alarmState.stopsRemaining} paradas (avisará 1 parada antes).`
              }
            </div>
            <div class="alarm-progress-track">
              <div class="alarm-progress-fill" style="width:${Math.min(100, Math.round(((alarmState.totalStops - alarmState.stopsRemaining + 1) / alarmState.totalStops) * 100))}%"></div>
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${!alarmState.triggered ? '<button type="button" class="btn-secondary" id="btn-alarm-step">Simular parada</button>' : ''}
            <button type="button" class="btn-secondary" id="btn-alarm-test-chime">Probar aviso</button>
            <button type="button" class="btn-primary" id="btn-alarm-stop">Detener</button>
          </div>
        </div>
      `
      : '';

    const smartAlertsHtml = smartAlerts.length
      ? `
        <div class="bento-card" style="border-color:var(--amber);background:var(--amber-soft)">
          <strong style="font-size:0.86rem">Alerta inteligente antes de salir (PRO)</strong>
          ${smartAlerts
            .map(
              (a) =>
                `<div style="font-size:0.8rem;margin-top:4px"><strong>${escapeHtml(a.lineCode)}</strong> en ${escapeHtml(a.stopName)}: ${escapeHtml(a.title)}</div>`
            )
            .join('')}
        </div>
      `
      : '';

    const cardsHtml =
      cards.length === 0
        ? `
          <div class="bento-card" style="grid-column:1/-1;text-align:center;padding:28px">
            <strong>Sin paradas fijadas todavía en ${escapeHtml(city.name)}</strong>
            <p style="color:var(--text-muted);font-size:0.85rem">Fija tu estación habitual o trayecto Casa → Trabajo para ver las 3 próximas salidas en 1 segundo.</p>
          </div>
        `
        : cards
            .map((card) => {
              const slotText =
                card.isAutoReversed
                  ? 'Turno Tarde · Vuelta automática'
                  : card.scheduleSlot === 'morning'
                    ? 'Mañana · Ida'
                    : 'Tarde · Vuelta';

              const rows = card.nextDepartures.length
                ? card.nextDepartures
                    .map(
                      (dep) => `
                        <div class="dep-row status-${dep.status}">
                          <span class="line-badge" style="--line-color:${dep.color};--line-fg:${dep.textColor}">${escapeHtml(dep.code)}</span>
                          <div class="dep-main">
                            <div class="dep-headsign">${escapeHtml(dep.headsign)}</div>
                            <div class="dep-sub">
                              <span>${escapeHtml(dep.platform)}</span>
                              ${renderOccupancyBars(dep.occupancy)}
                            </div>
                          </div>
                          <div class="dep-eta-col">
                            <div class="dep-eta-main status-${dep.status}">${escapeHtml(dep.etaLabel)}</div>
                            <div class="dep-eta-sub">${escapeHtml(dep.estimatedTime)}</div>
                          </div>
                        </div>
                      `
                    )
                    .join('')
                : '<div style="font-size:0.8rem;color:var(--text-muted)">Sin próximas salidas inmediatas.</div>';

              return `
                <article class="bento-card">
                  <div class="fav-card-header">
                    <div>
                      <h3 class="fav-card-title">${escapeHtml(card.displayLabel)}</h3>
                      <span class="fav-slot-tag">${slotText}</span>
                    </div>
                    <button type="button" class="btn-icon-quiet" data-remove-favorite="${escapeHtml(card.id)}" title="Quitar tarjeta" aria-label="Quitar de Mis Paradas">&times;</button>
                  </div>
                  <div class="departures-list">${rows}</div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px">
                    <button type="button" class="btn-pill-action" data-jump-stop="${escapeHtml(card.effectiveStop ? card.effectiveStop.id : card.stopId)}">Ver en mapa</button>
                    <button type="button" class="btn-pill-action" data-arm-stop="${escapeHtml(card.effectiveDest ? card.effectiveDest.id : card.stopId)}">Avisar al llegar</button>
                  </div>
                </article>
              `;
            })
            .join('');

    const proBannerHtml = isPro()
      ? ''
      : `
        <div class="bento-card pro-promo-card">
          <div>
            <strong>VíaLibre PRO · ${favorites.length}/${FREE_MAX_FAVORITES} paradas usadas</strong>
            <p>Desbloquea favoritos ilimitados, descarga 100% offline para el metro, alarma de bajada y modo OLED (8,99 € pago único).</p>
          </div>
          <button type="button" class="btn-pro-cta" id="btn-favorites-upgrade">Activar VíaLibre PRO</button>
        </div>
      `;

    container.innerHTML = `
      <div class="page-head">
        <div>
          <h2 class="page-title">Mis Paradas · ${escapeHtml(city.name)}</h2>
          <p class="page-subtitle">Pantalla rápida actualizada cada 15 s · ${isPro() ? 'Favoritos ilimitados' : `${favorites.length}/${FREE_MAX_FAVORITES} en plan Gratis`}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn-secondary" id="btn-open-alarm-modal">Alerta de bajada</button>
          <button type="button" class="btn-primary" id="btn-open-add-favorite">+ Fijar parada / trayecto</button>
        </div>
      </div>

      <div class="bento-card commute-widget">
        <div>
          <strong style="font-size:0.9rem">Widget Ida y Vuelta Automático</strong>
          <div style="font-size:0.78rem;color:var(--text-muted)">
            Orden actual: <strong>${activeSlot === 'morning' ? 'Turno Mañana (Ida)' : 'Turno Tarde (Vuelta)'}</strong>
          </div>
        </div>
        <div class="segmented-control" role="group" aria-label="Modo Ida y Vuelta">
          <button type="button" class="seg-btn ${commuteMode === 'auto' ? 'is-active' : ''}" data-commute-mode="auto">Auto</button>
          <button type="button" class="seg-btn ${commuteMode === 'morning' ? 'is-active' : ''}" data-commute-mode="morning">Mañana · Ida</button>
          <button type="button" class="seg-btn ${commuteMode === 'evening' ? 'is-active' : ''}" data-commute-mode="evening">Tarde · Vuelta</button>
        </div>
      </div>

      ${alarmHtml}
      ${smartAlertsHtml}

      <div class="bento-grid">
        ${cardsHtml}
      </div>

      ${proBannerHtml}
    `;
  }

  renderAlertsTab(state) {
    const container = document.getElementById('alerts-view-content');
    if (!container || !state.city) return;

    const { city, reports, delaysMap, alertFilter, confirmedReportIds } = state;

    const lineChipsHtml = city.lines
      .map((line) => {
        const live = delaysMap.get(line.id);
        const sev = live ? live.severity : 'ontime';
        const statusText =
          sev === 'major'
            ? live.stopped
              ? 'Detenido'
              : `+${live.delayMinutes} min`
            : sev === 'minor'
              ? `+${live.delayMinutes || 4} min`
              : 'Normal';
        return `
          <div class="line-health-chip">
            <span class="health-dot ${sev}"></span>
            <span class="mini-code-tag" style="background:${line.color};color:${line.textColor || '#fff'}">${escapeHtml(line.code)}</span>
            <span>${statusText}</span>
          </div>
        `;
      })
      .join('');

    const quickBtnsHtml = REPORT_TYPES.map(
      (rt) => `
        <button type="button" class="quick-report-btn" data-quick-report="${escapeHtml(rt.id)}">
          <span class="health-dot ${rt.severity}"></span>
          <span>${escapeHtml(rt.label)}</span>
        </button>
      `
    ).join('');

    const filteredReports = reports.filter((r) => {
      if (alertFilter === 'official') return r.source === 'official';
      if (alertFilter === 'crowd') return r.source !== 'official';
      return true;
    });

    const reportsHtml =
      filteredReports.length === 0
        ? `<div class="bento-card">No hay incidencias activas en este filtro. Servicio circulando con normalidad en ${escapeHtml(city.name)}.</div>`
        : filteredReports
            .map((rep) => {
              const line = city.lines.find((l) => l.id === rep.lineId);
              const badgeColor = line ? line.color : '#1B4332';
              const isConfirmed = confirmedReportIds.includes(rep.id);
              return `
                <article class="bento-card alert-card">
                  <div class="alert-card-top">
                    <div style="display:flex;align-items:center;gap:8px">
                      <span class="line-badge" style="--line-color:${badgeColor};--line-fg:#FFFFFF">${escapeHtml(rep.lineCode)}</span>
                      <div>
                        <strong style="font-size:0.9rem">${escapeHtml(rep.title)}</strong>
                        <div style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(rep.stopName)} · ${formatAgeLabel(rep.minutesAgo, rep.createdAt)}</div>
                      </div>
                    </div>
                    <span class="alert-source-tag ${rep.source === 'official' ? 'is-official' : ''}">
                      ${rep.source === 'official' ? 'Aviso oficial' : 'Viajero'}
                    </span>
                  </div>
                  ${rep.description ? `<div style="font-size:0.82rem;color:var(--text-muted)">${escapeHtml(rep.description)}</div>` : ''}
                  <div class="alert-card-footer">
                    <span>Confirmado por <strong>${rep.confirmations || 1}</strong> viajeros (últimos 30 min)</span>
                    <button type="button" class="btn-confirm-report ${isConfirmed ? 'is-confirmed' : ''}" data-confirm-report="${escapeHtml(rep.id)}">
                      ${isConfirmed ? '✓ Confirmado' : '✓ Confirmar'}
                    </button>
                  </div>
                </article>
              `;
            })
            .join('');

    container.innerHTML = `
      <div class="page-head">
        <div>
          <h2 class="page-title">Alertas &amp; Estado de la Red · ${escapeHtml(city.name)}</h2>
          <p class="page-subtitle">Incidencias oficiales y reportes colaborativos en tiempo real que ajustan las salidas del mapa.</p>
        </div>
      </div>

      <div class="bento-card">
        <div class="section-mini-title" style="margin-bottom:8px">Estado actual de líneas</div>
        <div class="line-health-strip">${lineChipsHtml}</div>
      </div>

      <div class="bento-card">
        <div class="section-mini-title" style="margin-bottom:8px">Reportar incidencia en 1 toque</div>
        <div class="quick-report-grid">${quickBtnsHtml}</div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <h3 class="section-mini-title">Avisos recientes (${filteredReports.length})</h3>
        <div class="segmented-control">
          <button type="button" class="seg-btn ${alertFilter === 'all' ? 'is-active' : ''}" data-alert-filter="all">Todas</button>
          <button type="button" class="seg-btn ${alertFilter === 'official' ? 'is-active' : ''}" data-alert-filter="official">Oficiales</button>
          <button type="button" class="seg-btn ${alertFilter === 'crowd' ? 'is-active' : ''}" data-alert-filter="crowd">Viajeros</button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:10px">
        ${reportsHtml}
      </div>
    `;
  }

  renderPlannerTab(state) {
    const container = document.getElementById('planner-view-content');
    if (!container || !state.city) return;

    const { city, plannerOriginId, plannerDestId, fareProfile, delaysMap } = state;
    const stopOptions = city.stops
      .filter((s) => s.zone !== 'LD')
      .map(
        (s) =>
          `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${s.modes.map((m) => MODE_LABELS[m] || m).join('/')})</option>`
      )
      .join('');

    const routes = planMultimodalRoute(city, plannerOriginId, plannerDestId, Date.now(), delaysMap, fareProfile);

    const fareButtonsHtml = FARE_PROFILES.map(
      (fp) => `
        <button type="button" class="fare-option-btn ${fareProfile === fp.id ? 'is-active' : ''}" data-fare-profile="${fp.id}">
          <div style="font-size:0.84rem;font-weight:800">${escapeHtml(fp.name)}</div>
          <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">${escapeHtml(fp.badge)}</div>
        </button>
      `
    ).join('');

    const routesHtml =
      plannerOriginId === plannerDestId
        ? `<div class="bento-card">Selecciona un origen y destino distintos para calcular la ruta multimodal.</div>`
        : routes.length === 0
          ? `<div class="bento-card">No se encontró conexión directa entre esas paradas. Prueba con otra estación intercambiador.</div>`
          : routes
              .map((route, idx) => {
                const legsHtml = route.legs
                  .map((leg) => {
                    if (leg.type === 'walk') {
                      return `
                        <div class="route-leg-item">
                          <span class="line-badge" style="--line-color:#F59E0B;--line-fg:#111315">A pie</span>
                          <div>
                            <strong>Enlace peatonal</strong> (${leg.distanceMeters} m · ${leg.durationMinutes} min)<br>
                            <span style="color:var(--text-muted)">${escapeHtml(leg.fromStop.name)} → ${escapeHtml(leg.toStop.name)}</span>
                          </div>
                        </div>
                      `;
                    }
                    return `
                      <div class="route-leg-item">
                        <span class="line-badge" style="--line-color:${leg.lineColor};--line-fg:${leg.textColor}">${escapeHtml(leg.lineCode)}</span>
                        <div style="flex:1">
                          <strong>${escapeHtml(leg.lineTag)} · ${escapeHtml(leg.fromStop.name)} → ${escapeHtml(leg.toStop.name)}</strong><br>
                          <span style="color:var(--text-muted)">${leg.stopCount} ${leg.stopCount === 1 ? 'parada' : 'paradas'} · ${leg.durationMinutes} min · ${escapeHtml(leg.platform)}</span>
                          ${leg.alert ? `<div style="color:var(--orange);font-size:0.74rem;margin-top:2px">⚠ ${escapeHtml(leg.alert)}</div>` : ''}
                        </div>
                      </div>
                    `;
                  })
                  .join('');

                return `
                  <article class="bento-card">
                    <div class="route-card-header">
                      <div style="display:flex;align-items:center;gap:8px">
                        <span class="route-tag">${escapeHtml(route.tag)}</span>
                        <strong class="tabular" style="font-size:1.05rem">${route.totalMinutes} min</strong>
                        <span class="tabular" style="font-size:0.82rem;color:var(--text-muted)">${route.departureTime} → ${route.arrivalTime}</span>
                      </div>
                      <div style="display:flex;align-items:center;gap:8px">
                        <strong class="tabular" style="font-size:1rem;color:var(--emerald-fg)">${formatEuro(route.selectedFareEur)}</strong>
                        <button type="button" class="btn-primary" style="height:34px;padding:0 12px;font-size:0.78rem" data-show-route-idx="${idx}">Ver ruta en mapa</button>
                      </div>
                    </div>
                    <div style="font-size:0.78rem;color:var(--text-muted)">
                      ${route.transfers === 0 ? 'Ruta directa sin transbordos' : `${route.transfers} ${route.transfers === 1 ? 'transbordo' : 'transbordos'}`}
                    </div>
                    <div class="route-legs-list">${legsHtml}</div>
                    <div class="fare-comparison-row">
                      <span class="fare-pill ${fareProfile === 'recurrente' ? 'is-selected' : ''}">Abono Recurrente: <strong class="tabular">${formatEuro(route.fares.recurrente)}</strong></span>
                      <span class="fare-pill ${fareProfile === 'abono' ? 'is-selected' : ''}">Tarjeta Transporte: <strong class="tabular">${formatEuro(route.fares.abono)}</strong></span>
                      <span class="fare-pill ${fareProfile === 'sencillo' ? 'is-selected' : ''}">Billete Sencillo: <strong class="tabular">${formatEuro(route.fares.sencillo)}</strong></span>
                    </div>
                  </article>
                `;
              })
              .join('');

    container.innerHTML = `
      <div class="page-head">
        <div>
          <h2 class="page-title">Planificador Multi-Tramo &amp; Tarifas · ${escapeHtml(city.name)}</h2>
          <p class="page-subtitle">Combina Cercanías, Metro y Bus con cálculo de coste según tu abono.</p>
        </div>
      </div>

      <div class="bento-card planner-form-grid">
        <div class="planner-pair-row">
          <div class="field-group">
            <label class="field-label" for="planner-origin-select">Origen</label>
            <select id="planner-origin-select" class="field-select">${stopOptions}</select>
          </div>
          <button type="button" id="btn-planner-swap" class="btn-swap" title="Intercambiar origen y destino" aria-label="Intercambiar origen y destino">⇅</button>
          <div class="field-group">
            <label class="field-label" for="planner-dest-select">Destino</label>
            <select id="planner-dest-select" class="field-select">${stopOptions}</select>
          </div>
        </div>

        <div class="field-group">
          <span class="field-label">Título de transporte para cálculo de tarifa</span>
          <div class="fare-selector-grid">${fareButtonsHtml}</div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px" id="planner-routes-list">
        ${routesHtml}
      </div>
    `;

    const origSel = document.getElementById('planner-origin-select');
    const destSel = document.getElementById('planner-dest-select');
    if (origSel && plannerOriginId) origSel.value = plannerOriginId;
    if (destSel && plannerDestId) destSel.value = plannerDestId;

    this.lastComputedRoutes = routes;
  }

  openModal(title, bodyHtml) {
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    if (!backdrop || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    backdrop.classList.remove('hidden');
  }

  closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    if (backdrop) backdrop.classList.add('hidden');
    this.activeModal = null;
  }

  openCityModal(state) {
    this.activeModal = 'city';
    const packsMap = new Map(state.offlinePacks.map((p) => [p.cityId, p]));
    const gridHtml = CITY_ORDER.map((id) => {
      const c = SPAIN_NETWORKS[id];
      const isCurrent = c.id === state.city.id;
      const pack = packsMap.get(id);
      return `
        <button type="button" class="city-option-btn ${isCurrent ? 'is-active' : ''}" data-pick-city="${c.id}">
          <div>
            <div style="font-size:0.92rem;font-weight:800">${escapeHtml(c.name)}</div>
            <div style="font-size:0.74rem;color:var(--text-muted)">${escapeHtml(c.region)} · ${c.lines.length} líneas</div>
          </div>
          <span style="font-size:0.72rem;font-weight:700;color:var(--emerald-fg)">
            ${pack ? 'Offline OK' : isCurrent ? 'Activa' : 'Seleccionar'}
          </span>
        </button>
      `;
    }).join('');

    this.openModal(
      'Elegir ciudad o núcleo en España',
      `
        <button type="button" class="btn-secondary" id="btn-modal-gps-city" style="width:100%">Detectar mi núcleo más cercano por GPS</button>
        <div class="city-grid">${gridHtml}</div>
      `
    );
  }

  openAddFavoriteModal(state) {
    this.activeModal = 'favorite';
    const stopOptions = state.city.stops
      .filter((s) => s.zone !== 'LD')
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join('');
    const lineOptions = `<option value="">Todas las líneas de la parada</option>` +
      state.city.lines.map((l) => `<option value="${escapeHtml(l.id)}">${escapeHtml(l.code)} · ${escapeHtml(l.name)}</option>`).join('');

    this.openModal(
      'Fijar parada o trayecto diario',
      `
        <form id="form-add-favorite" style="display:flex;flex-direction:column;gap:11px">
          <div class="field-group">
            <label class="field-label" for="fav-type-select">Tipo de tarjeta</label>
            <select id="fav-type-select" class="field-select">
              <option value="commute">Trayecto diario (Ida y Vuelta automático)</option>
              <option value="stop">Parada o estación individual</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="fav-label-input">Nombre personalizado</label>
            <input id="fav-label-input" class="field-input" type="text" placeholder="Ej: Casa → Trabajo o Estación Abando" required>
          </div>
          <div class="field-group">
            <label class="field-label" for="fav-stop-select">Parada de origen / principal</label>
            <select id="fav-stop-select" class="field-select">${stopOptions}</select>
          </div>
          <div class="field-group" id="fav-dest-group">
            <label class="field-label" for="fav-dest-select">Parada destino (para vuelta automática por la tarde)</label>
            <select id="fav-dest-select" class="field-select">${stopOptions}</select>
          </div>
          <div class="field-group">
            <label class="field-label" for="fav-line-select">Línea preferida (opcional)</label>
            <select id="fav-line-select" class="field-select">${lineOptions}</select>
          </div>
          <div class="field-group">
            <label class="field-label" for="fav-slot-select">Turno habitual</label>
            <select id="fav-slot-select" class="field-select">
              <option value="morning">Mañana (Ida)</option>
              <option value="evening">Tarde (Vuelta)</option>
            </select>
          </div>
          <button type="submit" class="btn-primary">Guardar en Mis Paradas</button>
        </form>
      `
    );

    const destSel = document.getElementById('fav-dest-select');
    if (destSel && state.city.stops[1]) destSel.value = state.city.stops[1].id;
  }

  openQuickReportModal(state, preselectedTypeId = 'delay10') {
    this.activeModal = 'report';
    const typeOptions = REPORT_TYPES.map(
      (rt) => `<option value="${rt.id}" ${rt.id === preselectedTypeId ? 'selected' : ''}>${escapeHtml(rt.label)}</option>`
    ).join('');
    const lineOptions = state.city.lines
      .map((l) => `<option value="${escapeHtml(l.id)}">${escapeHtml(l.code)} · ${escapeHtml(l.name)}</option>`)
      .join('');
    const stopOptions = state.city.stops
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join('');

    this.openModal(
      'Publicar aviso rápido de viajeros',
      `
        <form id="form-quick-report" style="display:flex;flex-direction:column;gap:11px">
          <div class="field-group">
            <label class="field-label" for="rep-type-select">Tipo de incidencia</label>
            <select id="rep-type-select" class="field-select">${typeOptions}</select>
          </div>
          <div class="field-group">
            <label class="field-label" for="rep-line-select">Línea afectada</label>
            <select id="rep-line-select" class="field-select">${lineOptions}</select>
          </div>
          <div class="field-group">
            <label class="field-label" for="rep-stop-select">Estación / parada</label>
            <select id="rep-stop-select" class="field-select">${stopOptions}</select>
          </div>
          <div class="field-group">
            <label class="field-label" for="rep-note-input">Detalle opcional para otros viajeros</label>
            <input id="rep-note-input" class="field-input" type="text" placeholder="Ej: Detenido 5 min antes de entrar al túnel">
          </div>
          <button type="submit" class="btn-primary">Publicar y actualizar red en vivo</button>
        </form>
      `
    );

    const stopSel = document.getElementById('rep-stop-select');
    if (stopSel && state.selectedStopId) stopSel.value = state.selectedStopId;
  }

  openAlarmModal(state, preselectedStopId = null) {
    this.activeModal = 'alarm';
    const stopOptions = state.city.stops
      .filter((s) => s.zone !== 'LD')
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join('');
    const lineOptions = state.city.lines
      .map((l) => `<option value="${escapeHtml(l.id)}">${escapeHtml(l.code)} · ${escapeHtml(l.name)}</option>`)
      .join('');

    this.openModal(
      'Alerta de bajada / transbordo',
      `
        <form id="form-arm-alarm" style="display:flex;flex-direction:column;gap:11px">
          <p style="margin:0;font-size:0.83rem;color:var(--text-muted)">
            Activa un aviso por vibración y timbre local offline <strong>1 parada antes</strong> de llegar a tu destino.
          </p>
          <div class="field-group">
            <label class="field-label" for="alarm-stop-select">Parada donde debes bajar</label>
            <select id="alarm-stop-select" class="field-select">${stopOptions}</select>
          </div>
          <div class="field-group">
            <label class="field-label" for="alarm-line-select">Línea en la que viajas</label>
            <select id="alarm-line-select" class="field-select">${lineOptions}</select>
          </div>
          <div class="field-group">
            <label class="field-label" for="alarm-stops-count">Paradas que faltan hasta tu destino</label>
            <select id="alarm-stops-count" class="field-select">
              <option value="2">2 paradas (avisa en la siguiente)</option>
              <option value="3" selected>3 paradas</option>
              <option value="4">4 paradas</option>
              <option value="5">5 paradas</option>
            </select>
          </div>
          <button type="submit" class="btn-primary">Activar alerta de bajada</button>
        </form>
      `
    );

    const stopSel = document.getElementById('alarm-stop-select');
    if (stopSel && (preselectedStopId || state.selectedStopId)) {
      stopSel.value = preselectedStopId || state.selectedStopId;
    }
  }

  openProModal(state, reasonMessage = '') {
    this.activeModal = 'pro';
    const lic = getLicenseState();
    const proActive = isPro();
    const pack = state.offlinePacks.find((p) => p.cityId === state.city.id);

    const benefitsHtml = PRO_BENEFITS.map(
      (b) => `
        <div style="display:flex;gap:8px;align-items:flex-start;font-size:0.82rem">
          <span style="color:var(--emerald-fg);font-weight:800">✓</span>
          <div><strong>${escapeHtml(b.title)}:</strong> <span style="color:var(--text-muted)">${escapeHtml(b.desc)}</span></div>
        </div>
      `
    ).join('');

    const plansHtml = PRO_PLANS.map(
      (p, idx) => `
        <div class="pro-plan-card ${idx === 0 ? 'is-featured' : ''}">
          <div>
            <div style="font-size:0.86rem;font-weight:800">${escapeHtml(p.title)}</div>
            <div style="font-size:0.74rem;color:var(--text-muted)">${escapeHtml(p.periodLabel)}</div>
          </div>
          <div style="text-align:right">
            <div class="tabular" style="font-size:1.05rem;font-weight:800;color:var(--emerald-fg)">${escapeHtml(p.priceLabel)}</div>
            <button type="button" class="btn-primary" style="height:30px;padding:0 10px;font-size:0.74rem;margin-top:4px" data-activate-demo-plan="${p.id}">
              Probar PRO
            </button>
          </div>
        </div>
      `
    ).join('');

    const offlinePackSection = proActive
      ? `
        <div class="bento-card" style="background:var(--surface-muted)">
          <strong style="font-size:0.88rem">Descarga 100% Offline (${escapeHtml(state.city.name)})</strong>
          <p style="margin:4px 0 10px;font-size:0.78rem;color:var(--text-muted)">
            ${
              pack
                ? `Descargado (${pack.stopsCount} paradas · ${pack.linesCount} líneas · ${pack.sizeKb} KB). Listo para consultar en túneles sin cobertura.`
                : 'Guarda horarios completos 24h y red en IndexedDB para consultarlos sin cobertura.'
            }
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn-primary" id="btn-download-offline-pack">${pack ? 'Actualizar pack offline' : `Descargar ${escapeHtml(state.city.name)} offline`}</button>
            ${pack ? '<button type="button" class="btn-secondary" id="btn-delete-offline-pack">Borrar pack</button>' : ''}
          </div>
        </div>
      `
      : '';

    const statusHeader = proActive
      ? `
        <div class="bento-card" style="background:var(--emerald-soft);border-color:var(--emerald-fg)">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <div>
              <strong>VíaLibre PRO Activo</strong>
              <div style="font-size:0.76rem;color:var(--text-muted)">Licencia: <span class="tabular">${escapeHtml(lic.key || 'ATPRO-2026-DEMO')}</span></div>
            </div>
            <button type="button" class="btn-secondary" id="btn-deactivate-pro">Volver a Gratis</button>
          </div>
        </div>
      `
      : '';

    this.openModal(
      proActive ? 'VíaLibre PRO & Red Offline' : 'Pásate a VíaLibre PRO',
      `
        ${reasonMessage ? `<div class="bento-card" style="background:var(--amber-soft);border-color:var(--amber);font-size:0.82rem;font-weight:600">${escapeHtml(reasonMessage)}</div>` : ''}
        ${statusHeader}
        ${offlinePackSection}
        <div style="display:flex;flex-direction:column;gap:7px">${benefitsHtml}</div>
        ${!proActive ? `<div class="pro-plan-grid">${plansHtml}</div>` : ''}
        ${
          !proActive
            ? `
              <form id="form-license-key" style="display:flex;gap:8px;margin-top:4px">
                <input id="license-key-input" class="field-input" type="text" placeholder="Clave de licencia (ej: ATPRO-2026-DEMO)" autocomplete="off">
                <button type="submit" class="btn-secondary">Activar</button>
              </form>
            `
            : ''
        }
      `
    );
  }
}
