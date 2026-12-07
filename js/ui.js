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
  planMultimodalRoute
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
      if (state.feedStatus.mode === 'offline') {
        statusPill.classList.add('is-offline');
        statusText.textContent = hasPack ? 'Túnel Offline' : 'Sin red';
      } else {
        statusPill.classList.remove('is-offline');
        statusText.textContent = state.feedStatus.rtConnected ? 'GTFS-RT' : 'En vivo';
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

  renderMapSheet(state) {
    const container = document.getElementById('map-sheet-body');
    if (!container || !state.city) return;

    const { city, selectedStopId, modeFilter, searchQuery, favorites, delaysMap, offlinePacks } = state;
    const isOfflinePackReady = offlinePacks.some((p) => p.cityId === city.id);
    const nowMs = Date.now();
    const q = (searchQuery || '').trim().toLowerCase();

    const selectedStop = city.stops.find((s) => s.id === selectedStopId) || city.stops[0];
    const isPinned = favorites.some((f) => f.stopId === selectedStop.id);

    const departures = getStopDepartures(city, selectedStop.id, nowMs, delaysMap, {
      limit: 8,
      modeFilter,
      isOffline: state.feedStatus.mode === 'offline' && isOfflinePackReady
    });

    const filteredStops = city.stops.filter((stop) => {
      if (modeFilter !== 'all' && !stop.modes.includes(modeFilter)) return false;
      if (!q) return true;
      const stopLines = city.lines.filter((l) => l.stops.includes(stop.id));
      return (
        stop.name.toLowerCase().includes(q) ||
        stopLines.some((l) => l.code.toLowerCase().includes(q) || l.name.toLowerCase().includes(q))
      );
    });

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
                  <span class="line-badge" style="--line-color:${dep.color};--line-fg:${dep.textColor}">${escapeHtml(dep.code)}</span>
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

    const stopsListHtml = filteredStops
      .slice(0, 12)
      .map((stop) => {
        const stopLines = city.lines.filter((l) => l.stops.includes(stop.id));
        const tags = stopLines
          .map(
            (l) =>
              `<span class="mini-code-tag" style="background:${l.color};color:${l.textColor || '#fff'}">${escapeHtml(l.code)}</span>`
          )
          .join('');
        return `
          <button type="button" class="stop-mini-card ${stop.id === selectedStop.id ? 'is-selected' : ''}" data-select-stop="${escapeHtml(stop.id)}">
            <div>
              <div class="stop-mini-name">${escapeHtml(stop.name)}</div>
              <div class="stop-mini-lines">${tags}</div>
            </div>
            <span class="tabular" style="font-size:0.75rem;color:var(--text-muted)">Zona ${escapeHtml(stop.zone)}</span>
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

      <h3 class="section-mini-title">Estaciones y paradas (${filteredStops.length})</h3>
      <div class="stops-mini-grid">
        ${stopsListHtml || '<div class="bento-card">No se encontraron paradas para tu búsqueda.</div>'}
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
