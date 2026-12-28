"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap, Marker as MlMarker } from "maplibre-gl";
import { bearingDeg, haversineKm } from "./geo";
import { ensureMotoStyles, motoHtml } from "./moto";

/**
 * Tampilan ikuti kurir ala Waze (MapLibre GL + peta OpenFreeMap, tanpa biaya):
 * peta miring 3D dengan gedung, berputar mengikuti arah jalan kurir, kamera
 * mengikuti motor, garis rute jalan ke tujuan. Geser peta untuk melihat
 * sekitar; tombol Ikuti kurir mengembalikan kamera.
 */

type Pt = { lat: number; lng: number };
export interface WazeCourier { lat: number; lng: number; heading: number | null; speed: number | null; stale: boolean; at?: string; label?: string | null }
export interface WazeRoute { coords: [number, number][]; meters: number; seconds: number | null }

const STYLE = "https://tiles.openfreemap.org/styles/liberty";

function lerp(a: number, b: number, k: number) { return a + (b - a) * k; }
function lerpAngle(a: number, b: number, k: number) { const d = ((b - a + 540) % 360) - 180; return (a + d * k + 360) % 360; }

export function WazeMap({ courier, dest, destLabel, route, height = "70vh", onExit, fullscreen = false, topInfo }: {
  courier: WazeCourier | null;
  dest: Pt | null;
  destLabel?: string;
  route: WazeRoute | null;
  height?: string;
  onExit?: () => void;
  /** Layar penuh (100dvh, di atas semua elemen halaman), untuk HP. */
  fullscreen?: boolean;
  /** Keterangan kecil di atas peta (mis. status kurir). */
  topInfo?: React.ReactNode;
}) {
  const el = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const motoRef = useRef<MlMarker | null>(null);
  const destRef = useRef<MlMarker | null>(null);
  const posRef = useRef<Pt | null>(null);
  const headRef = useRef<number>(0);
  const [ready, setReady] = useState(false);
  const [follow, setFollow] = useState(true);
  const followRef = useRef(true);
  useEffect(() => { followRef.current = follow; }, [follow]);

  // Peta
  useEffect(() => {
    let off = false;
    ensureMotoStyles();
    (async () => {
      const lib = await import("maplibre-gl");
      if (off || !el.current || mapRef.current) return;
      libRef.current = lib;
      const start = courier ?? dest ?? { lat: -7.9666, lng: 112.6326 };
      const map = new lib.Map({
        container: el.current, style: STYLE, center: [start.lng, start.lat], zoom: 16.4, pitch: 60,
        bearing: courier?.heading ?? 0, attributionControl: { compact: true }, maxPitch: 70,
      });
      mapRef.current = map;
      const stopFollow = () => setFollow(false);
      map.on("dragstart", stopFollow);
      map.on("load", () => {
        // Gedung 3D kalau gaya peta belum punya.
        try {
          if (!map.getLayer("building-3d") && map.getSource("openmaptiles")) {
            map.addLayer({
              id: "hl-building-3d", type: "fill-extrusion", source: "openmaptiles", "source-layer": "building", minzoom: 14,
              paint: {
                "fill-extrusion-color": "#e8e4dc",
                "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6],
                "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
                "fill-extrusion-opacity": 0.8,
              },
            });
          }
        } catch { /* peta tetap jalan tanpa gedung 3D */ }
        map.addSource("hl-route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } } });
        map.addLayer({ id: "hl-route-casing", type: "line", source: "hl-route", layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 6, 18, 18] } });
        map.addLayer({ id: "hl-route-line", type: "line", source: "hl-route", layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#2fb3ff", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 3.5, 18, 11] } });
        setReady(true);
      });
    })();
    return () => { off = true; if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tujuan: pin kecil dengan label di samping (tidak menutupi motor).
  const near = !!courier && !!dest && haversineKm(courier, dest) * 1000 < 120;
  useEffect(() => {
    const map = mapRef.current, lib = libRef.current;
    if (!ready || !map || !lib || !dest) return;
    if (!destRef.current) {
      const d = document.createElement("div");
      d.style.zIndex = "1";
      destRef.current = new lib.Marker({ element: d, anchor: "center", pitchAlignment: "viewport", rotationAlignment: "viewport" })
        .setLngLat([dest.lng, dest.lat]).addTo(map);
    } else destRef.current.setLngLat([dest.lng, dest.lat]);
    const label = (destLabel ?? "Tujuan").replace(/[&<>"]/g, "");
    destRef.current.getElement().innerHTML = `<div style="position:relative;width:18px;height:18px">
      <div style="width:18px;height:18px;border-radius:50%;background:#7a1f6a;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>
      ${near ? "" : `<div style="position:absolute;left:24px;top:-4px;background:#7a1f6a;color:#fff;font:700 12px system-ui;padding:4px 9px;border-radius:999px;box-shadow:0 2px 6px rgba(0,0,0,.3);white-space:nowrap">${label}</div>`}
    </div>`;
  }, [ready, dest, destLabel, near]);

  // Rute
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const coords = route?.coords?.length ? route.coords : courier && dest ? [[courier.lng, courier.lat], [dest.lng, dest.lat]] : [];
    (map.getSource("hl-route") as GeoJSONSource | undefined)?.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } });
    map.setPaintProperty("hl-route-line", "line-dasharray", route?.coords?.length ? [1, 0] : [1.5, 1.5]);
  }, [ready, route, courier, dest]);

  // Motor + kamera
  useEffect(() => {
    const map = mapRef.current, lib = libRef.current;
    if (!ready || !map || !lib || !courier) return;
    const to = { lat: courier.lat, lng: courier.lng };
    const from = posRef.current ?? to;
    let heading = courier.heading;
    if ((heading == null || !Number.isFinite(heading)) && haversineKm(from, to) * 1000 > 5) heading = bearingDeg(from, to);
    const targetHead = heading ?? headRef.current;
    const moving = !courier.stale && (courier.speed == null || courier.speed > 0.7);
    if (!motoRef.current) {
      const m = document.createElement("div");
      m.style.zIndex = "2";
      motoRef.current = new lib.Marker({ element: m, anchor: "bottom", pitchAlignment: "viewport", rotationAlignment: "viewport" })
        .setLngLat([to.lng, to.lat]).addTo(map);
    }
    motoRef.current.getElement().innerHTML = motoHtml({ moving, stale: courier.stale, label: courier.label ?? null });

    const startHead = headRef.current;
    const t0 = performance.now(), dur = 1600;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const p = { lat: lerp(from.lat, to.lat, e), lng: lerp(from.lng, to.lng, e) };
      const h = lerpAngle(startHead, targetHead, e);
      motoRef.current?.setLngLat([p.lng, p.lat]);
      if (followRef.current) map.jumpTo({ center: [p.lng, p.lat], bearing: h });
      posRef.current = p; headRef.current = h;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, courier]);

  useEffect(() => { const t = setTimeout(() => mapRef.current?.resize(), 60); return () => clearTimeout(t); }, [fullscreen, ready]);
  // Layar penuh: halaman di belakang tidak ikut tergulir.
  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [fullscreen]);

  function recenter() {
    setFollow(true);
    const map = mapRef.current, p = posRef.current;
    if (map && p) map.easeTo({ center: [p.lng, p.lat], bearing: headRef.current, pitch: 60, zoom: 16.4, duration: 800 });
  }
  function overview() {
    setFollow(false);
    const map = mapRef.current, p = posRef.current;
    if (!map || !p) return;
    if (dest) {
      const b = new libRef.current!.LngLatBounds([p.lng, p.lat], [p.lng, p.lat]);
      b.extend([dest.lng, dest.lat]);
      for (const c of route?.coords ?? []) b.extend(c);
      map.fitBounds(b, { padding: 70, pitch: 0, bearing: 0, duration: 800 });
    } else map.easeTo({ pitch: 0, bearing: 0, zoom: 14, duration: 800 });
  }

  const km = route?.meters ? route.meters / 1000 : courier && dest ? haversineKm(courier, dest) * 1.35 : null;
  const min = route?.seconds != null ? Math.max(1, Math.round(route.seconds / 60)) : km != null ? Math.max(1, Math.ceil((km / 24) * 60)) : null;
  const eta = min != null && courier?.at ? new Date(new Date(courier.at).getTime() + min * 60_000).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : null;

  const safeTop = fullscreen ? "calc(12px + env(safe-area-inset-top))" : "12px";
  const safeBottom = fullscreen ? "calc(14px + env(safe-area-inset-bottom))" : "14px";
  const body = (
    <div style={fullscreen
      ? { position: "fixed", inset: 0, height: "100dvh", width: "100vw", zIndex: 2147483000, background: "#e9eef2", overflow: "hidden" }
      : { position: "relative", height, minHeight: 360, borderRadius: 18, overflow: "hidden", background: "#e9eef2" }}>
      <div ref={el} style={{ position: "absolute", inset: 0 }} />
      <div style={{ position: "absolute", top: safeTop, left: 12, right: 12, display: "flex", alignItems: "flex-start", gap: 8, pointerEvents: "none" }}>
        {onExit && <button onClick={onExit} style={{ ...btn(), pointerEvents: "auto" }}>✕ Tutup</button>}
        <div style={{ flex: 1, minWidth: 0 }}>
          {topInfo && <div style={{ background: "rgba(255,255,255,.95)", color: "#14281d", borderRadius: 14, padding: "8px 12px", fontSize: 13, boxShadow: "0 2px 8px rgba(0,0,0,.2)", pointerEvents: "auto" }}>{topInfo}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, pointerEvents: "auto" }}>
          {!follow && <button onClick={recenter} style={btn()}>🛵 Ikuti</button>}
          <button onClick={overview} style={btn()}>🗺️ Semua</button>
        </div>
      </div>
      {min != null && km != null && dest && (
        <div style={{ position: "absolute", left: 12, right: 12, bottom: safeBottom, background: "#ffffff", borderRadius: 18, padding: "12px 16px",
          boxShadow: "0 6px 18px rgba(0,0,0,.22)", display: "flex", alignItems: "center", gap: 14, color: "#14281d" }}>
          <div style={{ background: "#2fb3ff", color: "#fff", borderRadius: 14, padding: "8px 12px", textAlign: "center", minWidth: 74 }}>
            <div style={{ fontSize: 24, fontWeight: 900, lineHeight: 1 }}>{min <= 2 ? "≤2" : min}</div>
            <div style={{ fontSize: 11, fontWeight: 700 }}>menit</div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{eta ? `Tiba sekitar ${eta}` : `Sekitar ${min} menit lagi`}</div>
            <div style={{ fontSize: 13, opacity: 0.75 }}>
              {km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`}
              {route?.coords?.length ? " lewat jalan" : " (perkiraan)"} ke {destLabel ?? "tujuan"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
  return fullscreen && typeof document !== "undefined" ? createPortal(body, document.body) : body;
}

function btn(): React.CSSProperties {
  return { background: "#fff", color: "#14281d", border: "none", borderRadius: 999,
    padding: "9px 14px", fontWeight: 700, fontSize: 13, boxShadow: "0 2px 8px rgba(0,0,0,.25)", cursor: "pointer" };
}
