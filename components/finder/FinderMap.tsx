"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import type * as GeoJSON from "geojson";
import type { GeoJSONSource, Map as MbMap, Marker as MbMarker } from "mapbox-gl";

type MarkerClass = typeof import("mapbox-gl").Marker;
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { HOME, toLngLat } from "@/lib/circle/geo";
import { MAP_FAMILIES, SCHOOL_LNGLAT, type LngLat, type MapLink, type SearchPlan, type Tone } from "./model";

export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface FinderMapHandle {
  /** Start the radar while the question is being read. */
  scan(radius: number): void;
  /** Play the whole search: radius, families lighting up, pins dropping, vouch lines drawing, camera to the best. */
  search(plan: SearchPlan, onPhase: (text: string) => void): Promise<void>;
  /** Fly to one match and light up the families who rehire them. */
  focus(id: string): void;
  /** Pull back to show every match. */
  overview(): void;
}

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const TONE: Record<Tone, string> = { friend: "#34d399", fof: "#a7f3d0", circle: "#c7cdf0" };
const toneExpr = ["match", ["get", "tone"], "friend", TONE.friend, "fof", TONE.fof, TONE.circle] as unknown as string;
const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
const S = { radius: "rg-radius", sweep: "rg-sweep", pulse: "rg-pulse", fam: "rg-fam", links: "rg-links" } as const;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Animation clock. Only ever read inside animation frames, never during render. */
const clock = (): number => performance.now();
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function ringPoints(miles: number): LngLat[] {
  const pts: LngLat[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    pts.push(toLngLat(Math.cos(a) * miles, Math.sin(a) * miles));
  }
  return pts;
}

function ringFeature(miles: number): GeoJSON.Feature {
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ringPoints(miles)] } };
}

function sweepFeatures(angle: number, miles: number): GeoJSON.Feature[] {
  const N = 22;
  const step = (2.6 * Math.PI) / 180;
  const out: GeoJSON.Feature[] = [];
  for (let i = 0; i < N; i++) {
    const a0 = angle - i * step;
    const a1 = a0 - step * 1.05;
    out.push({
      type: "Feature",
      properties: { o: 0.34 * Math.pow(1 - i / N, 1.6) },
      geometry: { type: "Polygon", coordinates: [[toLngLat(0, 0), toLngLat(Math.cos(a0) * miles, Math.sin(a0) * miles), toLngLat(Math.cos(a1) * miles, Math.sin(a1) * miles), toLngLat(0, 0)]] },
    });
  }
  return out;
}

/** Never ask for more padding than the map has room for, or the camera can't place anything. */
function fit(p: Padding, el: HTMLElement | null): Padding {
  if (!el) return p;
  const w = el.clientWidth;
  const h = el.clientHeight;
  const sx = Math.min(1, (w * 0.7) / Math.max(1, p.left + p.right));
  const sy = Math.min(1, (h * 0.7) / Math.max(1, p.top + p.bottom));
  return { top: Math.round(p.top * sy), bottom: Math.round(p.bottom * sy), left: Math.round(p.left * sx), right: Math.round(p.right * sx) };
}

function boundsOf(points: LngLat[]): [LngLat, LngLat] {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [
    [Math.min(...xs), Math.min(...ys)],
    [Math.max(...xs), Math.max(...ys)],
  ];
}

function pinElement(name: string, initials: string, rank: number, delay: number, onClick: () => void): HTMLElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "rg-pin";
  el.style.setProperty("--d", `${delay}ms`);
  el.dataset.best = rank === 0 ? "true" : "false";
  el.setAttribute("aria-label", `${name}, match ${rank + 1}`);
  el.innerHTML = `<span class="rg-pin-head"><span class="rg-pin-ini">${initials}</span></span><span class="rg-pin-name">${name.split(" ")[0]}</span>`;
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    onClick();
  });
  return el;
}

export default function FinderMap({ ref, padding, onSelect, onReady }: { ref?: Ref<FinderMapHandle>; padding: Padding; onSelect: (id: string) => void; onReady?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MbMap | null>(null);
  const markers = useRef<Map<string, MbMarker>>(new Map());
  const MarkerCls = useRef<MarkerClass | null>(null);
  const plan = useRef<SearchPlan | null>(null);
  const frame = useRef<number | null>(null);
  const radar = useRef<{ on: boolean; radius: number; start: number }>({ on: false, radius: 5, start: 0 });
  const pad = useRef(padding);
  const padNow = () => fit(pad.current, box.current);
  const selectRef = useRef(onSelect);
  const readyRef = useRef(onReady);
  const [failed, setFailed] = useState<string | null>(TOKEN ? null : "No Mapbox token. Add NEXT_PUBLIC_MAPBOX_TOKEN to .env.local and restart.");

  useEffect(() => {
    selectRef.current = onSelect;
    readyRef.current = onReady;
  }, [onSelect, onReady]);

  // Keep the map's centre clear of the chat and the match card.
  useEffect(() => {
    const changed = JSON.stringify(pad.current) !== JSON.stringify(padding);
    pad.current = padding;
    if (changed && map.current?.loaded()) map.current.easeTo({ padding: padNow(), duration: reduced() ? 0 : 500 });
  }, [padding]);

  useEffect(() => {
    if (!TOKEN || !box.current) return;
    let gone = false;
    let m: MbMap | undefined;
    (async () => {
      const mapboxgl = (await import("mapbox-gl")).default;
      if (gone || !box.current) return;
      MarkerCls.current = mapboxgl.Marker;
      m = new mapboxgl.Map({
        container: box.current,
        accessToken: TOKEN,
        style: "mapbox://styles/mapbox/standard",
        config: { basemap: { lightPreset: "dusk", theme: "faded", showPointOfInterestLabels: false, showTransitLabels: false, show3dObjects: true } },
        center: HOME,
        zoom: 12.2,
        pitch: 48,
        bearing: -14,
        antialias: true,
        cooperativeGestures: false,
      });
      map.current = m;
      m.setPadding(padNow());
      m.on("error", (e) => {
        const msg = (e as { error?: { message?: string } }).error?.message ?? "";
        if (/token|unauthor|forbidden|401|403/i.test(msg)) setFailed("Mapbox refused the token. Check NEXT_PUBLIC_MAPBOX_TOKEN and its allowed URLs.");
      });
      m.on("style.load", () => {
        if (!m) return;
        const fam: GeoJSON.FeatureCollection = {
          type: "FeatureCollection",
          features: MAP_FAMILIES.map((f) => ({ type: "Feature", id: f.id, properties: { tone: f.tone }, geometry: { type: "Point", coordinates: f.lngLat } })),
        };
        m.addSource(S.radius, { type: "geojson", data: EMPTY });
        m.addSource(S.sweep, { type: "geojson", data: EMPTY });
        m.addSource(S.pulse, { type: "geojson", data: EMPTY });
        m.addSource(S.fam, { type: "geojson", data: fam });
        m.addSource(S.links, { type: "geojson", data: EMPTY });
        m.addLayer({ id: "rg-radius-fill", type: "fill", source: S.radius, slot: "middle", paint: { "fill-color": "#34d399", "fill-opacity": 0.07, "fill-emissive-strength": 1 } });
        m.addLayer({ id: "rg-sweep", type: "fill", source: S.sweep, slot: "middle", paint: { "fill-color": "#d1fae5", "fill-opacity": ["get", "o"], "fill-emissive-strength": 1 } });
        m.addLayer({ id: "rg-pulse", type: "line", source: S.pulse, slot: "middle", paint: { "line-color": "#a7f3d0", "line-width": 2, "line-opacity": ["get", "o"], "line-emissive-strength": 1 } });
        m.addLayer({ id: "rg-radius-line", type: "line", source: S.radius, slot: "middle", paint: { "line-color": "#6ee7b7", "line-width": 1.6, "line-dasharray": [2, 2], "line-emissive-strength": 1 } });
        m.addLayer({
          id: "rg-links-glow",
          type: "line",
          source: S.links,
          slot: "top",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": toneExpr, "line-width": 7, "line-blur": 5, "line-opacity": ["*", 0.35, ["get", "o"]], "line-emissive-strength": 1 },
        });
        m.addLayer({
          id: "rg-links",
          type: "line",
          source: S.links,
          slot: "top",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": toneExpr, "line-width": 2, "line-opacity": ["get", "o"], "line-emissive-strength": 1 },
        });
        const lit = ["boolean", ["feature-state", "lit"], false];
        m.addLayer({
          id: "rg-fam-halo",
          type: "circle",
          source: S.fam,
          slot: "top",
          paint: { "circle-radius": ["case", lit, 15, 0], "circle-color": toneExpr, "circle-opacity": 0.22, "circle-blur": 0.6, "circle-emissive-strength": 1, "circle-pitch-alignment": "map" },
        });
        m.addLayer({
          id: "rg-fam",
          type: "circle",
          source: S.fam,
          slot: "top",
          paint: {
            "circle-radius": ["case", lit, 5.5, 3.2],
            "circle-color": ["case", lit, toneExpr, "#9aa3c7"],
            "circle-opacity": ["case", lit, 1, 0.7],
            "circle-stroke-color": "#0b1230",
            "circle-stroke-width": ["case", lit, 1.5, 0],
            "circle-emissive-strength": 1,
          },
        });

        const home = document.createElement("div");
        home.className = "rg-home";
        home.innerHTML = `<span class="rg-home-ring"></span><span class="rg-home-dot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 7.5 8 3l5.5 4.5V13a.5.5 0 0 1-.5.5H9.5V10h-3v3.5H3a.5.5 0 0 1-.5-.5Z" fill="currentColor"/></svg></span><span class="rg-home-label">You</span>`;
        new mapboxgl.Marker({ element: home, anchor: "center" }).setLngLat(HOME).addTo(m);
        const school = document.createElement("div");
        school.className = "rg-school";
        school.innerHTML = `<span>Lincoln Elementary</span>`;
        new mapboxgl.Marker({ element: school, anchor: "bottom" }).setLngLat(SCHOOL_LNGLAT).addTo(m);

        if (!reduced()) m.rotateTo(m.getBearing() + 30, { duration: 45000, easing: (t) => t });
        readyRef.current?.();
      });
    })().catch((e) => setFailed(e instanceof Error ? e.message : "The map didn't load."));
    return () => {
      gone = true;
      if (frame.current) cancelAnimationFrame(frame.current);
      m?.remove();
      map.current = null;
    };
  }, []);

  const src = (id: string) => map.current?.getSource(id) as GeoJSONSource | undefined;

  /** One animation loop for the radar (sweep and pulses) while it's on. */
  const loop = () => {
    const r = radar.current;
    const t = (clock() - r.start) / 1000;
    if (r.on) {
      const angle = Math.PI / 2 - t * 2.4;
      src(S.sweep)?.setData({ type: "FeatureCollection", features: sweepFeatures(angle, r.radius) });
      const rings = [0, 1 / 3, 2 / 3].map((k): GeoJSON.Feature => {
        const ph = (t / 1.8 + k) % 1;
        return { type: "Feature", properties: { o: 0.7 * (1 - ph) }, geometry: { type: "LineString", coordinates: ringPoints(Math.max(0.05, r.radius * ph)) } };
      });
      src(S.pulse)?.setData({ type: "FeatureCollection", features: rings });
      frame.current = requestAnimationFrame(loop);
    } else {
      src(S.sweep)?.setData(EMPTY);
      src(S.pulse)?.setData(EMPTY);
      frame.current = null;
    }
  };

  const startRadar = (radius: number) => {
    radar.current = { on: !reduced(), radius, start: radar.current.on ? radar.current.start : clock() };
    if (radar.current.on && frame.current == null) frame.current = requestAnimationFrame(loop);
  };
  const stopRadar = () => {
    radar.current.on = false;
  };

  const tween = (ms: number, fn: (k: number) => void) =>
    new Promise<void>((done) => {
      if (reduced() || ms <= 0) {
        fn(1);
        return done();
      }
      const t0 = clock();
      const step = () => {
        const k = Math.min(1, (clock() - t0) / ms);
        fn(k);
        if (k < 1) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });

  const setLinks = (links: MapLink[], progress: (l: MapLink, i: number) => number, opacity: (l: MapLink) => number) => {
    const features: GeoJSON.Feature[] = [];
    links.forEach((l, i) => {
      const p = progress(l, i);
      if (p <= 0) return;
      const n = Math.max(2, Math.ceil(l.path.length * p));
      features.push({ type: "Feature", properties: { tone: l.tone, o: opacity(l) }, geometry: { type: "LineString", coordinates: l.path.slice(0, n) } });
    });
    src(S.links)?.setData({ type: "FeatureCollection", features });
  };

  const lightFamilies = (ids: Set<number>) => {
    const m = map.current;
    if (!m) return;
    for (const f of MAP_FAMILIES) m.setFeatureState({ source: S.fam, id: f.id }, { lit: ids.has(f.id) });
  };

  const clearPins = () => {
    markers.current.forEach((mk) => mk.remove());
    markers.current.clear();
  };

  const markSelected = (id: string | null) => {
    markers.current.forEach((mk, k) => {
      const el = mk.getElement();
      el.dataset.selected = k === id ? "true" : "false";
      el.style.zIndex = k === id ? "5" : "";
    });
  };

  const emphasise = (id: string | null) => {
    const p = plan.current;
    if (!p) return;
    setLinks(
      p.links,
      () => 1,
      (l) => (id == null || l.pin === id ? 1 : 0.14),
    );
    lightFamilies(new Set(p.links.filter((l) => id == null || l.pin === id).map((l) => l.family)));
  };

  const flyTo = (id: string, first = false) => {
    const m = map.current;
    const pin = plan.current?.pins.find((p) => p.id === id);
    if (!m || !pin) return;
    // Frame the person and the families who rehire them, tilted, so the vouch lines stay in view.
    const bearing = m.getBearing() + (first ? 32 : 16);
    const pts = [pin.lngLat, ...(plan.current?.links.filter((l) => l.pin === id).map((l) => l.path[0]) ?? [])];
    const cam = m.cameraForBounds(boundsOf(pts), { padding: padNow(), pitch: 56, bearing });
    const zoom = Math.min(15.2, cam?.zoom ?? 14.5);
    m.flyTo({ center: cam?.center ?? pin.lngLat, zoom, pitch: 56, bearing, duration: reduced() ? 0 : first ? 2600 : 1700, curve: 1.4, padding: padNow(), essential: true });
  };

  useImperativeHandle(ref, () => ({
    scan(radius) {
      const m = map.current;
      if (!m) return;
      m.stop();
      startRadar(radius);
      const cam = m.cameraForBounds(boundsOf(ringPoints(radius)), { padding: padNow(), pitch: 40, bearing: -10 });
      if (cam) m.easeTo({ ...cam, pitch: 40, bearing: -10, duration: reduced() ? 0 : 1400, padding: padNow() });
    },

    async search(next, onPhase) {
      const m = map.current;
      if (!m) return;
      const Marker = MarkerCls.current;
      if (!Marker) return;
      plan.current = next;
      clearPins();
      setLinks([], () => 0, () => 0);
      lightFamilies(new Set());
      startRadar(next.radius);

      // The search area grows out to the asked-for radius.
      onPhase(`Searching ${next.radius} mi around home`);
      const ringPts = ringPoints(next.radius);
      const cam = m.cameraForBounds(boundsOf(ringPts), { padding: padNow(), pitch: 40, bearing: -10 });
      if (cam) m.easeTo({ ...cam, pitch: 40, bearing: -10, duration: reduced() ? 0 : 1100, padding: padNow() });
      await tween(700, (k) => src(S.radius)?.setData({ type: "FeatureCollection", features: [ringFeature(Math.max(0.05, next.radius * easeOut(k)))] }));

      // Families who rehire someone that fits light up, a few at a time.
      const fams = [...new Set(next.links.map((l) => l.family))];
      onPhase(`${fams.length} Lincoln families rehire someone who fits`);
      for (let i = 0; i < fams.length; i += 3) {
        lightFamilies(new Set(fams.slice(0, i + 3)));
        if (!reduced()) await wait(55);
      }
      await wait(reduced() ? 0 : 250);

      // The people they keep going back to drop onto the map.
      onPhase(`Found ${next.pins.length} ${next.pins.length === 1 ? "person" : "people"} they keep going back to`);
      next.pins.forEach((p, i) => {
        const el = pinElement(p.name, p.initials, p.rank, i * 110, () => selectRef.current(p.id));
        markers.current.set(p.id, new Marker({ element: el, anchor: "bottom" }).setLngLat(p.lngLat).addTo(m));
      });
      await wait(reduced() ? 0 : 300 + next.pins.length * 110);

      // Each vouch draws a line from the family to the person they rehire.
      onPhase("Tracing who rehires whom");
      const order = next.links.map((_, i) => i);
      await tween(1300, (k) =>
        setLinks(
          next.links,
          (_, i) => Math.min(1, Math.max(0, (k * 1.6 - (order[i] / Math.max(1, next.links.length)) * 0.6) / 0.6)),
          () => 1,
        ),
      );

      stopRadar();
      if (next.best) {
        onPhase("Ranking by who you know");
        await wait(reduced() ? 0 : 350);
        emphasise(next.best);
        markSelected(next.best);
        flyTo(next.best, true);
        await wait(reduced() ? 0 : 1500);
      }
    },

    focus(id) {
      emphasise(id);
      markSelected(id);
      flyTo(id);
    },

    overview() {
      const m = map.current;
      const p = plan.current;
      if (!m || !p) return;
      emphasise(null);
      markSelected(null);
      const ringPts = ringPoints(p.radius);
      const cam = m.cameraForBounds(boundsOf(ringPts), { padding: padNow(), pitch: 40, bearing: -10 });
      if (cam) m.easeTo({ ...cam, pitch: 40, bearing: -10, duration: reduced() ? 0 : 1200, padding: padNow() });
    },
  }));

  return (
    <div className="absolute inset-0 bg-[#1b2140]">
      {/* mapbox-gl.css makes the container position: relative, so size it explicitly. */}
      <div ref={box} className="h-full w-full" />
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-6">
          <p className="max-w-sm rounded-2xl bg-white/90 p-5 text-sm text-ink shadow-lg">{failed}</p>
        </div>
      )}
    </div>
  );
}
