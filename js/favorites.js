/**
 * Gestión de "Mis Paradas", Widget automático Ida/Vuelta y Alerta de Bajada/Transbordo.
 */

import {
  getFavorites,
  putFavorite,
  deleteFavorite,
  getPref,
  setPref
} from './db.js';
import { canAddFavorite } from './licensing.js';
import { getStopDepartures } from './gtfs-engine.js';

const SEEDED_CITIES_KEY = 'seeded_favorite_cities';

export function getActiveCommuteSlot(mode = 'auto', now = new Date()) {
  if (mode === 'morning' || mode === 'evening') return mode;
  return now.getHours() < 14 ? 'morning' : 'evening';
}

export async function ensureCityFavoritesSeeded(city) {
  if (!city) return [];
  const seeded = getPref(SEEDED_CITIES_KEY, {});
  const existing = await getFavorites(city.id);

  if (existing.length > 0 || seeded[city.id]) {
    return existing;
  }

  const defaults = Array.isArray(city.defaultFavorites) ? city.defaultFavorites.slice(0, 3) : [];
  for (const item of defaults) {
    await putFavorite({ ...item });
  }
  seeded[city.id] = true;
  setPref(SEEDED_CITIES_KEY, seeded);
  return getFavorites(city.id);
}

export async function loadCityFavorites(city) {
  await ensureCityFavoritesSeeded(city);
  return getFavorites(city.id);
}

export async function addFavoriteItem(cityId, payload) {
  const existing = await getFavorites(cityId);
  if (!canAddFavorite(existing.length)) {
    return { ok: false, reason: 'pro_required' };
  }

  // Prevent exact duplicate stop+type+slot
  const duplicate = existing.find(
    (f) =>
      f.stopId === payload.stopId &&
      f.type === (payload.type || 'stop') &&
      (f.destStopId || '') === (payload.destStopId || '')
  );
  if (duplicate) {
    return { ok: false, reason: 'duplicate', item: duplicate };
  }

  const item = {
    id: `fav-${cityId}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    cityId,
    type: payload.type || 'stop',
    label: payload.label,
    stopId: payload.stopId,
    destStopId: payload.destStopId || null,
    lineId: payload.lineId || null,
    scheduleSlot: payload.scheduleSlot || 'morning',
    createdAt: Date.now()
  };

  await putFavorite(item);
  return { ok: true, item };
}

export async function removeFavoriteItem(favoriteId) {
  await deleteFavorite(favoriteId);
  return true;
}

export async function toggleStopPin(city, stop) {
  const existing = await getFavorites(city.id);
  const found = existing.find((f) => f.type === 'stop' && f.stopId === stop.id);
  if (found) {
    await deleteFavorite(found.id);
    return { ok: true, action: 'removed' };
  }
  return addFavoriteItem(city.id, {
    type: 'stop',
    label: stop.name,
    stopId: stop.id,
    scheduleSlot: getActiveCommuteSlot('auto')
  });
}

/**
 * Ordena las tarjetas según turno Ida (mañana) / Vuelta (tarde) y calcula los 3 próximos vehículos.
 */
export function buildFavoriteCards(city, favorites, commuteMode = 'auto', nowMs = Date.now(), liveDelaysMap = new Map(), isOffline = false) {
  if (!city) return [];
  const activeSlot = getActiveCommuteSlot(commuteMode, new Date(nowMs));

  const sorted = [...favorites].sort((a, b) => {
    const aMatch = a.scheduleSlot === activeSlot || a.scheduleSlot === 'all' ? 0 : 1;
    const bMatch = b.scheduleSlot === activeSlot || b.scheduleSlot === 'all' ? 0 : 1;
    if (aMatch !== bMatch) return aMatch - bMatch;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });

  return sorted.map((fav) => {
    // If evening slot and it's a morning commute card, swap origin/destination automatically for the return trip!
    const isAutoReversed =
      fav.type === 'commute' &&
      fav.destStopId &&
      ((fav.scheduleSlot === 'morning' && activeSlot === 'evening') ||
        (fav.scheduleSlot === 'evening' && activeSlot === 'morning'));

    const effectiveStopId = isAutoReversed ? fav.destStopId : fav.stopId;
    const effectiveDestId = isAutoReversed ? fav.stopId : fav.destStopId;
    const effectiveStop = city.stops.find((s) => s.id === effectiveStopId) || city.stops[0];
    const effectiveDest = effectiveDestId ? city.stops.find((s) => s.id === effectiveDestId) : null;

    let departures = getStopDepartures(city, effectiveStop ? effectiveStop.id : fav.stopId, nowMs, liveDelaysMap, {
      limit: 8,
      isOffline
    });

    if (fav.lineId) {
      const lineSpecific = departures.filter((d) => d.lineId === fav.lineId);
      if (lineSpecific.length > 0) departures = lineSpecific;
    }

    const displayLabel = isAutoReversed && effectiveStop && effectiveDest
      ? `Vuelta · ${effectiveStop.name} → ${effectiveDest.name}`
      : fav.label;

    return {
      ...fav,
      activeSlot,
      isAutoReversed,
      isPrioritySlot: fav.scheduleSlot === activeSlot || isAutoReversed,
      displayLabel,
      effectiveStop,
      effectiveDest,
      nextDepartures: departures.slice(0, 3)
    };
  });
}

/**
 * Gestor de Alerta de Bajada / Transbordo con vibración + timbre Web Audio offline.
 */
export class ArrivalAlarmManager {
  constructor(onChange) {
    this.onChange = onChange;
    this.activeAlarm = null;
    this.timer = null;
    this.audioCtx = null;
  }

  getState() {
    return this.activeAlarm ? { ...this.activeAlarm } : null;
  }

  playChimeAndVibrate() {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([260, 120, 260, 120, 420]);
      } catch {
        // ignore vibration errors
      }
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      const now = this.audioCtx.currentTime;
      const notes = [587.33, 880.0, 1174.66]; // D5 -> A5 -> D6 clean transit chime
      notes.forEach((freq, idx) => {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);

        gain.gain.setValueAtTime(0.001, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.42);

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.45);
      });
    } catch {
      // Web Audio blocked or unavailable
    }
  }

  notifyUser(title, body) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon: './icons/icon-192.png' });
      } catch {
        // ignore notification errors
      }
    }
  }

  armAlarm({ cityId, lineCode, lineColor, destStopId, destStopName, stopsRemaining = 3, secPerStop = 75 }) {
    this.stop();
    const total = Math.max(2, stopsRemaining);
    this.activeAlarm = {
      id: `alarm-${Date.now()}`,
      cityId,
      lineCode: lineCode || 'Línea',
      lineColor: lineColor || '#1B4332',
      destStopId,
      destStopName,
      totalStops: total,
      stopsRemaining: total,
      triggered: false,
      armedAt: Date.now()
    };

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    this.timer = setInterval(() => {
      this.advanceStep();
    }, secPerStop * 1000);

    if (this.onChange) this.onChange(this.getState());
    return this.getState();
  }

  advanceStep() {
    if (!this.activeAlarm) return null;
    if (this.activeAlarm.stopsRemaining > 1) {
      this.activeAlarm.stopsRemaining -= 1;
    }

    if (this.activeAlarm.stopsRemaining <= 1 && !this.activeAlarm.triggered) {
      this.activeAlarm.triggered = true;
      this.playChimeAndVibrate();
      this.notifyUser(
        `¡Prepárate para bajar! (${this.activeAlarm.lineCode})`,
        `Próxima parada: ${this.activeAlarm.destStopName}`
      );
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }

    if (this.onChange) this.onChange(this.getState());
    return this.getState();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.activeAlarm = null;
    if (this.onChange) this.onChange(null);
  }
}
