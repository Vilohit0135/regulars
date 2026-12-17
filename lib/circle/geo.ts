// Placing the made-up circle on a real map. Positions in the data are miles east (x) and north (y) of your home;
// here they become longitude and latitude around a neighbourhood centre. Families' dots are rough areas, never addresses.
export const HOME: [number, number] = [-104.9730, 39.7005];

const MILES_PER_DEG_LAT = 69.0;
const MILES_PER_DEG_LNG = 69.0 * Math.cos((HOME[1] * Math.PI) / 180);

export function toLngLat(x: number, y: number): [number, number] {
  return [HOME[0] + x / MILES_PER_DEG_LNG, HOME[1] + y / MILES_PER_DEG_LAT];
}

/** A circle of the given radius in miles around home, as a GeoJSON ring. */
export function ring(miles: number, steps = 96): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return toLngLat(Math.cos(a) * miles, Math.sin(a) * miles);
  });
}

/** A gentle arc between two points (for "this family rehires them" lines). */
export function arc(from: [number, number], to: [number, number], bend = 0.18, steps = 32): [number, number][] {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend;
  const my = (y1 + y2) / 2 + (x2 - x1) * bend;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [(1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2, (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2];
  });
}
