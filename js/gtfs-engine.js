/**
 * Motor GTFS local-first de ATiempoEs.
 * - Cálculo geográfico Haversine e interpolación sobre polilíneas reales
 * - Generador determinista de salidas sincronizado con el reloj físico de vehículos
 * - Estimación de ocupación y retrasos en vivo
 * - Planificador multimodal (Cercanías + Metro + Bus + tramos a pie) y tarifas en España
 */

import { SPAIN_NETWORKS } from './data-spain.js';

const EARTH_RADIUS_M = 6371000;

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeBearing(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function computePolylineMetrics(coords) {
  if (!Array.isArray(coords) || coords.length === 0) {
    return { coords: [], cumulative: [0], totalMeters: 0 };
  }
  if (coords.length === 1) {
    return { coords, cumulative: [0], totalMeters: 0 };
  }
  const cumulative = [0];
  let total = 0;
  for (let i = 1; i < coords.length; i += 1) {
    const seg = haversineMeters(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
    total += seg;
    cumulative.push(total);
  }
  return { coords, cumulative, totalMeters: total };
}

export function interpolateAlongPolyline(metrics, fraction) {
  const { coords, cumulative, totalMeters } = metrics;
  if (!coords.length) return { lat: 0, lng: 0, bearing: 0 };
  if (coords.length === 1 || totalMeters === 0) {
    return { lat: coords[0][0], lng: coords[0][1], bearing: 0 };
  }

  const clamped = Math.max(0, Math.min(1, fraction));
  const targetDist = clamped * totalMeters;

  for (let i = 1; i < cumulative.length; i += 1) {
    if (targetDist <= cumulative[i] || i === cumulative.length - 1) {
      const segStart = cumulative[i - 1];
      const segLen = cumulative[i] - segStart || 1;
      const t = Math.max(0, Math.min(1, (targetDist - segStart) / segLen));
      const p0 = coords[i - 1];
      const p1 = coords[i];
      const lat = p0[0] + (p1[0] - p0[0]) * t;
      const lng = p0[1] + (p1[1] - p0[1]) * t;
      const bearing = computeBearing(p0[0], p0[1], p1[0], p1[1]);
      return { lat, lng, bearing };
    }
  }
  const last = coords[coords.length - 1];
  return { lat: last[0], lng: last[1], bearing: 0 };
}

export function formatTimeHHMM(ms) {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatEtaLabel(etaSeconds, estimatedMs) {
  if (etaSeconds <= 45) return 'Ahora';
  const mins = Math.round(etaSeconds / 60);
  if (mins <= 1) return 'En 1 min';
  if (mins <= 55) return `En ${mins} min`;
  return formatTimeHHMM(estimatedMs);
}

export function formatEuro(amount) {
  return `${amount.toFixed(2).replace('.', ',')} €`;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getTimeBand(nowMs) {
  const d = new Date(nowMs);
  const decHour = d.getHours() + d.getMinutes() / 60;
  if ((decHour >= 7.0 && decHour <= 10.0) || (decHour >= 17.5 && decHour <= 20.5)) {
    return 'peak';
  }
  if (decHour >= 0.5 && decHour < 5.5) {
    return 'night';
  }
  return 'offpeak';
}

export function getHeadwaySeconds(line, nowMs) {
  const band = getTimeBand(nowMs);
  if (band === 'peak') return (line.headwayPeakMin || 8) * 60;
  if (band === 'night') return Math.min(45, (line.headwayOffPeakMin || 12) * 2) * 60;
  return (line.headwayOffPeakMin || 12) * 60;
}

export function getLineAnchorOffsetSec(line, direction) {
  const base = hashString(line.id) % 300;
  return direction === 0 ? base : base + 147;
}

export function estimateOccupancy(line, nowMs, delayMinutes = 0, liveEntry = null) {
  if (liveEntry && liveEntry.crowded) {
    return { level: 3, label: 'Alta' };
  }
  const band = getTimeBand(nowMs);
  let score = band === 'peak' ? 2.2 : band === 'night' ? 1.0 : 1.5;
  if (line.mode === 'metro') score += 0.35;
  if (delayMinutes >= 6) score += 0.65;
  if (line.longDistance) score -= 0.25;

  if (score >= 2.55) return { level: 3, label: 'Alta' };
  if (score >= 1.75) return { level: 2, label: 'Media' };
  return { level: 1, label: 'Baja' };
}

export function getPlatformForStop(stop, line, direction) {
  if (stop && stop.platforms && stop.platforms[line.code]) {
    const base = stop.platforms[line.code];
    if (line.mode === 'bus') return base;
    if (direction === 1 && base.includes('1')) return base.replace('1', '2');
    return base;
  }
  if (line.mode === 'bus') return 'Poste central';
  return direction === 0 ? 'Vía 1 / Andén A' : 'Vía 2 / Andén B';
}

/**
 * Devuelve las próximas salidas ordenadas en tiempo real para una parada.
 */
export function getStopDepartures(city, stopId, nowMs = Date.now(), liveDelaysMap = new Map(), options = {}) {
  if (!city || !stopId) return [];
  const stop = city.stops.find((s) => s.id === stopId);
  if (!stop) return [];

  const limit = options.limit || 12;
  const modeFilter = options.modeFilter || 'all';
  const isOffline = Boolean(options.isOffline);
  const nowSec = Math.floor(nowMs / 1000);
  const departures = [];

  for (const line of city.lines) {
    if (modeFilter !== 'all' && line.mode !== modeFilter) continue;
    const stopIdx = line.stops.indexOf(stopId);
    if (stopIdx === -1 || line.stops.length < 2) continue;

    const totalStops = line.stops.length - 1;
    const travelSec = (line.travelMinutes || 20) * 60;
    const headwaySec = getHeadwaySeconds(line, nowMs);
    const liveEntry = liveDelaysMap.get(line.id) || null;
    const delayMin = liveEntry ? liveEntry.delayMinutes || 0 : 0;
    const delaySec = delayMin * 60;

    const directions = [0, 1];
    for (const dir of directions) {
      // Omit terminal departure in the direction that ends at this exact stop unless it is circular
      const isCircular = line.code === 'L6';
      if (!isCircular && dir === 0 && stopIdx === totalStops) continue;
      if (!isCircular && dir === 1 && stopIdx === 0) continue;

      const fraction = dir === 0 ? stopIdx / totalStops : (totalStops - stopIdx) / totalStops;
      const offsetToStopSec = Math.round(fraction * travelSec);
      const headsignId = dir === 0 ? line.stops[totalStops] : line.stops[0];
      const headsignStop = city.stops.find((s) => s.id === headsignId);
      const headsign =
        isCircular && dir === 0
          ? 'Circular Sentido Horario'
          : isCircular && dir === 1
            ? 'Circular Sentido Antihorario'
            : headsignStop
              ? headsignStop.name
              : line.name;

      const anchor = getLineAnchorOffsetSec(line, dir);
      // Find earliest trip whose estimated arrival is >= nowSec - 20
      const baseIndex = Math.floor((nowSec - delaySec - offsetToStopSec - anchor) / headwaySec);

      let emitted = 0;
      for (let k = baseIndex - 1; k <= baseIndex + 4 && emitted < 3; k += 1) {
        const scheduledOriginSec = anchor + k * headwaySec;
        const scheduledPassSec = scheduledOriginSec + offsetToStopSec;
        const estimatedPassSec = scheduledPassSec + delaySec;
        const etaSeconds = estimatedPassSec - nowSec;

        if (etaSeconds < -15) continue;
        const clampedEta = Math.max(0, etaSeconds);
        const estimatedMs = estimatedPassSec * 1000;
        const scheduledMs = scheduledPassSec * 1000;

        let status = 'ontime';
        if (liveEntry && liveEntry.stopped) status = 'major';
        else if (delayMin >= 10) status = 'major';
        else if (delayMin >= 4) status = 'minor';

        departures.push({
          tripId: `${line.id}-d${dir}-${k}`,
          lineId: line.id,
          code: line.code,
          name: line.name,
          tag: line.tag,
          mode: line.mode,
          operator: line.operator,
          color: line.color,
          textColor: line.textColor || '#FFFFFF',
          direction: dir,
          headsign,
          etaSeconds: clampedEta,
          etaMinutes: Math.max(0, Math.round(clampedEta / 60)),
          etaLabel: formatEtaLabel(clampedEta, estimatedMs),
          scheduledTime: formatTimeHHMM(scheduledMs),
          estimatedTime: formatTimeHHMM(estimatedMs),
          delayMinutes: delayMin,
          stopped: Boolean(liveEntry && liveEntry.stopped),
          status,
          platform: getPlatformForStop(stop, line, dir),
          occupancy: estimateOccupancy(line, nowMs, delayMin, liveEntry),
          isOffline
        });
        emitted += 1;
      }
    }
  }

  departures.sort((a, b) => a.etaSeconds - b.etaSeconds);
  return departures.slice(0, limit);
}

/**
 * Construye una instantánea de tablas horarias 24h por parada para almacenamiento offline en IndexedDB.
 */
export function buildOfflineScheduleSnapshot(city, refDateMs = Date.now()) {
  const startOfDay = new Date(refDateMs);
  startOfDay.setHours(5, 30, 0, 0);
  const baseMs = startOfDay.getTime();
  const stopTables = {};

  for (const stop of city.stops) {
    const entries = [];
    for (const line of city.lines) {
      const idx = line.stops.indexOf(stop.id);
      if (idx === -1) continue;
      entries.push({
        lineId: line.id,
        code: line.code,
        mode: line.mode,
        headwayPeakMin: line.headwayPeakMin,
        headwayOffPeakMin: line.headwayOffPeakMin,
        travelMinutes: line.travelMinutes,
        firstDeparture: formatTimeHHMM(baseMs + (idx * 3) * 60000),
        lastDeparture: '23:50'
      });
    }
    stopTables[stop.id] = entries;
  }

  return {
    cityId: city.id,
    cityName: city.name,
    generatedAt: Date.now(),
    stopsCount: city.stops.length,
    linesCount: city.lines.length,
    stopTables
  };
}

/**
 * Calcula las tarifas estimadas de un itinerario según los perfiles españoles.
 */
export function calculateRouteFares(city, legs) {
  const matrix = city.fareMatrix || {
    recurrente: { rail: 0.0, metro: 0.5, bus: 0.5, ld: 18.0 },
    abono: { rail: 0.75, metro: 0.65, bus: 0.65, ld: 24.0 },
    sencillo: { rail: 1.8, metro: 2.0, bus: 1.5, ld: 40.0 }
  };

  const rideLegs = legs.filter((l) => l.type === 'ride');
  const seenModes = new Set();
  let recurrente = 0;
  let abono = 0;
  let sencillo = 0;
  let hasLongDistance = false;

  for (const leg of rideLegs) {
    const key = leg.longDistance ? 'ld' : leg.mode;
    if (leg.longDistance) hasLongDistance = true;

    // En Abono Recurrente / Tarjeta Transporte, el transbordo en el mismo modo suele integrarse
    if (!seenModes.has(key)) {
      recurrente += matrix[key] !== undefined ? matrix[key] : matrix.recurrente[key] ?? 0.5;
      seenModes.add(key);
    }
  }

  // Recompute per profile cleanly
  const modesUnique = Array.from(seenModes);
  recurrente = 0;
  abono = 0;
  sencillo = 0;

  for (const m of modesUnique) {
    recurrente += matrix.recurrente[m] ?? 0;
    abono += matrix.abono[m] ?? 0;
  }
  for (const leg of rideLegs) {
    const key = leg.longDistance ? 'ld' : leg.mode;
    sencillo += matrix.sencillo[key] ?? 1.8;
  }

  // En Madrid/Barcelona/Valencia el Abono Transporte permite transbordo integrado metro+bus en 1 tarifa
  if (modesUnique.includes('metro') && modesUnique.includes('bus')) {
    abono = Math.max(matrix.abono.metro, matrix.abono.bus) + (modesUnique.includes('rail') ? matrix.abono.rail * 0.5 : 0);
    recurrente = Math.max(matrix.recurrente.metro, matrix.recurrente.bus);
  }

  return {
    recurrente: Number(recurrente.toFixed(2)),
    abono: Number(abono.toFixed(2)),
    sencillo: Number(sencillo.toFixed(2)),
    hasLongDistance
  };
}

function buildTransitGraph(city, nowMs, liveDelaysMap, options = {}) {
  const { transferPenaltyMin = 5, modePenalty = {} } = options;
  const adj = new Map();
  const addEdge = (from, edge) => {
    if (!adj.has(from)) adj.set(from, []);
    adj.get(from).push(edge);
  };

  for (const line of city.lines) {
    const totalStops = line.stops.length - 1;
    if (totalStops < 1) continue;
    const live = liveDelaysMap.get(line.id);
    const lineDelayMin = live ? live.delayMinutes || 0 : 0;
    const avgLegMin = Math.max(2, Math.round((line.travelMinutes || 18) / totalStops));
    const waitPenalty = Math.max(1, Math.round(getHeadwaySeconds(line, nowMs) / 120));
    const extraModePenalty = modePenalty[line.mode] || 0;

    for (let i = 0; i < line.stops.length; i += 1) {
      for (const delta of [-1, 1]) {
        const j = i + delta;
        if (j < 0 || j >= line.stops.length) continue;
        const fromId = line.stops[i];
        const toId = line.stops[j];
        const fromStop = city.stops.find((s) => s.id === fromId);
        const toStop = city.stops.find((s) => s.id === toId);
        if (!fromStop || !toStop) continue;

        addEdge(fromId, {
          type: 'ride',
          fromId,
          toId,
          line,
          direction: delta > 0 ? 0 : 1,
          durationMin: avgLegMin + (i === 0 ? Math.min(4, lineDelayMin) : 0),
          waitMin: waitPenalty,
          extraPenalty: extraModePenalty,
          delayMin: lineDelayMin,
          alert: live && live.title ? live.title : null
        });
      }
    }
  }

  // Walking transfers between nearby stops (< 650m)
  for (let i = 0; i < city.stops.length; i += 1) {
    for (let j = i + 1; j < city.stops.length; j += 1) {
      const a = city.stops[i];
      const b = city.stops[j];
      const dist = haversineMeters(a.lat, a.lng, b.lat, b.lng);
      if (dist <= 650) {
        const walkMin = Math.max(2, Math.round(dist / 72));
        addEdge(a.id, {
          type: 'walk',
          fromId: a.id,
          toId: b.id,
          distanceMeters: Math.round(dist),
          durationMin: walkMin,
          waitMin: 0,
          extraPenalty: transferPenaltyMin
        });
        addEdge(b.id, {
          type: 'walk',
          fromId: b.id,
          toId: a.id,
          distanceMeters: Math.round(dist),
          durationMin: walkMin,
          waitMin: 0,
          extraPenalty: transferPenaltyMin
        });
      }
    }
  }

  return adj;
}

function findShortestPath(city, originStopId, destStopId, nowMs, liveDelaysMap, searchOpts) {
  const adj = buildTransitGraph(city, nowMs, liveDelaysMap, searchOpts);
  const transferPenaltyMin = searchOpts.transferPenaltyMin ?? 5;
  const dist = new Map();
  const prev = new Map();
  const visited = new Set();

  // State key: stopId|lineId (or WALK / START)
  const startKey = `${originStopId}|START`;
  dist.set(startKey, 0);

  const queue = [{ key: startKey, stopId: originStopId, lineId: 'START', cost: 0 }];

  let bestEndKey = null;
  let bestEndCost = Infinity;

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift();
    if (visited.has(current.key)) continue;
    visited.add(current.key);

    if (current.stopId === destStopId) {
      if (current.cost < bestEndCost) {
        bestEndCost = current.cost;
        bestEndKey = current.key;
      }
      break;
    }

    const edges = adj.get(current.stopId) || [];
    for (const edge of edges) {
      const nextLineId = edge.type === 'walk' ? 'WALK' : edge.line.id;
      const nextKey = `${edge.toId}|${nextLineId}`;
      if (visited.has(nextKey)) continue;

      const isSwitch =
        current.lineId !== 'START' &&
        current.lineId !== 'WALK' &&
        edge.type === 'ride' &&
        current.lineId !== edge.line.id;

      const isBoarding =
        (current.lineId === 'START' || current.lineId === 'WALK') && edge.type === 'ride';

      const stepCost =
        edge.durationMin +
        (isBoarding ? edge.waitMin : 0) +
        (isSwitch ? transferPenaltyMin + edge.waitMin : 0) +
        (edge.extraPenalty || 0);

      const newCost = current.cost + stepCost;
      if (newCost < (dist.get(nextKey) ?? Infinity)) {
        dist.set(nextKey, newCost);
        prev.set(nextKey, { prevKey: current.key, edge });
        queue.push({ key: nextKey, stopId: edge.toId, lineId: nextLineId, cost: newCost });
      }
    }
  }

  if (!bestEndKey) return null;

  const rawEdges = [];
  let cursor = bestEndKey;
  while (prev.has(cursor)) {
    const step = prev.get(cursor);
    rawEdges.unshift(step.edge);
    cursor = step.prevKey;
  }

  // Merge consecutive ride edges on the same line
  const legs = [];
  for (const edge of rawEdges) {
    if (edge.type === 'walk') {
      const fromStop = city.stops.find((s) => s.id === edge.fromId);
      const toStop = city.stops.find((s) => s.id === edge.toId);
      legs.push({
        type: 'walk',
        mode: 'walk',
        fromStop,
        toStop,
        distanceMeters: edge.distanceMeters,
        durationMinutes: edge.durationMin,
        coords: [
          [fromStop.lat, fromStop.lng],
          [toStop.lat, toStop.lng]
        ]
      });
    } else {
      const last = legs[legs.length - 1];
      const fromStop = city.stops.find((s) => s.id === edge.fromId);
      const toStop = city.stops.find((s) => s.id === edge.toId);
      if (last && last.type === 'ride' && last.lineId === edge.line.id && last.direction === edge.direction) {
        last.toStop = toStop;
        last.stopCount += 1;
        last.durationMinutes += edge.durationMin;
        last.coords.push([toStop.lat, toStop.lng]);
      } else {
        legs.push({
          type: 'ride',
          mode: edge.line.mode,
          lineId: edge.line.id,
          lineCode: edge.line.code,
          lineName: edge.line.name,
          lineTag: edge.line.tag,
          lineColor: edge.line.color,
          textColor: edge.line.textColor || '#FFFFFF',
          operator: edge.line.operator,
          longDistance: Boolean(edge.line.longDistance),
          direction: edge.direction,
          fromStop,
          toStop,
          stopCount: 1,
          waitMinutes: edge.waitMin,
          durationMinutes: edge.durationMin + edge.delayMin,
          delayMinutes: edge.delayMin,
          alert: edge.alert,
          platform: getPlatformForStop(fromStop, edge.line, edge.direction),
          coords: [
            [fromStop.lat, fromStop.lng],
            [toStop.lat, toStop.lng]
          ]
        });
      }
    }
  }

  const totalWait = legs.reduce((acc, l) => acc + (l.waitMinutes || 0), 0);
  const totalMove = legs.reduce((acc, l) => acc + l.durationMinutes, 0);
  const totalMinutes = Math.max(3, totalMove + Math.round(totalWait * 0.6));
  const rideLegs = legs.filter((l) => l.type === 'ride');
  const transfers = Math.max(0, rideLegs.length - 1);
  const modesUsed = Array.from(new Set(rideLegs.map((l) => l.mode)));
  const departureMs = nowMs + (rideLegs[0]?.waitMinutes || 2) * 60000;
  const arrivalMs = departureMs + totalMove * 60000;
  const fares = calculateRouteFares(city, legs);

  return {
    signature: legs.map((l) => (l.type === 'walk' ? 'W' : `${l.lineId}:${l.fromStop.id}->${l.toStop.id}`)).join('|'),
    totalMinutes,
    departureTime: formatTimeHHMM(departureMs),
    arrivalTime: formatTimeHHMM(arrivalMs),
    transfers,
    modesUsed,
    legs,
    fares,
    hasAlerts: legs.some((l) => Boolean(l.alert))
  };
}

/**
 * Planifica hasta 3 rutas multimodales comparadas entre dos paradas de una red.
 */
export function planMultimodalRoute(
  city,
  originStopId,
  destStopId,
  nowMs = Date.now(),
  liveDelaysMap = new Map(),
  fareProfile = 'abono'
) {
  if (!city || !originStopId || !destStopId || originStopId === destStopId) {
    return [];
  }

  const strategies = [
    { id: 'fastest', tag: 'Más rápida', transferPenaltyMin: 5, modePenalty: {} },
    { id: 'fewest', tag: 'Menos transbordos', transferPenaltyMin: 18, modePenalty: {} },
    { id: 'surface', tag: 'Alternativa combinada', transferPenaltyMin: 6, modePenalty: { metro: 8 } },
    { id: 'railfirst', tag: 'Prioridad Cercanías / Metro', transferPenaltyMin: 6, modePenalty: { bus: 10 } }
  ];

  const results = [];
  const seen = new Set();

  for (const strat of strategies) {
    const route = findShortestPath(city, originStopId, destStopId, nowMs, liveDelaysMap, strat);
    if (!route || seen.has(route.signature)) continue;
    seen.add(route.signature);
    results.push({
      id: `route-${strat.id}`,
      tag: strat.tag,
      ...route,
      selectedFareEur: route.fares[fareProfile] ?? route.fares.abono
    });
    if (results.length >= 3) break;
  }

  results.sort((a, b) => a.totalMinutes - b.totalMinutes);
  if (results[0]) results[0].tag = 'Más rápida';
  return results;
}

export function findNearestCity(lat, lng, networksMap = SPAIN_NETWORKS) {
  let bestId = 'madrid';
  let bestDist = Infinity;
  for (const city of Object.values(networksMap)) {
    const d = haversineMeters(lat, lng, city.center[0], city.center[1]);
    if (d < bestDist) {
      bestDist = d;
      bestId = city.id;
    }
  }
  return { cityId: bestId, distanceKm: Math.round(bestDist / 1000) };
}

export function findNearestStops(city, lat, lng, limit = 6) {
  if (!city) return [];
  return city.stops
    .map((stop) => ({
      ...stop,
      distanceMeters: Math.round(haversineMeters(lat, lng, stop.lat, stop.lng))
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}
