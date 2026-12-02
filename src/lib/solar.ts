const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Solar azimuth (° clockwise from true north) and altitude, NOAA low-precision. */
export function solarPosition(at: Date, lat: number, lon: number) {
  const jd = at.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = rad((357.528 + 0.9856003 * n) % 360);
  const lambda = rad(L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const eps = rad(23.439 - 0.0000004 * n);
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const ra = deg(Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  const lmst = (((gmst + lon / 15) % 24) + 24) % 24;
  let H = lmst * 15 - ra;
  H = ((((H + 180) % 360) + 360) % 360) - 180;
  const Hr = rad(H);
  const latR = rad(lat);
  const alt = Math.asin(
    Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(Hr),
  );
  const azS = Math.atan2(
    Math.sin(Hr),
    Math.cos(Hr) * Math.sin(latR) - Math.tan(decl) * Math.cos(latR),
  );
  const az = (deg(azS) + 180 + 360) % 360;
  return { azimuth: az, altitude: deg(alt) };
}