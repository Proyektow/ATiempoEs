/**
 * Motor híbrido GTFS-Realtime + Interpolador Posicional en Tiempo Real (60fps).
 * - Intenta conectar con feeds públicos GTFS-RT (Renfe, EMT, TMB, NAP) cuando hay red y CORS permitido.
 * - Ante bloqueo CORS o modo offline en túneles, interpola suavemente la posición exacta de cada vehículo
 *   sobre la polilínea geográfica combinando horarios GTFS + retrasos e incidencias vivas.
 */

import { GTFS_RT_ENDPOINTS } from './data-spain.js';
import { getMeta, setMeta } from './db.js';
import {
  computePolylineMetrics,
  interpolateAlongPolyline,
  getHeadwaySeconds,
  getLineAnchorOffsetSec,
  estimateOccupancy,
  haversineMeters
} from './gtfs-engine.js';

const LIVE_CACHE_TTL_MS = 30000;

function formatUnitCode(line, dir, tripIndex) {
  const num = String(((Math.abs(tripIndex) * 7 + (dir ? 31 : 13)) % 89) + 10);
  if (line.mode === 'rail') return `UT-${line.code.replace(/[^A-Z0-9]/gi, '')}-${num}`;
  if (line.mode === 'metro') return `CONV-${line.code}-${num}`;
  const busNum = 4100 + ((Math.abs(tripIndex) * 19 + dir * 7) % 850);
  return `BUS-${busNum}`;
}

export class LiveFeedEngine {
  constructor() {
    this.delaysByLine = new Map();
    this.gtfsRtVehicles = new Map();
    this.polylineCache = new Map();
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    this.status = {
      mode: isOffline ? 'offline' : 'interpolated',
      provider: 'Motor Híbrido GTFS + Interpolador',
      badgeLabel: isOffline ? 'Offline · Caché local' : 'En vivo · Horario + Alertas',
      badgeTone: isOffline ? 'offline' : 'warn',
      lastSyncAt: Date.now(),
      rtConnected: false
    };
  }

  getFeedStatus() {
    return { ...this.status };
  }

  getDelaysMap() {
    return this.delaysByLine;
  }

  /**
   * Fusiona incidencias oficiales y reportes rápidos de viajeros (< 35 min para crowd, < 4h oficiales)
   * en el mapa de retrasos en vivo por línea.
   */
  updateLiveDelaysFromReports(city, reports = []) {
    const next = new Map();
    if (!city) {
      this.delaysByLine = next;
      return next;
    }

    const now = Date.now();
    const validLineIds = new Set(city.lines.map((l) => l.id));

    for (const rep of reports) {
      if (rep.cityId !== city.id || !validLineIds.has(rep.lineId)) continue;
      const ageMs = now - (rep.createdAt || now);
      const maxAgeMs = rep.source === 'official' ? 4 * 60 * 60 * 1000 : 35 * 60 * 1000;
      if (ageMs > maxAgeMs) continue;

      const existing = next.get(rep.lineId) || {
        delayMinutes: 0,
        stopped: false,
        crowded: false,
        severity: 'ontime',
        title: ''
      };

      const repDelay = Number(rep.delayMinutes || 0);
      if (repDelay > existing.delayMinutes) existing.delayMinutes = repDelay;
      if (rep.typeId === 'stopped') {
        existing.stopped = true;
        existing.delayMinutes = Math.max(existing.delayMinutes, 12);
      }
      if (rep.typeId === 'crowded') existing.crowded = true;

      if (rep.severity === 'major' || existing.stopped || existing.delayMinutes >= 10) {
        existing.severity = 'major';
      } else if (existing.severity !== 'major' && (rep.severity === 'minor' || existing.delayMinutes >= 4)) {
        existing.severity = 'minor';
      }

      if (!existing.title) existing.title = rep.title;
      next.set(rep.lineId, existing);
    }

    this.delaysByLine = next;
    return next;
  }

  /**
   * Sincronización con feeds abiertos GTFS-RT / SIRI / OpenData con caché IndexedDB (TTL 30s).
   * Si el navegador bloquea CORS o no hay red, activa el modo híbrido horario + alertas sin errores.
   */
  async syncLiveFeeds(city) {
    if (!city) return this.getFeedStatus();
    const endpoint = GTFS_RT_ENDPOINTS[city.id];
    const provider = endpoint ? endpoint.provider : 'NAP MITMA';
    const cacheKey = `live_feed_cache:${city.id}`;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.status = {
        mode: 'offline',
        provider: `${provider} (caché offline)`,
        badgeLabel: 'Offline · Caché local',
        badgeTone: 'offline',
        lastSyncAt: Date.now(),
        rtConnected: false
      };
      return this.getFeedStatus();
    }

    // Check 30s IndexedDB TTL cache first
    const cached = await getMeta(cacheKey).catch(() => null);
    if (cached && cached.cachedAt && Date.now() - cached.cachedAt < LIVE_CACHE_TTL_MS) {
      if (Array.isArray(cached.entities) && cached.entities.length > 0) {
        this.ingestGtfsRtEntities(city, cached.entities);
      }
      this.status = {
        ...cached.status,
        fromCache: true
      };
      return this.getFeedStatus();
    }

    const connectors =
      endpoint && Array.isArray(endpoint.connectors) && endpoint.connectors.length
        ? endpoint.connectors
        : endpoint && endpoint.vehiclePositionsUrl
          ? [{ id: 'primary', name: provider, url: endpoint.vehiclePositionsUrl }]
          : [];

    if (typeof fetch === 'function') {
      for (const conn of connectors) {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 1600) : null;
        try {
          const response = await fetch(conn.url, {
            method: 'GET',
            mode: 'cors',
            cache: 'no-store',
            signal: controller ? controller.signal : undefined
          });
          if (timer) clearTimeout(timer);
          if (response && response.ok) {
            const data = await response.json().catch(() => null);
            if (data && Array.isArray(data.entity) && data.entity.length > 0) {
              this.ingestGtfsRtEntities(city, data.entity);
              this.status = {
                mode: 'gtfs-rt',
                provider: conn.name || provider,
                badgeLabel: 'En vivo · GPS',
                badgeTone: 'ok',
                lastSyncAt: Date.now(),
                rtConnected: true
              };
              await setMeta(cacheKey, {
                cachedAt: Date.now(),
                status: this.status,
                entities: data.entity.slice(0, 60)
              }).catch(() => {});
              return this.getFeedStatus();
            }
          }
        } catch {
          if (timer) clearTimeout(timer);
          // Bloqueo CORS o timeout esperado en cliente estático: fallback silencioso
        }
      }
    }

    this.status = {
      mode: 'interpolated',
      provider,
      badgeLabel: 'En vivo · Horario + Alertas',
      badgeTone: 'warn',
      lastSyncAt: Date.now(),
      rtConnected: false
    };
    await setMeta(cacheKey, {
      cachedAt: Date.now(),
      status: this.status,
      entities: []
    }).catch(() => {});
    return this.getFeedStatus();
  }

  ingestGtfsRtEntities(city, entities) {
    const byLine = new Map();
    for (const ent of entities) {
      const veh = ent && ent.vehicle;
      if (!veh || !veh.position) continue;
      const routeId = veh.trip && veh.trip.routeId ? String(veh.trip.routeId).toLowerCase() : '';
      const matchedLine = city.lines.find(
        (l) => l.code.toLowerCase() === routeId || l.id.toLowerCase() === routeId
      );
      if (!matchedLine) continue;

      if (!byLine.has(matchedLine.id)) byLine.set(matchedLine.id, []);
      byLine.get(matchedLine.id).push({
        id: ent.id || `${matchedLine.id}-rt-${byLine.get(matchedLine.id).length}`,
        lat: veh.position.latitude,
        lng: veh.position.longitude,
        bearing: veh.position.bearing || 0,
        speedKmh: Math.round((veh.position.speed || 12) * 3.6)
      });
    }
    this.gtfsRtVehicles = byLine;
  }

  getLineMetrics(line, direction) {
    const key = `${line.id}:${direction}`;
    if (this.polylineCache.has(key)) return this.polylineCache.get(key);
    const coords = direction === 0 ? line.polyline : [...line.polyline].reverse();
    const metrics = computePolylineMetrics(coords);
    this.polylineCache.set(key, metrics);
    return metrics;
  }

  /**
   * Devuelve todos los vehículos activos en `nowMs` con telemetría completa de tramo y aproximación.
   */
  getVehicles(city, nowMs = Date.now(), modeFilter = 'all') {
    if (!city) return [];
    const vehicles = [];
    const nowSecExact = nowMs / 1000;

    for (const line of city.lines) {
      if (modeFilter !== 'all' && line.mode !== modeFilter) continue;
      if (!line.polyline || line.polyline.length < 2 || line.stops.length < 2) continue;

      const live = this.delaysByLine.get(line.id) || null;
      const delayMin = live ? live.delayMinutes || 0 : 0;
      const delaySec = delayMin * 60;
      const headwaySec = getHeadwaySeconds(line, nowMs);
      const travelSec = (line.travelMinutes || 20) * 60;
      const totalStops = line.stops.length - 1;

      let status = 'ontime';
      if (live && live.stopped) status = 'major';
      else if (delayMin >= 10) status = 'major';
      else if (delayMin >= 4) status = 'minor';

      const baseSpeed = line.mode === 'rail' ? (line.longDistance ? 185 : 58) : line.mode === 'metro' ? 38 : 24;

      for (const dir of [0, 1]) {
        const metrics = this.getLineMetrics(line, dir);
        const anchor = getLineAnchorOffsetSec(line, dir);
        const orderedStops = dir === 0 ? line.stops : [...line.stops].reverse();
        const headsignStop = city.stops.find((s) => s.id === orderedStops[orderedStops.length - 1]);
        const headsign =
          line.code === 'L6'
            ? dir === 0
              ? 'Circular Sentido Horario'
              : 'Circular Sentido Antihorario'
            : headsignStop
              ? headsignStop.name
              : line.name;

        const minK = Math.floor((nowSecExact - delaySec - travelSec - anchor) / headwaySec);
        const maxK = Math.ceil((nowSecExact - delaySec - anchor) / headwaySec);

        for (let k = minK; k <= maxK; k += 1) {
          const originSec = anchor + k * headwaySec + delaySec;
          const elapsed = nowSecExact - originSec;
          if (elapsed < 0 || elapsed > travelSec) continue;

          const rawFraction = elapsed / travelSec;
          const pos = interpolateAlongPolyline(metrics, rawFraction);

          const stopFloat = rawFraction * totalStops;
          const segmentIndex = Math.min(totalStops - 1, Math.max(0, Math.floor(stopFloat)));
          const segmentProgress = Math.max(0, Math.min(1, stopFloat - segmentIndex));
          const prevStopId = orderedStops[segmentIndex];
          const nextStopIdx = Math.min(totalStops, segmentIndex + 1);
          const nextStopId = orderedStops[nextStopIdx];
          const prevStop = city.stops.find((s) => s.id === prevStopId);
          const nextStop = city.stops.find((s) => s.id === nextStopId);
          const nextFraction = nextStopIdx / totalStops;
          const etaNextStopSec = Math.max(0, Math.round((nextFraction - rawFraction) * travelSec));

          const distPrev = prevStop ? haversineMeters(pos.lat, pos.lng, prevStop.lat, prevStop.lng) : 9999;
          const distNext = nextStop ? haversineMeters(pos.lat, pos.lng, nextStop.lat, nextStop.lng) : 9999;
          const approachingStation = Math.min(distPrev, distNext) < 120;

          vehicles.push({
            id: `${line.id}-d${dir}-t${k}`,
            unitCode: formatUnitCode(line, dir, k),
            lineId: line.id,
            code: line.code,
            name: line.name,
            tag: line.tag,
            operator: line.operator,
            mode: line.mode,
            color: line.color,
            textColor: line.textColor || '#FFFFFF',
            direction: dir,
            headsign,
            lat: pos.lat,
            lng: pos.lng,
            bearing: Math.round(pos.bearing),
            speedKmh: live && live.stopped ? 0 : approachingStation ? Math.max(12, Math.round(baseSpeed * 0.45)) : baseSpeed,
            delayMinutes: delayMin,
            stopped: Boolean(live && live.stopped),
            status,
            segmentIndex,
            segmentProgress,
            prevStopId,
            prevStopName: prevStop ? prevStop.name : '',
            nextStopId,
            nextStopName: nextStop ? nextStop.name : headsign,
            distanceToNextStopMeters: Math.round(distNext),
            approachingStation,
            etaNextStopSec,
            occupancy: estimateOccupancy(line, nowMs, delayMin, live),
            source: this.status.mode === 'gtfs-rt' ? 'gtfs-rt' : 'interpolated'
          });
        }
      }
    }

    return vehicles;
  }
}
