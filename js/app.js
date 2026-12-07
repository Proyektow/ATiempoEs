/**
 * Punto de entrada y controlador principal de ATiempoEs.
 */

import { SPAIN_NETWORKS, REPORT_TYPES } from './data-spain.js';
import * as db from './db.js';
import * as gtfs from './gtfs-engine.js';
import { LiveFeedEngine } from './live-feed.js';
import { TransitMap } from './map.js';
import {
  isPro,
  activateDemoPro,
  activateLicenseKey,
  deactivatePro,
  downloadCityOfflinePack,
  hasFeature
} from './licensing.js';
import {
  loadCityFavorites,
  addFavoriteItem,
  removeFavoriteItem,
  toggleStopPin,
  ArrivalAlarmManager
} from './favorites.js';
import { UIManager } from './ui.js';

const HASH_TO_TAB = {
  '#mapa': 'map',
  '#paradas': 'favorites',
  '#alertas': 'alerts',
  '#ruta': 'planner'
};

const TAB_TO_HASH = {
  map: '#mapa',
  favorites: '#paradas',
  alerts: '#alertas',
  planner: '#ruta'
};

class ATiempoApp {
  constructor() {
    this.liveFeed = new LiveFeedEngine();
    this.map = null;
    this.ui = new UIManager(this);
    this.alarmManager = new ArrivalAlarmManager((alarmState) => {
      this.state.alarmState = alarmState;
      this.renderActiveViews();
    });

    this.state = {
      cityId: db.getPref('city_id', 'madrid'),
      city: SPAIN_NETWORKS.madrid,
      activeTab: 'map',
      theme: db.getPref('theme', 'light'),
      modeFilter: db.getPref('mode_filter', 'all'),
      commuteMode: db.getPref('commute_mode', 'auto'),
      fareProfile: db.getPref('fare_profile', 'abono'),
      alertFilter: 'all',
      searchQuery: '',
      searchOpen: false,
      recentSearches: db.getPref('recent_searches', []),
      nominatimResults: [],
      nominatimLoading: false,
      userCoords: null,
      nearbyActive: false,
      selectedStopId: null,
      selectedLineId: null,
      selectedLineDirection: 0,
      expandedThermoStopId: null,
      selectedVehicleId: null,
      followingVehicleId: null,
      liveVehicles: [],
      plannerOriginId: null,
      plannerDestId: null,
      activeRoute: null,
      favorites: [],
      reports: [],
      confirmedReportIds: db.getPref('confirmed_reports', []),
      offlinePacks: [],
      delaysMap: new Map(),
      feedStatus: this.liveFeed.getFeedStatus(),
      liveVehicleCount: 0,
      alarmState: null
    };

    this.deferredInstallPrompt = null;
    this.rafId = null;
    this.lastFrameAt = 0;
    this.lastThermoRefreshAt = 0;
    this.countdownTimer = null;
    this.nominatimTimer = null;
    this.nominatimController = null;
    this.nearbyWatchId = null;
  }

  async init() {
    await db.initDB();

    if (!SPAIN_NETWORKS[this.state.cityId]) {
      this.state.cityId = 'madrid';
    }
    this.state.city = SPAIN_NETWORKS[this.state.cityId];

    if (this.state.theme === 'oled' && !isPro()) {
      this.state.theme = 'dark';
      db.setPref('theme', 'dark');
    }
    this.applyTheme(this.state.theme);

    this.state.offlinePacks = await db.getOfflinePacks();
    await this.loadCityData(this.state.cityId);

    const hashTab = HASH_TO_TAB[window.location.hash];
    if (hashTab) this.state.activeTab = hashTab;

    this.map = new TransitMap('transit-map', {
      onSelectStop: (stopId) => this.selectStop(stopId),
      onSelectLine: (lineId) => this.openLineView(lineId),
      onSelectVehicle: (veh) => this.selectVehicle(veh),
      onFollowStop: () => {
        this.state.followingVehicleId = null;
        this.ui.renderVehicleFloatingCard(this.state);
      }
    });

    this.map.init(this.state.city, this.state.theme);
    this.map.renderNetwork(this.state.city, this.state.modeFilter, this.state.selectedStopId, true);

    this.bindGlobalEvents();
    this.ui.setActiveTab(this.state.activeTab);
    this.ui.setModeFilterButtons(this.state.modeFilter);
    this.syncLiveVehiclesNow();
    this.renderAll();

    // Sincronización inicial GTFS-RT / OpenData no bloqueante
    this.liveFeed.syncLiveFeeds(this.state.city).then((status) => {
      this.state.feedStatus = status;
      this.ui.updateHeader(this.state);
    });

    this.startVehicleLoop();
    this.startCountdownRefresh();
    this.registerServiceWorker();
  }

  async loadCityData(cityId) {
    const city = SPAIN_NETWORKS[cityId] || SPAIN_NETWORKS.madrid;
    this.state.cityId = city.id;
    this.state.city = city;
    db.setPref('city_id', city.id);

    // Seed initial alerts once per city if none exist in IndexedDB
    const seededAlertsMap = db.getPref('seeded_alert_cities', {});
    let reports = await db.getReports(city.id);
    if (reports.length === 0 && !seededAlertsMap[city.id] && Array.isArray(city.seedAlerts)) {
      const now = Date.now();
      for (const s of city.seedAlerts) {
        await db.putReport({
          ...s,
          createdAt: now - (s.minutesAgo || 10) * 60000
        });
      }
      seededAlertsMap[city.id] = true;
      db.setPref('seeded_alert_cities', seededAlertsMap);
      reports = await db.getReports(city.id);
    }

    this.state.reports = reports;
    this.state.favorites = await loadCityFavorites(city);
    this.state.delaysMap = this.liveFeed.updateLiveDelaysFromReports(city, reports);
    this.state.selectedStopId = city.stops[0] ? city.stops[0].id : null;
    this.state.selectedLineId = null;
    this.state.selectedLineDirection = 0;
    this.state.expandedThermoStopId = null;
    this.state.selectedVehicleId = null;
    this.state.followingVehicleId = null;
    this.state.plannerOriginId = city.stops[0] ? city.stops[0].id : null;
    this.state.plannerDestId = city.stops[Math.min(2, city.stops.length - 1)]?.id || city.stops[1]?.id || null;
    this.state.activeRoute = null;

    await db.saveNetworkToCache(city);
  }

  async switchCity(cityId) {
    if (!SPAIN_NETWORKS[cityId]) return;
    await this.loadCityData(cityId);
    if (this.map) {
      this.map.clearPlannedRoute();
      this.map.clearHighlightedLine();
      this.map.clearPlacePin();
      this.map.renderNetwork(this.state.city, this.state.modeFilter, this.state.selectedStopId, true);
    }
    this.syncLiveVehiclesNow();
    this.ui.renderRouteOverlayBanner(null);
    this.ui.renderVehicleFloatingCard(this.state);
    this.renderAll();
    this.liveFeed.syncLiveFeeds(this.state.city).then((status) => {
      this.state.feedStatus = status;
      this.ui.updateHeader(this.state);
    });
    this.ui.showToast(`Red activa: ${this.state.city.name}`);
  }

  selectStop(stopId, focusOnMap = true) {
    const stop = this.state.city.stops.find((s) => s.id === stopId);
    if (!stop) return;
    this.state.selectedStopId = stop.id;
    this.state.selectedLineId = null;
    this.state.expandedThermoStopId = null;
    if (this.map) {
      this.map.clearHighlightedLine();
      this.map.renderNetwork(this.state.city, this.state.modeFilter, stop.id, false);
      if (focusOnMap) this.map.focusStop(stop);
    }
    this.ui.renderMapSheet(this.state);
  }

  openLineView(lineId, direction = 0, focusOnMap = true) {
    const line = this.state.city.lines.find((l) => l.id === lineId);
    if (!line) return;
    this.state.selectedLineId = line.id;
    this.state.selectedLineDirection = direction === 1 ? 1 : 0;
    this.state.expandedThermoStopId = null;
    this.state.searchOpen = false;
    this.ui.renderUniversalSearch(this.state);
    if (this.map) {
      this.map.highlightLine(this.state.city, line.id, this.state.selectedLineDirection, focusOnMap);
      this.map.renderNetwork(this.state.city, this.state.modeFilter, this.state.selectedStopId, false);
    }
    this.ui.renderMapSheet(this.state);
  }

  closeLineView() {
    this.state.selectedLineId = null;
    this.state.expandedThermoStopId = null;
    if (this.map) {
      this.map.clearHighlightedLine();
      this.map.renderNetwork(this.state.city, this.state.modeFilter, this.state.selectedStopId, false);
    }
    this.ui.renderMapSheet(this.state);
  }

  selectVehicle(veh) {
    if (!veh) return;
    this.state.selectedVehicleId = veh.id;
    if (this.map) {
      this.map.setSelectedVehicle(veh.id);
    }
    this.ui.renderVehicleFloatingCard(this.state);
  }

  toggleFollowVehicle() {
    if (!this.state.selectedVehicleId) return;
    if (this.state.followingVehicleId === this.state.selectedVehicleId) {
      this.state.followingVehicleId = null;
      if (this.map) this.map.stopFollowingVehicle();
      this.ui.showToast('Seguimiento desactivado.');
    } else {
      this.state.followingVehicleId = this.state.selectedVehicleId;
      if (this.map) this.map.followVehicle(this.state.selectedVehicleId);
      this.ui.showToast('Siguiendo vehículo en tiempo real.');
    }
    this.ui.renderVehicleFloatingCard(this.state);
  }

  pushRecentSearch(query) {
    const clean = String(query || '').trim();
    if (clean.length < 2) return;
    const filtered = this.state.recentSearches.filter((q) => q.toLowerCase() !== clean.toLowerCase());
    this.state.recentSearches = [clean, ...filtered].slice(0, 6);
    db.setPref('recent_searches', this.state.recentSearches);
  }

  triggerNominatimSearch(query) {
    if (this.nominatimTimer) clearTimeout(this.nominatimTimer);
    if (this.nominatimController) {
      this.nominatimController.abort();
      this.nominatimController = null;
    }

    const clean = String(query || '').trim();
    if (clean.length < 3 || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      this.state.nominatimResults = [];
      this.state.nominatimLoading = false;
      return;
    }

    this.state.nominatimLoading = true;
    this.nominatimTimer = setTimeout(async () => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      this.nominatimController = controller;
      const results = await gtfs.searchNominatimSpain(clean, controller ? controller.signal : null);
      if (controller && controller.signal.aborted) return;
      this.state.nominatimResults = results;
      this.state.nominatimLoading = false;
      if (this.state.searchOpen) {
        this.ui.renderUniversalSearch(this.state);
      }
    }, 280);
  }

  enableNearbyWatch() {
    this.state.nearbyActive = true;
    this.state.selectedLineId = null;
    this.ui.renderUniversalSearch(this.state);

    if (!navigator.geolocation) {
      this.state.userCoords = { lat: this.state.city.center[0], lng: this.state.city.center[1] };
      this.ui.renderMapSheet(this.state);
      this.ui.showToast('Paradas ordenadas desde el centro (GPS no disponible).');
      return;
    }

    if (this.nearbyWatchId !== null) {
      this.ui.renderMapSheet(this.state);
      return;
    }

    this.ui.showToast('Activando ubicación en vivo...');
    this.nearbyWatchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        this.state.userCoords = { lat: latitude, lng: longitude };
        if (this.map) this.map.setUserLocation(latitude, longitude);
        this.ui.renderMapSheet(this.state);
        if (this.state.searchOpen) this.ui.renderUniversalSearch(this.state);
      },
      () => {
        if (!this.state.userCoords) {
          this.state.userCoords = { lat: this.state.city.center[0], lng: this.state.city.center[1] };
          this.ui.renderMapSheet(this.state);
        }
        this.ui.showToast('Sin permiso GPS: mostrando distancias desde el centro de la red.');
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 5000 }
    );
  }

  applyTheme(theme) {
    this.state.theme = theme;
    db.setPref('theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#1B4332' : theme === 'oled' ? '#000000' : '#111315');
    }
    if (this.map) {
      this.map.setTheme(theme);
      this.map.renderNetwork(this.state.city, this.state.modeFilter, this.state.selectedStopId, false);
      if (this.state.selectedLineId) {
        this.map.highlightLine(this.state.city, this.state.selectedLineId, this.state.selectedLineDirection, false);
      }
    }
  }

  cycleTheme() {
    const order = isPro() ? ['light', 'dark', 'oled'] : ['light', 'dark'];
    const idx = order.indexOf(this.state.theme);
    const next = order[(idx + 1) % order.length];
    this.applyTheme(next);
    const labels = { light: 'Modo claro', dark: 'Modo oscuro grafito', oled: 'Modo oscuro OLED PRO' };
    this.ui.showToast(labels[next]);
  }

  switchTab(tabId) {
    if (!TAB_TO_HASH[tabId]) return;
    this.state.activeTab = tabId;
    this.ui.setActiveTab(tabId);
    if (window.location.hash !== TAB_TO_HASH[tabId]) {
      history.replaceState(null, '', TAB_TO_HASH[tabId]);
    }
    if (tabId === 'map' && this.map) {
      this.map.invalidateSize();
    }
    this.renderActiveViews();
  }

  renderActiveViews() {
    this.ui.updateHeader(this.state);
    if (this.state.activeTab === 'map') {
      this.ui.renderUniversalSearch(this.state);
      this.ui.renderVehicleFloatingCard(this.state);
      this.ui.renderMapSheet(this.state);
    } else if (this.state.activeTab === 'favorites') {
      this.ui.renderFavoritesTab(this.state);
    } else if (this.state.activeTab === 'alerts') {
      this.ui.renderAlertsTab(this.state);
    } else if (this.state.activeTab === 'planner') {
      this.ui.renderPlannerTab(this.state);
    }
  }

  renderAll() {
    this.ui.updateHeader(this.state);
    this.ui.renderUniversalSearch(this.state);
    this.ui.renderVehicleFloatingCard(this.state);
    this.ui.renderMapSheet(this.state);
    this.ui.renderFavoritesTab(this.state);
    this.ui.renderAlertsTab(this.state);
    this.ui.renderPlannerTab(this.state);
  }

  syncLiveVehiclesNow() {
    const vehicles = this.liveFeed.getVehicles(this.state.city, Date.now(), this.state.modeFilter);
    this.state.liveVehicles = vehicles;
    this.state.liveVehicleCount = vehicles.length;
    if (this.map) {
      this.map.setTargetVehicles(vehicles);
    }
    const counter = document.getElementById('live-vehicles-count');
    if (counter) counter.textContent = `${vehicles.length} en ruta`;
  }

  startVehicleLoop() {
    const tick = (timestamp) => {
      if (this.state.activeTab === 'map' && !document.hidden) {
        if (timestamp - this.lastFrameAt >= 420) {
          this.lastFrameAt = timestamp;
          this.syncLiveVehiclesNow();
          if (this.state.selectedVehicleId) {
            this.ui.renderVehicleFloatingCard(this.state);
          }
          if (this.state.selectedLineId && timestamp - this.lastThermoRefreshAt >= 1600) {
            this.lastThermoRefreshAt = timestamp;
            this.ui.renderMapSheet(this.state);
          }
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  startCountdownRefresh() {
    this.countdownTimer = setInterval(() => {
      if (this.state.activeTab === 'map') {
        this.ui.renderMapSheet(this.state);
      } else if (this.state.activeTab === 'favorites') {
        this.ui.renderFavoritesTab(this.state);
      }
    }, 15000);
  }

  locateUser(switchToNearestCity = false) {
    if (!navigator.geolocation) {
      this.ui.showToast('Geolocalización no disponible en este navegador.');
      return;
    }
    this.ui.showToast('Localizando posición...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        if (switchToNearestCity) {
          const nearest = gtfs.findNearestCity(latitude, longitude, SPAIN_NETWORKS);
          if (nearest.cityId !== this.state.cityId) {
            await this.switchCity(nearest.cityId);
          }
        }
        if (this.map) {
          this.map.setUserLocation(latitude, longitude);
        }
        const nearStops = gtfs.findNearestStops(this.state.city, latitude, longitude, 1);
        if (nearStops[0]) {
          this.selectStop(nearStops[0].id);
          this.ui.showToast(`Parada cercana: ${nearStops[0].name}`);
        }
      },
      () => {
        this.ui.showToast('No se pudo obtener permiso GPS. Elige tu núcleo manualmente.');
      },
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 }
    );
  }

  async handleQuickReportSubmit(typeId, lineId, stopId, note) {
    const rt = REPORT_TYPES.find((t) => t.id === typeId) || REPORT_TYPES[1];
    const line = this.state.city.lines.find((l) => l.id === lineId) || this.state.city.lines[0];
    const stop = this.state.city.stops.find((s) => s.id === stopId) || this.state.city.stops[0];

    const report = {
      id: `rep-${this.state.city.id}-${Date.now()}`,
      cityId: this.state.city.id,
      lineId: line.id,
      lineCode: line.code,
      stopId: stop.id,
      stopName: stop.name,
      typeId: rt.id,
      title: `${rt.label} en ${line.code}`,
      description: note || `Aviso de viajero en ${stop.name}.`,
      source: 'crowd',
      severity: rt.severity,
      delayMinutes: rt.delayMinutes,
      confirmations: 1,
      createdAt: Date.now()
    };

    await db.putReport(report);
    this.state.reports = await db.getReports(this.state.city.id);
    this.state.delaysMap = this.liveFeed.updateLiveDelaysFromReports(this.state.city, this.state.reports);
    this.ui.closeModal();
    this.renderAll();
    this.ui.showToast(`Aviso publicado en ${line.code}. Tiempos actualizados.`);
  }

  async handleConfirmReport(reportId) {
    const target = this.state.reports.find((r) => r.id === reportId);
    if (!target) return;

    if (this.state.confirmedReportIds.includes(reportId)) {
      this.ui.showToast('Ya habías confirmado este aviso.');
      return;
    }

    target.confirmations = (target.confirmations || 1) + 1;
    target.createdAt = Date.now();
    await db.putReport(target);

    this.state.confirmedReportIds = [...this.state.confirmedReportIds, reportId];
    db.setPref('confirmed_reports', this.state.confirmedReportIds);
    this.state.reports = await db.getReports(this.state.city.id);
    this.state.delaysMap = this.liveFeed.updateLiveDelaysFromReports(this.state.city, this.state.reports);
    this.renderActiveViews();
    this.ui.showToast('Confirmación registrada para otros viajeros.');
  }

  bindGlobalEvents() {
    // Navigation tabs & delegated UI actions
    document.addEventListener('click', async (e) => {
      const tabBtn = e.target.closest('[data-tab]');
      if (tabBtn) {
        this.switchTab(tabBtn.dataset.tab);
        return;
      }

      // Close search dropdown when clicking outside search bar & panel
      if (
        this.state.searchOpen &&
        !e.target.closest('.sheet-search-row') &&
        !e.target.closest('#universal-search-panel')
      ) {
        this.state.searchOpen = false;
        this.ui.renderUniversalSearch(this.state);
      }

      const modeChip = e.target.closest('#mode-filters .filter-chip');
      if (modeChip) {
        this.state.modeFilter = modeChip.dataset.mode;
        db.setPref('mode_filter', this.state.modeFilter);
        this.ui.setModeFilterButtons(this.state.modeFilter);
        if (this.map) {
          this.map.renderNetwork(this.state.city, this.state.modeFilter, this.state.selectedStopId, false);
        }
        this.syncLiveVehiclesNow();
        this.ui.renderMapSheet(this.state);
        return;
      }

      // Universal Search actions
      if (e.target.closest('#btn-clear-search')) {
        this.state.searchQuery = '';
        this.state.nominatimResults = [];
        this.state.nominatimLoading = false;
        const inputEl = document.getElementById('stop-search-input');
        if (inputEl) {
          inputEl.value = '';
          inputEl.focus();
        }
        this.state.searchOpen = true;
        this.ui.renderUniversalSearch(this.state);
        return;
      }

      if (e.target.closest('#btn-nearby-stops') || e.target.closest('#btn-search-nearby-inline')) {
        this.state.searchOpen = false;
        this.enableNearbyWatch();
        return;
      }

      const recentBtn = e.target.closest('[data-recent-query]');
      if (recentBtn) {
        const q = recentBtn.dataset.recentQuery;
        const inputEl = document.getElementById('stop-search-input');
        if (inputEl) inputEl.value = q;
        this.state.searchQuery = q;
        this.state.searchOpen = true;
        this.triggerNominatimSearch(q);
        this.ui.renderUniversalSearch(this.state);
        return;
      }

      const pickSearchStop = e.target.closest('[data-pick-search-stop]');
      if (pickSearchStop) {
        const [cityId, stopId] = pickSearchStop.dataset.pickSearchStop.split('::');
        this.pushRecentSearch(this.state.searchQuery || stopId);
        this.state.searchOpen = false;
        if (cityId && cityId !== this.state.cityId) {
          await this.switchCity(cityId);
        }
        this.selectStop(stopId, true);
        this.ui.renderUniversalSearch(this.state);
        return;
      }

      const pickSearchLine = e.target.closest('[data-pick-search-line]');
      if (pickSearchLine) {
        const [cityId, lineId] = pickSearchLine.dataset.pickSearchLine.split('::');
        this.pushRecentSearch(this.state.searchQuery || lineId);
        this.state.searchOpen = false;
        if (cityId && cityId !== this.state.cityId) {
          await this.switchCity(cityId);
        }
        this.openLineView(lineId, 0, true);
        return;
      }

      const pickSearchPlace = e.target.closest('[data-pick-search-place]');
      if (pickSearchPlace) {
        const place = (this.state.nominatimResults || []).find((p) => p.id === pickSearchPlace.dataset.pickSearchPlace);
        if (place) {
          this.pushRecentSearch(place.name);
          this.state.searchOpen = false;
          this.ui.renderUniversalSearch(this.state);
          const nearestCity = gtfs.findNearestCity(place.lat, place.lng, SPAIN_NETWORKS);
          if (nearestCity.cityId !== this.state.cityId) {
            await this.switchCity(nearestCity.cityId);
          }
          if (this.map) {
            this.map.setPlacePin(place);
          }
          const nearStops = gtfs.findNearestStops(this.state.city, place.lat, place.lng, 1);
          if (nearStops[0]) {
            this.state.plannerDestId = nearStops[0].id;
            this.selectStop(nearStops[0].id, false);
            this.ui.showToast(`${place.name} · Parada más cercana: ${nearStops[0].name} (${gtfs.formatDistanceMeters(nearStops[0].distanceMeters)})`);
          }
        }
        return;
      }

      // Line thermometer & line opening
      const openLineBtn = e.target.closest('[data-open-line]');
      if (openLineBtn) {
        this.openLineView(openLineBtn.dataset.openLine, 0, true);
        return;
      }

      if (e.target.closest('#btn-close-line-view')) {
        this.closeLineView();
        return;
      }

      const dirBtn = e.target.closest('[data-line-direction]');
      if (dirBtn && this.state.selectedLineId) {
        this.openLineView(this.state.selectedLineId, Number(dirBtn.dataset.lineDirection), true);
        return;
      }

      const thermoStopBtn = e.target.closest('[data-thermo-stop]');
      if (thermoStopBtn) {
        const stopId = thermoStopBtn.dataset.thermoStop;
        this.state.expandedThermoStopId = this.state.expandedThermoStopId === stopId ? null : stopId;
        this.state.selectedStopId = stopId;
        const stop = this.state.city.stops.find((s) => s.id === stopId);
        if (stop && this.map) {
          this.map.updateSelectedStopHighlight(this.state.city, stopId);
          this.map.focusStop(stop, 13);
        }
        this.ui.renderMapSheet(this.state);
        return;
      }

      const thermoVehicleBtn = e.target.closest('[data-select-vehicle]');
      if (thermoVehicleBtn) {
        const veh = (this.state.liveVehicles || []).find((v) => v.id === thermoVehicleBtn.dataset.selectVehicle);
        if (veh) {
          this.selectVehicle(veh);
          if (this.map) this.map.followVehicle(veh.id);
          this.state.followingVehicleId = veh.id;
          this.ui.renderVehicleFloatingCard(this.state);
        }
        return;
      }

      // Vehicle floating card actions
      if (e.target.closest('#btn-close-vehicle-card')) {
        this.state.selectedVehicleId = null;
        this.state.followingVehicleId = null;
        if (this.map) {
          this.map.setSelectedVehicle(null);
          this.map.stopFollowingVehicle();
        }
        this.ui.renderVehicleFloatingCard(this.state);
        return;
      }

      if (e.target.closest('#btn-follow-vehicle')) {
        this.toggleFollowVehicle();
        return;
      }

      const stopCard = e.target.closest('[data-select-stop]');
      if (stopCard) {
        this.selectStop(stopCard.dataset.selectStop);
        return;
      }

      const pinBtn = e.target.closest('#btn-toggle-pin-selected, [data-pin-stop-id]');
      if (pinBtn) {
        const sid = pinBtn.dataset.stopId || pinBtn.dataset.pinStopId;
        const stop = this.state.city.stops.find((s) => s.id === sid);
        if (stop) {
          toggleStopPin(this.state.city, stop).then(async (res) => {
            if (!res.ok && res.reason === 'pro_required') {
              this.ui.openProModal(this.state, 'Has alcanzado el límite de 3 paradas en el plan Gratis.');
              return;
            }
            this.state.favorites = await loadCityFavorites(this.state.city);
            this.renderAll();
            this.ui.showToast(res.action === 'removed' ? 'Parada quitada de favoritos.' : 'Parada fijada en Mis Paradas.');
          });
        }
        return;
      }

      const planFromBtn = e.target.closest('#btn-plan-from-selected');
      if (planFromBtn) {
        this.state.plannerOriginId = planFromBtn.dataset.stopId;
        if (this.state.plannerDestId === this.state.plannerOriginId) {
          const alt = this.state.city.stops.find((s) => s.id !== this.state.plannerOriginId);
          if (alt) this.state.plannerDestId = alt.id;
        }
        this.switchTab('planner');
        return;
      }

      // Favorites tab actions
      const commuteBtn = e.target.closest('[data-commute-mode]');
      if (commuteBtn) {
        this.state.commuteMode = commuteBtn.dataset.commuteMode;
        db.setPref('commute_mode', this.state.commuteMode);
        this.ui.renderFavoritesTab(this.state);
        return;
      }

      const removeFavBtn = e.target.closest('[data-remove-favorite]');
      if (removeFavBtn) {
        removeFavoriteItem(removeFavBtn.dataset.removeFavorite).then(async () => {
          this.state.favorites = await loadCityFavorites(this.state.city);
          this.renderAll();
          this.ui.showToast('Tarjeta eliminada de Mis Paradas.');
        });
        return;
      }

      const jumpStopBtn = e.target.closest('[data-jump-stop]');
      if (jumpStopBtn) {
        this.switchTab('map');
        this.selectStop(jumpStopBtn.dataset.jumpStop, true);
        return;
      }

      const armStopBtn = e.target.closest('[data-arm-stop]');
      if (armStopBtn) {
        if (!hasFeature('arrival_alarm')) {
          this.ui.openProModal(this.state, 'La alarma de bajada por vibración y sonido está disponible en VíaLibre PRO.');
          return;
        }
        this.ui.openAlarmModal(this.state, armStopBtn.dataset.armStop);
        return;
      }

      if (e.target.closest('#btn-open-add-favorite')) {
        if (!isPro() && this.state.favorites.length >= 3) {
          this.ui.openProModal(this.state, 'Has alcanzado el tope de 3 paradas del plan Gratis. Activa VíaLibre PRO para favoritos ilimitados.');
          return;
        }
        this.ui.openAddFavoriteModal(this.state);
        return;
      }

      if (e.target.closest('#btn-open-alarm-modal') || e.target.closest('#btn-open-alarm-quick')) {
        if (!hasFeature('arrival_alarm')) {
          this.ui.openProModal(this.state, 'La alarma de bajada 1 parada antes es una ventaja de VíaLibre PRO (puedes probarla gratis en el modal).');
          return;
        }
        this.ui.openAlarmModal(this.state);
        return;
      }

      if (e.target.closest('#btn-alarm-step')) {
        this.alarmManager.advanceStep();
        return;
      }
      if (e.target.closest('#btn-alarm-test-chime')) {
        this.alarmManager.playChimeAndVibrate();
        this.ui.showToast('Timbre y vibración de bajada probados.');
        return;
      }
      if (e.target.closest('#btn-alarm-stop')) {
        this.alarmManager.stop();
        return;
      }

      if (e.target.closest('#btn-favorites-upgrade') || e.target.closest('#btn-pro-badge')) {
        this.ui.openProModal(this.state);
        return;
      }

      // Alerts tab actions
      const quickRepBtn = e.target.closest('[data-quick-report]');
      if (quickRepBtn) {
        this.ui.openQuickReportModal(this.state, quickRepBtn.dataset.quickReport);
        return;
      }

      const alertFilterBtn = e.target.closest('[data-alert-filter]');
      if (alertFilterBtn) {
        this.state.alertFilter = alertFilterBtn.dataset.alertFilter;
        this.ui.renderAlertsTab(this.state);
        return;
      }

      const confirmBtn = e.target.closest('[data-confirm-report]');
      if (confirmBtn) {
        this.handleConfirmReport(confirmBtn.dataset.confirmReport);
        return;
      }

      // Planner actions
      const fareBtn = e.target.closest('[data-fare-profile]');
      if (fareBtn) {
        this.state.fareProfile = fareBtn.dataset.fareProfile;
        db.setPref('fare_profile', this.state.fareProfile);
        this.ui.renderPlannerTab(this.state);
        return;
      }

      if (e.target.closest('#btn-planner-swap')) {
        const tmp = this.state.plannerOriginId;
        this.state.plannerOriginId = this.state.plannerDestId;
        this.state.plannerDestId = tmp;
        this.ui.renderPlannerTab(this.state);
        return;
      }

      const showRouteBtn = e.target.closest('[data-show-route-idx]');
      if (showRouteBtn && this.ui.lastComputedRoutes) {
        const idx = Number(showRouteBtn.dataset.showRouteIdx);
        const route = this.ui.lastComputedRoutes[idx];
        if (route) {
          this.state.activeRoute = route;
          this.switchTab('map');
          if (this.map) {
            this.map.drawPlannedRoute(route);
            this.map.invalidateSize();
          }
          this.ui.renderRouteOverlayBanner(route);
        }
        return;
      }

      if (e.target.closest('#btn-clear-route-map')) {
        this.state.activeRoute = null;
        if (this.map) this.map.clearPlannedRoute();
        this.ui.renderRouteOverlayBanner(null);
        return;
      }

      // Modal actions
      const pickCityBtn = e.target.closest('[data-pick-city]');
      if (pickCityBtn) {
        this.ui.closeModal();
        this.switchCity(pickCityBtn.dataset.pickCity);
        return;
      }

      if (e.target.closest('#btn-modal-gps-city')) {
        this.ui.closeModal();
        this.locateUser(true);
        return;
      }

      const demoPlanBtn = e.target.closest('[data-activate-demo-plan]');
      if (demoPlanBtn) {
        activateDemoPro(demoPlanBtn.dataset.activateDemoPlan);
        this.ui.openProModal(this.state);
        this.renderAll();
        this.ui.showToast('VíaLibre PRO activado (Modo Demo 7 días).');
        return;
      }

      if (e.target.closest('#btn-deactivate-pro')) {
        deactivatePro();
        if (this.state.theme === 'oled') this.applyTheme('dark');
        this.ui.openProModal(this.state);
        this.renderAll();
        this.ui.showToast('Has vuelto al plan Gratis.');
        return;
      }

      if (e.target.closest('#btn-download-offline-pack')) {
        downloadCityOfflinePack(this.state.city, db, gtfs)
          .then(async () => {
            this.state.offlinePacks = await db.getOfflinePacks();
            this.ui.openProModal(this.state);
            this.renderAll();
            this.ui.showToast(`${this.state.city.name} guardada 100% offline en IndexedDB.`);
          })
          .catch((err) => this.ui.showToast(err.message));
        return;
      }

      if (e.target.closest('#btn-delete-offline-pack')) {
        db.deleteOfflinePack(this.state.city.id).then(async () => {
          this.state.offlinePacks = await db.getOfflinePacks();
          this.ui.openProModal(this.state);
          this.renderAll();
          this.ui.showToast('Pack offline eliminado.');
        });
      }
    });

    // Header buttons
    document.getElementById('btn-city-picker')?.addEventListener('click', () => this.ui.openCityModal(this.state));
    document.getElementById('btn-theme-toggle')?.addEventListener('click', () => this.cycleTheme());
    document.getElementById('btn-gps')?.addEventListener('click', () => this.locateUser(false));
    document.getElementById('btn-fit-city')?.addEventListener('click', () => this.map?.fitCity(this.state.city));
    document.getElementById('btn-zoom-in')?.addEventListener('click', () => this.map?.zoomIn());
    document.getElementById('btn-zoom-out')?.addEventListener('click', () => this.map?.zoomOut());

    // Sheet height toggle on mobile
    document.getElementById('btn-sheet-toggle')?.addEventListener('click', () => {
      const sheet = document.getElementById('map-bento-sheet');
      if (!sheet) return;
      const states = ['half', 'full', 'peek'];
      const curr = sheet.getAttribute('data-sheet-state') || 'half';
      const next = states[(states.indexOf(curr) + 1) % states.length];
      sheet.setAttribute('data-sheet-state', next);
      this.map?.invalidateSize();
    });

    // Universal search input (instant local fuzzy + debounced Nominatim)
    const searchInput = document.getElementById('stop-search-input');
    searchInput?.addEventListener('focus', () => {
      this.state.searchOpen = true;
      this.ui.renderUniversalSearch(this.state);
    });
    searchInput?.addEventListener('input', (e) => {
      const val = e.target.value;
      this.state.searchQuery = val;
      this.state.searchOpen = true;
      this.triggerNominatimSearch(val);
      this.ui.renderUniversalSearch(this.state);
    });

    // Planner selects
    document.addEventListener('change', (e) => {
      if (e.target.id === 'planner-origin-select') {
        this.state.plannerOriginId = e.target.value;
        this.ui.renderPlannerTab(this.state);
      } else if (e.target.id === 'planner-dest-select') {
        this.state.plannerDestId = e.target.value;
        this.ui.renderPlannerTab(this.state);
      } else if (e.target.id === 'fav-type-select') {
        const destGroup = document.getElementById('fav-dest-group');
        if (destGroup) destGroup.classList.toggle('hidden', e.target.value !== 'commute');
      }
    });

    // Modal forms submit
    document.addEventListener('submit', async (e) => {
      if (e.target.id === 'form-add-favorite') {
        e.preventDefault();
        const type = document.getElementById('fav-type-select').value;
        const label = document.getElementById('fav-label-input').value.trim();
        const stopId = document.getElementById('fav-stop-select').value;
        const destStopId = type === 'commute' ? document.getElementById('fav-dest-select').value : null;
        const lineId = document.getElementById('fav-line-select').value || null;
        const scheduleSlot = document.getElementById('fav-slot-select').value;

        const res = await addFavoriteItem(this.state.city.id, {
          type,
          label,
          stopId,
          destStopId,
          lineId,
          scheduleSlot
        });
        if (!res.ok && res.reason === 'pro_required') {
          this.ui.openProModal(this.state, 'Límite de 3 paradas alcanzado en el plan Gratis.');
          return;
        }
        if (!res.ok && res.reason === 'duplicate') {
          this.ui.showToast('Esa parada o trayecto ya está en Mis Paradas.');
          return;
        }
        this.state.favorites = await loadCityFavorites(this.state.city);
        this.ui.closeModal();
        this.renderAll();
        this.ui.showToast('Guardado en Mis Paradas.');
      } else if (e.target.id === 'form-quick-report') {
        e.preventDefault();
        await this.handleQuickReportSubmit(
          document.getElementById('rep-type-select').value,
          document.getElementById('rep-line-select').value,
          document.getElementById('rep-stop-select').value,
          document.getElementById('rep-note-input').value.trim()
        );
      } else if (e.target.id === 'form-arm-alarm') {
        e.preventDefault();
        const stopId = document.getElementById('alarm-stop-select').value;
        const lineId = document.getElementById('alarm-line-select').value;
        const stopsRemaining = Number(document.getElementById('alarm-stops-count').value || 3);
        const stop = this.state.city.stops.find((s) => s.id === stopId);
        const line = this.state.city.lines.find((l) => l.id === lineId);
        this.alarmManager.armAlarm({
          cityId: this.state.city.id,
          lineCode: line ? line.code : 'Línea',
          lineColor: line ? line.color : '#1B4332',
          destStopId: stopId,
          destStopName: stop ? stop.name : 'Tu destino',
          stopsRemaining,
          secPerStop: 75
        });
        this.ui.closeModal();
        this.switchTab('favorites');
        this.ui.showToast(`Alarma activada para bajar en ${stop ? stop.name : 'destino'}.`);
      } else if (e.target.id === 'form-license-key') {
        e.preventDefault();
        const key = document.getElementById('license-key-input').value;
        const result = activateLicenseKey(key);
        if (!result.ok) {
          this.ui.showToast(result.message);
          return;
        }
        this.ui.openProModal(this.state);
        this.renderAll();
        this.ui.showToast('Clave VíaLibre PRO activada.');
      }
    });

    // Modal close
    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.ui.closeModal());
    document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') this.ui.closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.ui.closeModal();
    });

    // Online/offline listeners
    window.addEventListener('online', () => {
      this.liveFeed.syncLiveFeeds(this.state.city).then((status) => {
        this.state.feedStatus = status;
        this.ui.updateHeader(this.state);
      });
      this.ui.showToast('Conexión recuperada.');
    });

    window.addEventListener('offline', () => {
      this.state.feedStatus = {
        ...this.liveFeed.getFeedStatus(),
        mode: 'offline',
        rtConnected: false
      };
      this.ui.updateHeader(this.state);
      this.ui.showToast('Modo offline activo: consultando horarios guardados en IndexedDB.');
    });

    // Hash change
    window.addEventListener('hashchange', () => {
      const t = HASH_TO_TAB[window.location.hash];
      if (t && t !== this.state.activeTab) {
        this.switchTab(t);
      }
    });

    // PWA install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      const btn = document.getElementById('btn-install-pwa');
      if (btn) btn.classList.remove('hidden');
    });

    document.getElementById('btn-install-pwa')?.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      document.getElementById('btn-install-pwa')?.classList.add('hidden');
    });
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
          // ignore SW registration failures on non-HTTPS previews if restricted
        });
      });
    }
  }
}

const app = new ATiempoApp();
app.init();
