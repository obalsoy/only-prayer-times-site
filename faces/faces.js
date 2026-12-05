/*
  Only Prayer Times: the six Advanced watch faces for Wear OS, drawn in the browser for faces.html.

  Each face is laid out as on the watch, in its own 450-unit square: the positions and sizes come from
  the faces' watchface.xml files, and the sky, ring, moon and Earth pictures follow the app's drawing
  (SkyArt.kt and EarthArt.kt). The times are worked out here from the place, the date and the time
  of day. Nothing is sent anywhere and nothing is stored.
*/
(() => {
'use strict';

/* ---------- constants ---------- */
const TAU = Math.PI * 2, RAD = Math.PI / 180, DAY = 1440, SYN = 29.530588853;
const HORIZON = .60, PEAK = .10, BOTTOM = .96;
const P = {
  skyLow: '#3D6198', skyMid: '#1B2D52', skyHigh: '#080D1A', horizon: '#9CC3F0', sun: '#FFF6D8', gold: '#F2C46B',
  goldTime: '#F2E7C4', label: '#C8D2E0', name: '#B9C2C6', date: '#9FB3B0', soon: '#FF453A', track: '#2C2F33',
  moonDark: '#26282C', highlands: '#EEEADF', limb: '#B3AC9B', icon: '#D4DFDC',
};
const SYS = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
const CLOCK = '"Saira",' + SYS;
let K = 2;   // device pixels per face unit while a face is drawn

const PLACES = [
  { name: 'Makkah', lat: 21.4225, lon: 39.8262, zone: 'Asia/Riyadh', tz: 3 },
  { name: 'Istanbul', lat: 41.0082, lon: 28.9784, zone: 'Europe/Istanbul', tz: 3 },
  { name: 'London', lat: 51.5074, lon: -0.1278, zone: 'Europe/London', tz: 0 },
  { name: 'New York', lat: 40.7128, lon: -74.0060, zone: 'America/New_York', tz: -5 },
  { name: 'Jakarta', lat: -6.2088, lon: 106.8456, zone: 'Asia/Jakarta', tz: 7 },
  { name: 'Cape Town', lat: -33.9249, lon: 18.4241, zone: 'Africa/Johannesburg', tz: 2 },
];
const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const LABEL = { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const HIJRI = ['Muharram', 'Safar', 'Rabi I', 'Rabi II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah'];
const HIJRI_SHORT = ['Muharr.', 'Safar', 'Rabi I', 'Rabi II', 'Jum. I', 'Jum. II', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'D.Qadah', 'D.Hijja'];

/* ---------- the day: the six times, as minutes from the place's midnight ---------- */
const T = {};
let ENV = null;

/* Minutes the place's clock is ahead of UTC on that date, from the browser's time zone data. */
function zoneOffset(place, y, m, d){
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: place.zone, timeZoneName: 'shortOffset', hour: 'numeric' });
    const v = f.formatToParts(new Date(Date.UTC(y, m, d, 12))).find(p => p.type === 'timeZoneName').value;
    if (v === 'GMT' || v === 'UTC') return 0;
    const z = /([+-])(\d{1,2})(?::(\d{2}))?/.exec(v);
    if (z) return (z[1] === '-' ? -1 : 1) * (+z[2] * 60 + +(z[3] || 0));
  } catch (e) { /* an older browser: fall back to standard time */ }
  return place.tz * 60;
}

/*
  The sun for the chosen day, and the six times by the Muslim World League method (Fajr at 18°,
  Isha at 17°) with Standard Asr. Where the sun never gets that low, a seventh of the night is used.
*/
function setup(place, y, m, d){
  const off = zoneOffset(place, y, m, d);
  const doy = Math.round((Date.UTC(y, m, d) - Date.UTC(y, 0, 0)) / 864e5), g = TAU / 365 * (doy - 1);
  const eot = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const noon = 720 - 4 * place.lon - eot + off;
  const sl = Math.sin(place.lat * RAD), cl = Math.cos(place.lat * RAD), sd = Math.sin(dec), cd = Math.cos(dec);
  const cosH = alt => (Math.sin(alt * RAD) - sl * sd) / (cl * cd);
  const ha = alt => Math.acos(Math.max(-1, Math.min(1, cosH(alt)))) / RAD * 4;
  const asrAlt = Math.atan(1 / (1 + Math.tan(Math.abs(place.lat * RAD - dec)))) / RAD;
  const day = ha(-.833), seventh = (DAY - 2 * day) / 7, dawn = a => Math.abs(cosH(a)) > 1 ? day + seventh : ha(a);
  T.fajr = Math.round(noon - dawn(-18)); T.sunrise = Math.round(noon - day); T.dhuhr = Math.round(noon);
  T.asr = Math.round(noon + ha(asrAlt)); T.maghrib = Math.round(noon + day); T.isha = Math.round(noon + dawn(-17));
  // The weather circle needs a number: an example from the season and the latitude, not a forecast.
  const temp = Math.round(30 - .35 * Math.abs(place.lat - dec / RAD));
  ENV = { place, y, m, d, off, dec, noon, sl, cl, sd, cd, temp };
}

/* ---------- words and numbers, as the faces write them ---------- */
function fmt(t){ t = Math.round(t); t = ((t % DAY) + DAY) % DAY; const h = Math.floor(t / 60); return (h % 12 || 12) + ':' + String(t % 60).padStart(2, '0'); }
function fmtClock(t){ t = Math.floor(t); t = ((t % DAY) + DAY) % DAY; const h = Math.floor(t / 60); return String(h % 12 || 12).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
function fmtAP(t){ t = ((Math.floor(t) % DAY) + DAY) % DAY; const h = Math.floor(t / 60); return fmt(t) + (h < 12 ? ' am' : ' pm'); }
function countdown(m){ m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60); return h > 0 ? h + 'h ' + (m % 60) + 'm' : m + 'm'; }
function civil(t){ return new Date(Date.UTC(ENV.y, ENV.m, ENV.d + Math.floor(t / DAY), 12)); }
function dateLabel(t){ const d = civil(t); return WD[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MO[d.getUTCMonth()]; }
/* The Hijri date from the browser's Umm al-Qura calendar, as the apps take theirs from the system. It turns at Maghrib. */
function hijri(t){
  const day = new Date(Date.UTC(ENV.y, ENV.m, ENV.d + Math.floor((t - T.maghrib) / DAY) + 1, 12));
  let d = 0, m = 0, y = 0;
  try {
    for (const p of new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }).formatToParts(day)){
      if (p.type === 'day') d = +p.value; else if (p.type === 'month') m = +p.value; else if (p.type === 'year') y = parseInt(p.value, 10);
    }
  } catch (e) { /* no Hijri calendar in this browser */ }
  if (!d || !m || !y) return null;
  return { day: d, full: d + ' ' + HIJRI[m - 1], short: d + ' ' + HIJRI_SHORT[m - 1], label: d + ' ' + HIJRI[m - 1] + ' ' + y, year: String(y) };
}
function moonAge(t){
  const days = (Date.UTC(ENV.y, ENV.m, ENV.d) + (t - ENV.off) * 60000 - Date.UTC(2000, 0, 6, 18, 14)) / 864e5;
  return ((days % SYN) + SYN) % SYN;
}

/* ---------- the sun graph: the curve, the light, the day that holds a moment ---------- */
function G(d){
  const g = { d }; for (const k of KEYS) g[k] = T[k] + d * DAY;
  g.start = g.dhuhr - DAY / 2;
  g.half = Math.PI * (g.maghrib - g.sunrise) / DAY;
  g.hc = Math.min(Math.cos(g.half), .95);
  g.rise = (HORIZON - PEAK) / (1 - g.hc); g.fall = BOTTOM - HORIZON;
  return g;
}
function graphAt(t){ return G(Math.floor((t - (T.dhuhr - DAY / 2)) / DAY)); }
function gy(g, t){
  const a = t < g.dhuhr ? g.half * (t - g.dhuhr) / (g.dhuhr - g.sunrise) : g.half * (t - g.dhuhr) / (g.maghrib - g.dhuhr);
  const v = Math.cos(a) - g.hc;
  return v >= 0 ? HORIZON - g.rise * v : HORIZON + g.fall * (1 - Math.exp(g.rise * v / g.fall));
}
function glight(g, t){
  if (t <= g.fajr || t >= g.isha) return 0;
  if (t < g.sunrise) return (t - g.fajr) / (g.sunrise - g.fajr);
  if (t <= g.maghrib) return 1;
  return (g.isha - t) / (g.isha - g.maghrib);
}
function gup(g, t){ return t > g.sunrise && t < g.maghrib; }
function around(from, to){
  const out = [];
  for (let d = Math.floor(from / DAY) - 1; d <= Math.floor(to / DAY) + 1; d++)
    for (const k of KEYS){ const t = T[k] + d * DAY; if (t >= from && t <= to) out.push({ key: k, t }); }
  return out.sort((a, b) => a.t - b.t);
}
function thirds(a, b){ const n = b - a; return [a + n / 3, a + n / 2, a + 2 * n / 3].map(t => ({ t, text: fmt(t), night: true })); }
function nightOf(t){ const d = Math.floor(t / DAY); return t < T.fajr + d * DAY ? thirds(T.maghrib + (d - 1) * DAY, T.fajr + d * DAY) : thirds(T.maghrib + d * DAY, T.fajr + (d + 1) * DAY); }

/* Everything a face draws from, for one moment. */
function state(t){
  const all = around(t - 2 * DAY, t + 2 * DAY); let next = null, prev = null;
  for (const x of all){ if (x.t > t){ next = x; break; } prev = x; }
  const left = next.t - t, d = Math.floor(next.t / DAY);
  return { t, g: graphAt(t), next, prev, nextKey: next.key, left, soon: left < 30,
    listed: KEYS.map(k => ({ key: k, t: T[k] + d * DAY })) };
}
function dayMarks(S){ return KEYS.map(k => ({ t: S.g[k], text: fmt(T[k]), next: k === S.nextKey, above: k === 'sunrise' || k === 'dhuhr' || k === 'maghrib' })); }

/* ---------- small drawing helpers ---------- */
function font(size, o){ return (o.weight || 400) + ' ' + size + 'px ' + (o.font || SYS); }
function text(c, s, x, y, size, color, o){
  o = o || {}; c.font = font(size, o); c.fillStyle = color; c.textAlign = o.align || 'center'; c.textBaseline = o.base || 'alphabetic'; c.fillText(s, x, y);
}
function width(c, s, size, o){ c.font = font(size, o || {}); return c.measureText(s).width; }
/* Text centred in a box, as a face's PartText or DigitalClock draws it; shrunk if it would not fit. */
function boxText(c, s, x, y, w, h, size, color, o){
  o = o || {}; c.font = font(size, o);
  const tw = c.measureText(s).width; let z = size;
  if (tw > w - 2) { z = size * (w - 2) / tw; c.font = font(z, o); }
  const m = c.measureText('0'), asc = m.actualBoundingBoxAscent || z * .72;
  c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(s, x + w / 2, y + h / 2 + asc / 2);
}
function rr(c, x, y, w, h, r){
  r = Math.min(r, w / 2, h / 2); c.beginPath();
  if (c.roundRect){ c.roundRect(x, y, w, h, r); return; }
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function disc(c, x, y, r){ c.beginPath(); c.arc(x, y, r, 0, TAU); }
function markStroke(c, m, w){
  if (m.night){ c.strokeStyle = 'rgba(255,255,255,.32)'; c.lineWidth = w * .7; c.setLineDash([1.2, 2.4]); }
  else if (m.next){ c.strokeStyle = P.gold; c.lineWidth = w * 1.25; c.setLineDash([2, 2.2]); }
  else { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = w; c.setLineDash([2, 2.2]); }
  c.lineCap = 'butt';
}
/* The sun: a glowing disc by day, the same disc without the glow once it is down. */
function sun(c, x, y, up){
  c.setLineDash([]);
  if (up){
    const g = c.createRadialGradient(x, y, 0, x, y, 17.6); g.addColorStop(0, 'rgba(255,227,154,.85)'); g.addColorStop(1, 'rgba(255,227,154,0)');
    c.fillStyle = g; disc(c, x, y, 17.6); c.fill();
    c.fillStyle = P.sun; disc(c, x, y, 5.2); c.fill();
  } else {
    c.fillStyle = 'rgba(255,227,154,.85)'; disc(c, x, y, 5.2); c.fill();
  }
}
function youAreHere(c, x, y){
  c.setLineDash([]); c.fillStyle = '#000'; disc(c, x, y, 6.5); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 1.6; disc(c, x, y, 4.6); c.stroke();
  c.fillStyle = '#fff'; disc(c, x, y, 1.6); c.fill();
}

/* ---------- the sky band shared by A and B ---------- */
function band(c, o){
  const x = o.x, top = o.top, bottom = o.bottom, w = o.w, start = o.start, h = bottom - top, hz = top + HORIZON * h, skyH = hz - top;
  const px = t => x + (t - start) / DAY * w, py = t => top + o.y(t) * h;
  c.save(); c.beginPath(); c.rect(x, top, w, skyH); c.clip();
  let g = c.createLinearGradient(0, hz, 0, top); g.addColorStop(0, P.skyLow); g.addColorStop(.5, P.skyMid); g.addColorStop(1, P.skyHigh);
  c.fillStyle = g; c.fillRect(x, top, w, skyH);
  const end = start + DAY, stops = [start, end].concat(o.breaks.filter(t => t > start && t < end)).sort((a, b) => a - b);
  g = c.createLinearGradient(x, 0, x + w, 0);
  for (const t of stops) g.addColorStop(Math.min(1, Math.max(0, (t - start) / DAY)), 'rgba(0,0,0,' + (1 - o.light(t)).toFixed(3) + ')');
  c.fillStyle = g; c.fillRect(x, top, w, skyH);
  const ry = skyH * .6, rx = Math.max(o.glowW, 12) * 1.7;
  for (const t of o.glows){
    c.save(); c.translate(px(t), hz); c.scale(rx / ry, 1);
    const rg = c.createRadialGradient(0, 0, 0, 0, 0, ry); rg.addColorStop(0, 'rgba(233,137,76,.65)'); rg.addColorStop(1, 'rgba(233,137,76,0)');
    c.fillStyle = rg; disc(c, 0, 0, ry); c.fill(); c.restore();
  }
  c.restore();
  for (const m of o.marks){
    const mx = px(m.t); if (mx < x - .01 || mx > x + w + .01) continue;
    markStroke(c, m, 1.3); c.beginPath(); c.moveTo(mx, top); c.lineTo(mx, bottom); c.stroke();
  }
  c.setLineDash([]);
  c.strokeStyle = P.horizon; c.lineWidth = .95; c.beginPath(); c.moveTo(x, hz); c.lineTo(x + w, hz); c.stroke();
  const curve = () => { c.beginPath(); for (let k = 0; k <= 240; k++){ const t = start + DAY * k / 240; if (k) c.lineTo(px(t), py(t)); else c.moveTo(px(t), py(t)); } };
  c.lineWidth = 1.3; c.lineCap = 'round'; c.lineJoin = 'round';
  curve(); c.strokeStyle = 'rgba(255,255,255,.45)'; c.stroke();
  c.save(); c.beginPath(); c.rect(x, top, w, skyH); c.clip(); curve(); c.strokeStyle = '#fff'; c.stroke(); c.restore();
  const sy = py(o.now); sun(c, px(o.now), sy, o.up(o.now) && sy < hz);
}
/* One row of times, each over its own line, nudged apart if two would touch and kept between lo and hi. */
function rowLabels(c, row, xOf, baseline, lo, hi){
  const items = row.map(m => ({ m, x: xOf(m.t), w: width(c, m.text, 17) })).sort((a, b) => a.x - b.x);
  for (let i = 1; i < items.length; i++){ const apart = (items[i - 1].w + items[i].w) / 2 + 4; if (items[i].x - items[i - 1].x < apart) items[i].x = items[i - 1].x + apart; }
  for (let i = items.length - 1; i >= 0; i--){
    const it = items[i]; it.x = Math.min(Math.max(it.x, lo + it.w / 2), hi - it.w / 2);
    if (i < items.length - 1){ const apart = (it.w + items[i + 1].w) / 2 + 4; if (items[i + 1].x - it.x < apart) it.x = items[i + 1].x - apart; }
  }
  for (const it of items) text(c, it.m.text, it.x, baseline, 17, it.m.next ? P.gold : P.label);
}
/* Face A's picture, 360 x 128: the day's graph with Dhuhr in the middle. */
function sunGraph(c, S){
  const g = S.g, marks = dayMarks(S), w = 360, top = 24, bottom = 106;
  band(c, { x: 0, w, top, bottom, start: g.start, now: S.t, y: t => gy(g, t), light: t => glight(g, t), up: t => gup(g, t),
    breaks: [g.fajr, g.sunrise, g.maghrib, g.isha], glows: [g.sunrise, g.maghrib], glowW: (g.sunrise - g.fajr) / DAY * w, marks });
  const xOf = t => (t - g.start) / DAY * w;
  rowLabels(c, marks.filter(m => m.above), xOf, top - 7, 0, w);
  rowLabels(c, marks.filter(m => !m.above), xOf, bottom + 19, 0, w);
}
/* Face B's picture, 360 x 170: 24 hours with the sun held in the middle, and the grid of six times under it. */
function centredSky(c, S){
  const from = S.t - DAY / 2, to = S.t + DAY / 2, all = around(from, to), w = 360;
  band(c, { x: 0, w, top: 0, bottom: 70, start: from, now: S.t,
    y: t => gy(graphAt(t), t), light: t => glight(graphAt(t), t), up: t => gup(graphAt(t), t),
    breaks: all.filter(x => x.key !== 'dhuhr' && x.key !== 'asr').map(x => x.t),
    glows: all.filter(x => x.key === 'sunrise' || x.key === 'maghrib').map(x => x.t),
    glowW: (T.sunrise - T.fajr) / DAY * w, marks: all.map(x => ({ t: x.t, next: x.t === S.next.t })) });
  S.listed.forEach((it, i) => {
    const x = [90, 180, 270][i % 3], y = i < 3 ? 90 : 140, next = it.key === S.nextKey;
    text(c, LABEL[it.key], x, y, 15, next ? P.gold : P.name);
    text(c, fmt(it.t), x, y + 25, 24, next ? P.goldTime : '#fff');
  });
}

/* ---------- the sky ring of faces C and E ---------- */
function annulus(c, cx, cy, inner, outer){ c.beginPath(); c.arc(cx, cy, outer, 0, TAU); c.moveTo(cx + inner, cy); c.arc(cx, cy, inner, 0, TAU); c.clip('evenodd'); }
function ring(c, S){
  const g = S.g, cx = 225, cy = 225, inner = 192, outer = 221, labR = 168;
  const ang = t => (t - g.dhuhr) / DAY * TAU - Math.PI / 2, at = (a, r) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  c.save(); annulus(c, cx, cy, inner, outer);
  const gr = c.createRadialGradient(cx, cy, 0, cx, cy, outer);
  gr.addColorStop(0, P.skyLow); gr.addColorStop(inner / outer, P.skyLow); gr.addColorStop((inner + outer) / 2 / outer, P.skyMid); gr.addColorStop(1, P.skyHigh);
  c.fillStyle = gr; c.fillRect(cx - outer, cy - outer, 2 * outer, 2 * outer);
  // Night: one sweep round the centre, starting at midnight at the bottom.
  const turns = [0, 1].concat([g.fajr, g.sunrise, g.maghrib, g.isha].map(t => (t - g.start) / DAY)).filter(v => v >= 0 && v <= 1).sort((a, b) => a - b);
  if (c.createConicGradient){
    const cg = c.createConicGradient(Math.PI / 2, cx, cy);
    for (const v of turns) cg.addColorStop(v, 'rgba(11,14,21,' + (1 - glight(g, g.start + v * DAY)).toFixed(3) + ')');
    c.fillStyle = cg; c.fillRect(cx - outer, cy - outer, 2 * outer, 2 * outer);
  }
  for (const t of [g.sunrise, g.maghrib]){
    const p = at(ang(t), inner), wg = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], 44);
    wg.addColorStop(0, 'rgba(233,137,76,.7)'); wg.addColorStop(1, 'rgba(233,137,76,0)'); c.fillStyle = wg; disc(c, p[0], p[1], 44); c.fill();
  }
  c.restore();
  c.setLineDash([]); c.strokeStyle = 'rgba(156,195,240,.9)'; c.lineWidth = 1; disc(c, cx, cy, inner); c.stroke();
  for (const m of dayMarks(S).concat(nightOf(S.t))){
    const a = ang(m.t), p1 = at(a, inner - 6), p2 = at(a, outer);
    markStroke(c, m, 1.5); c.beginPath(); c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.stroke();
    const lp = at(a, labR);
    if (m.night) text(c, m.text, lp[0], lp[1], 13.5, 'rgba(200,210,224,.55)', { base: 'middle' });
    else text(c, m.text, lp[0], lp[1], 17, m.next ? P.gold : P.label, { base: 'middle' });
  }
  const sp = at(ang(S.t), (inner + outer) / 2); sun(c, sp[0], sp[1], gup(g, S.t));
}

/* ---------- the moon, with the Hijri date round it (the app's 100-unit picture, scaled to its circle) ---------- */
const MARIA = [[-.60,-.02,.28,.48,10],[-.30,-.45,.30,.25,-10],[0,-.74,.42,.07,0],[.20,-.42,.17,.16,0],[.38,-.12,.22,.17,20],[.70,-.25,.09,.12,0],
  [.58,.15,.12,.18,10],[.38,.30,.09,.09,0],[0,-.22,.09,.06,0],[-.30,-.08,.17,.12,0],[-.32,.22,.10,.08,0],[-.15,.40,.20,.14,0],[-.48,.42,.10,.10,0]];
const CRATERS = [[-.12,.72,.95,.05],[-.30,-.10,.75,.04],[-.73,-.30,.95,.03],[-.45,-.05,.6,.03]];
/* The moon changes slowly, so each picture is kept and drawn again until its phase moves on by a tenth of a day. */
const MOONS = new Map();
function moon(c, x0, y0, size, S){
  const age = Math.round(moonAge(S.t) * 10) / 10, southern = ENV.place.lat < 0;
  const key = size + ' ' + K.toFixed(3) + ' ' + age + ' ' + southern;
  let pic = MOONS.get(key);
  if (!pic){
    pic = moonPicture(size, age, southern);
    if (MOONS.size > 40) MOONS.clear();
    MOONS.set(key, pic);
  }
  c.drawImage(pic, x0, y0, size, size);
  moonText(c, x0, y0, size, S);
}
function moonPicture(size, age, southern){
  const out = document.createElement('canvas'), n = Math.max(8, Math.ceil(size * K)); out.width = n; out.height = n;
  const c = out.getContext('2d'); c.scale(n / size, n / size);
  const f = size / 100, r = 21 * f, cx = size / 2, cy = size / 2;
  const pad = 4, box = 2 * (r + pad), px = Math.max(8, Math.ceil(box * K)), kk = px / box;
  const layer = draw => { const cv = document.createElement('canvas'); cv.width = px; cv.height = px; const x = cv.getContext('2d'); x.scale(kk, kk); x.translate(r + pad, r + pad); draw(x); return cv; };
  const seas = x => { for (const m of MARIA){ x.save(); x.translate(m[0] * r, m[1] * r); x.rotate(m[4] * RAD); x.beginPath(); x.ellipse(0, 0, m[2] * r, m[3] * r, 0, 0, TAU); x.fill(); x.restore(); } };
  const face = x => {
    x.save(); if (southern) x.rotate(Math.PI);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, P.highlands); g.addColorStop(.5, P.highlands); g.addColorStop(1, P.limb);
    x.fillStyle = g; disc(x, 0, 0, r); x.fill(); disc(x, 0, 0, r); x.clip();
    x.save(); x.filter = 'blur(' + (r * .05 * kk).toFixed(2) + 'px)'; x.fillStyle = 'rgba(122,119,111,.6)'; seas(x); x.restore();
    const tx = -.12 * r, ty = .72 * r; x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = r * .03; x.lineCap = 'round';
    for (let k = 0; k < 10; k++){ const a = TAU * k / 10 + .3, len = r * (.35 + .25 * ((k * 7) % 5) / 4); x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx + Math.cos(a) * len, ty + Math.sin(a) * len); x.stroke(); }
    for (const m of CRATERS){ x.fillStyle = 'rgba(255,255,255,' + m[2] + ')'; disc(x, m[0] * r, m[1] * r, m[3] * r); x.fill(); }
    x.restore();
  };
  c.save();
  c.fillStyle = P.moonDark; disc(c, cx, cy, r); c.fill();
  c.globalAlpha = .16; c.drawImage(layer(face), cx - r - pad, cy - r - pad, box, box); c.globalAlpha = 1;
  // The lit part: the lit half of a slightly larger disc, then the terminator back across the moon.
  const big = r + 3, side = (age < SYN / 2 ? 1 : -1) * (southern ? -1 : 1), term = Math.max(r * Math.abs(Math.cos(TAU * age / SYN)), .01);
  const sweep = ((1 - Math.cos(TAU * age / SYN)) / 2 > .5 ? side : -side) * Math.PI;
  const lit = layer(x => {
    face(x); x.globalCompositeOperation = 'destination-in'; x.filter = 'blur(' + (.9 * r / 21 * kk).toFixed(2) + 'px)';
    x.beginPath(); x.moveTo(0, -big); x.arc(0, 0, big, -Math.PI / 2, -Math.PI / 2 + side * Math.PI, side < 0);
    x.ellipse(0, 0, term, r, 0, Math.PI / 2, Math.PI / 2 + sweep, sweep < 0); x.closePath(); x.fillStyle = '#fff'; x.fill();
  });
  c.drawImage(lit, cx - r - pad, cy - r - pad, box, box);
  c.restore();
  return out;
}
function moonText(c, x0, y0, size, S){
  const f = size / 100, cx = x0 + size / 2, cy = y0 + size / 2;
  const h = hijri(S.t); if (!h) return;
  // The day and month over the top, the full month name if it fits large enough, and the year straight below.
  const R = 35.5 * f, room = Math.PI * R * .84, fitted = s => Math.min(16 * f, 16 * f * room / Math.max(width(c, s, 16 * f, { weight: 500 }), 1));
  const top = fitted(h.full) >= 13.5 * f ? h.full : h.short;
  arcText(c, top, cx, cy, R, fitted(top), P.label);
  text(c, h.year, cx, cy + 43 * f, 16.5 * f, 'rgba(200,210,224,.8)', { weight: 500 });
}
function arcText(c, s, cx, cy, R, size, color){
  c.font = '500 ' + size + 'px ' + SYS; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const chars = Array.from(s), ws = chars.map(ch => c.measureText(ch).width), total = ws.reduce((a, b) => a + b, 0); let acc = 0;
  chars.forEach((ch, i) => {
    const a = -Math.PI / 2 + (acc + ws[i] / 2 - total / 2) / R; acc += ws[i];
    c.save(); c.translate(cx + R * Math.cos(a), cy + R * Math.sin(a)); c.rotate(a + Math.PI / 2); c.fillText(ch, 0, 0); c.restore();
  });
}

/* ---------- the parts each face draws itself: battery, weather, the next prayer ---------- */
function ringArc(c, cx, cy, s, level, colour){
  const r = s * .9167 / 2, lw = s * .0555; c.setLineDash([]); c.lineWidth = lw;
  if (level < 1){ c.strokeStyle = P.track; disc(c, cx, cy, r); c.stroke(); }
  c.strokeStyle = colour; c.lineCap = level < 1 ? 'round' : 'butt';
  c.beginPath(); c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU * level); c.stroke(); c.lineCap = 'butt';
}
/* The battery circle, `s` units across at x, y, with an example level. */
function battery(c, x, y, s, size){
  ringArc(c, x + s / 2, y + s / 2, s, .84, P.date);
  c.fillStyle = P.icon;
  c.fillRect(x + s * .4722, y + s * .1806, s * .0555, s * .0278);
  rr(c, x + s * .4306, y + s * .2083, s * .1389, s * .1944, s * .0278); c.fill();
  boxText(c, '84%', x + s * .083, y + s * .448, s * .833, s * .365, size, '#fff');
}
/* The weather circle, with an example temperature: a sun by day, a crescent by night. */
function weather(c, x, y, s, size, S){
  ringArc(c, x + s / 2, y + s / 2, s, 1, P.date);
  const b = s * .33, bx = x + s * .335, by = y + s * .13, day = glight(S.g, S.t) > .5;
  c.fillStyle = P.icon; c.strokeStyle = P.icon;
  if (day){
    const cx = bx + b * .507, cy = by + b * .507;
    disc(c, cx, cy, b * .169); c.fill();
    c.lineWidth = b * .072; c.lineCap = 'round';
    for (let i = 0; i < 8; i++){ const a = i * TAU / 8; c.beginPath(); c.moveTo(cx + Math.cos(a) * b * .262, cy + Math.sin(a) * b * .262); c.lineTo(cx + Math.cos(a) * b * .363, cy + Math.sin(a) * b * .363); c.stroke(); }
    c.lineCap = 'butt';
  } else {
    c.save(); disc(c, bx + b * .528, by + b * .507, b * .296); c.fill();
    c.globalCompositeOperation = 'destination-out'; disc(c, bx + b * .676, by + b * .38, b * .253); c.fill(); c.restore();
  }
  boxText(c, ENV.temp + '°', x + s * .083, y + s * .448, s * .833, s * .365, size, '#fff');
}
function nextLine(c, S, x, y, w, h, size){
  const s = LABEL[S.nextKey] + ' ' + fmt(S.next.t) + ' · in ' + countdown(S.left);
  boxText(c, s, x, y, w, h, size, S.soon ? P.soon : P.goldTime, { weight: 500 });
}
function dateText(c, t, x, y, w, h, size){ boxText(c, dateLabel(t), x, y, w, h, size, P.date); }
function clockText(c, t, x, y, w, h, size){ boxText(c, fmtClock(t), x, y, w, h, size, '#fff', { font: CLOCK, weight: 300 }); }
/* A circle drawn at `scale` of its size about its centre, as face E's smaller battery and weather. */
function scaled(c, x, y, s, scale, draw){
  c.save(); c.translate(x + s / 2, y + s / 2); c.scale(scale, scale); c.translate(-(x + s / 2), -(y + s / 2)); draw(); c.restore();
}

/* ---------- the Earth: shading, land and the views of faces D, E and F ---------- */
function mix(a, b, k){ return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
const C_DAY = [0x3D, 0x61, 0x98], C_MID = [0x1B, 0x2D, 0x52], C_NIGHT = [5, 7, 12], C_WARM = [0xE9, 0x89, 0x4C];
/* Blue by day, an amber edge where the sun is rising or setting, then night: a colour for every sine of the sun's height. */
const SHADES = 4096, SHADE = new Uint32Array(SHADES + 1);
(() => {
  const little = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  for (let i = 0; i <= SHADES; i++){
    const alt = Math.asin(Math.max(-1, Math.min(1, i / SHADES * 2 - 1))) / RAD;
    let col = alt >= 0 ? mix(C_MID, C_DAY, Math.min(1, alt / 35)) : alt > -18 ? mix(C_NIGHT, C_MID, Math.pow(1 + alt / 18, 2)) : C_NIGHT;
    const w = Math.max(0, 1 - Math.abs(alt + 1) / 7) * .55; if (w) col = mix(col, C_WARM, w);
    const [r, g, b] = col.map(v => Math.round(v));
    SHADE[i] = little ? (255 << 24 | b << 16 | g << 8 | r) >>> 0 : (r << 24 | g << 16 | b << 8 | 255) >>> 0;
  }
})();
function sunLon(t){ return ENV.place.lon - (t - ENV.noon) / 4; }

/* The land, flat: one picture of the whole Earth, 4 pixels to a degree, white on land and clear on the sea and lakes. Made once. */
const PER_DEGREE = 4;
let FLAT = null, FLAT_ALPHA = null;
function flatLand(){
  if (FLAT) return FLAT;
  const data = window.OnlyPrayerTimesEarth || { land: [], water: [] };
  const parse = list => list.map(s => s.trim().split(/\s+/).map(p => p.split(',').map(Number)));
  const cv = document.createElement('canvas'); cv.width = 360 * PER_DEGREE; cv.height = 180 * PER_DEGREE;
  const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff';
  const fill = polys => { for (const poly of polys){ x.beginPath(); poly.forEach((p, i) => { const X = (p[0] + 180) * PER_DEGREE, Y = (90 - p[1]) * PER_DEGREE; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); x.closePath(); x.fill(); } };
  fill(parse(data.land)); x.globalCompositeOperation = 'destination-out'; fill(parse(data.water));
  const px = x.getImageData(0, 0, cv.width, cv.height).data; FLAT_ALPHA = new Uint8Array(cv.width * cv.height);
  for (let i = 0; i < FLAT_ALPHA.length; i++) FLAT_ALPHA[i] = px[i * 4 + 3];
  FLAT = cv; return cv;
}
function landAt(lat, lon){
  const w = 360 * PER_DEGREE, h = 180 * PER_DEGREE, fx = (lon + 180) * PER_DEGREE - .5, fy = (90 - lat) * PER_DEGREE - .5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
  const a = (xx, yy) => FLAT_ALPHA[Math.min(h - 1, Math.max(0, yy)) * w + ((xx % w) + w) % w];
  return ((a(x0, y0) * (1 - ax) + a(x0 + 1, y0) * ax) * (1 - ay) + (a(x0, y0 + 1) * (1 - ax) + a(x0 + 1, y0 + 1) * ax) * ay);
}
/*
  A round view of the Earth, n pixels across: which place each pixel shows (worked out once for a
  place and size), the land on it, and the light at any moment, which costs one cosine a pixel.
*/
const VIEWS = {};
function view(key, n, where){
  const id = ENV.place.name + ' ' + n;
  if (VIEWS[key] && VIEWS[key].id === id) return VIEWS[key];
  flatLand();
  const sinLat = new Float32Array(n * n), cosLat = new Float32Array(n * n), lon = new Float32Array(n * n), inside = new Uint8Array(n * n);
  const landCv = document.createElement('canvas'); landCv.width = n; landCv.height = n;
  const lx = landCv.getContext('2d'), li = lx.createImageData(n, n), ld = li.data;
  for (let j = 0, p = 0; j < n; j++) for (let i = 0; i < n; i++, p++){
    const q = where((i + .5) / n * 2 - 1, (j + .5) / n * 2 - 1); if (!q) continue;
    inside[p] = 1; sinLat[p] = Math.sin(q[0] * RAD); cosLat[p] = Math.cos(q[0] * RAD); lon[p] = q[1];
    ld[p * 4] = ld[p * 4 + 1] = ld[p * 4 + 2] = 255; ld[p * 4 + 3] = landAt(q[0], q[1]);
  }
  lx.putImageData(li, 0, 0);
  const cv = document.createElement('canvas'); cv.width = n; cv.height = n;
  const v = { id, n, sinLat, cosLat, lon, inside, land: landCv, cv, ctx: cv.getContext('2d') };
  v.img = v.ctx.createImageData(n, n); v.px = new Uint32Array(v.img.data.buffer);
  VIEWS[key] = v; return v;
}
/* The view lit by the sun at minute t. */
function shade(v, t){
  const sl = sunLon(t), sd = ENV.sd, cd = ENV.cd, px = v.px;
  for (let p = 0; p < px.length; p++){
    if (!v.inside[p]){ px[p] = 0; continue; }
    const s = v.sinLat[p] * sd + v.cosLat[p] * cd * Math.cos((v.lon[p] - sl) * RAD);
    px[p] = SHADE[Math.round((s + 1) / 2 * SHADES)];
  }
  v.ctx.putImageData(v.img, 0, 0); return v.cv;
}
function landOver(c, cv, x, y, w, h){
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .13; c.drawImage(cv, x, y, w, h); c.restore();
}
function veil(c, cx, cy, radius, inner, middle, at, x, y, w, h){
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, 'rgba(0,0,0,' + inner + ')'); g.addColorStop(at, 'rgba(0,0,0,' + middle + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(x, y, w, h);
}
function polyline(c, pts){
  let pen = false; c.beginPath();
  for (const p of pts){ if (!p){ pen = false; continue; } if (pen) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); pen = true; }
  c.stroke();
}

/* Face D's picture, 450 x 164: the whole Earth as a band, the wearer's longitude in the middle. */
let BAND = null;
function bandPicture(c, S){
  const X0 = 12, W = 426, top = 28, bot = 138, H = bot - top, north = 74, south = -56, t = S.t, lon0 = ENV.place.lon;
  const yOf = lat => top + (north - lat) / (north - south) * H;
  const w = Math.ceil(W * K * .75), h = Math.ceil(H * K * .75);
  if (!BAND || BAND.width !== w || BAND.height !== h){ BAND = document.createElement('canvas'); BAND.width = w; BAND.height = h; }
  const bx = BAND.getContext('2d'), img = bx.createImageData(w, h), px = new Uint32Array(img.data.buffer), sl = sunLon(t);
  const cosCol = new Float32Array(w);
  for (let i = 0; i < w; i++) cosCol[i] = Math.cos((lon0 + ((i + .5) / w - .5) * 360 - sl) * RAD);
  for (let j = 0; j < h; j++){
    const f = (north - (j + .5) / h * (north - south)) * RAD, a = Math.sin(f) * ENV.sd, b = Math.cos(f) * ENV.cd;
    for (let i = 0; i < w; i++) px[j * w + i] = SHADE[Math.round((a + b * cosCol[i] + 1) / 2 * SHADES)];
  }
  bx.putImageData(img, 0, 0);
  c.save(); c.beginPath(); c.rect(X0, top, W, H); c.clip();
  c.drawImage(BAND, X0, top, W, H);
  const flat = flatLand(), sy = (90 - north) * PER_DEGREE, sh = (north - south) * PER_DEGREE;
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = .13;
  for (const turn of [-360, 0, 360]) c.drawImage(flat, 0, sy, flat.width, sh, X0 + W / 2 + (turn - 180 - lon0) / 360 * W, top, W, H);
  c.restore();
  const yHere = yOf(ENV.place.lat);
  c.setLineDash([]); c.strokeStyle = P.horizon; c.lineWidth = .95; c.beginPath(); c.moveTo(X0, yHere); c.lineTo(X0 + W, yHere); c.stroke();
  const start = t - DAY / 2, xOf = m => X0 + (m - start) / DAY * W;
  const marks = around(start, t + DAY / 2).map(x => ({ t: x.t, text: fmt(x.t), next: x.t === S.next.t, above: x.key === 'sunrise' || x.key === 'dhuhr' || x.key === 'maghrib' }));
  for (const m of marks){ const x = xOf(m.t); markStroke(c, m, 1.3); c.beginPath(); c.moveTo(x, top); c.lineTo(x, bot); c.stroke(); }
  const off = ((sl - lon0 + 540) % 360 + 360) % 360 - 180;
  c.save(); c.beginPath(); c.rect(X0, top, W, H); c.clip(); sun(c, X0 + W / 2 + off / 360 * W, yOf(ENV.dec / RAD), true); c.restore();
  youAreHere(c, X0 + W / 2, yHere);
  rowLabels(c, marks.filter(m => m.above), xOf, top - 8, X0 + 42, X0 + W - 42);
  rowLabels(c, marks.filter(m => !m.above), xOf, bot + 20, X0 + 42, X0 + W - 42);
}

/* Face E's picture, 276 across: the Earth from above the North Pole, the wearer's meridian pointing up. */
function polarPicture(c, S){
  const R = 138, edge = Math.min(-20, ENV.place.lat - 25), span = 90 - edge, lon0 = ENV.place.lon;
  const v = view('E', Math.ceil(2 * R * K), (x, y) => { const d = Math.hypot(x, y); return d > 1 ? null : [90 - d * span, lon0 + Math.atan2(-x, -y) / RAD]; });
  c.save(); disc(c, R, R, R); c.clip();
  c.drawImage(shade(v, S.t), 0, 0, 2 * R, 2 * R);
  landOver(c, v.land, 0, 0, 2 * R, 2 * R);
  c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(R, R); c.lineTo(R, 0); c.stroke(); c.setLineDash([]);
  veil(c, R, R + 34, 120, .82, .62, .6, 0, 0, 2 * R, 2 * R);
  c.restore();
  c.strokeStyle = 'rgba(156,195,240,.45)'; c.lineWidth = 1; disc(c, R, R, R - .5); c.stroke();
  youAreHere(c, R, R - (90 - ENV.place.lat) / span * R);
}

/* Face F's picture, 450 across: a globe with the wearer in the middle and north up, and where each time is happening now. */
function globePicture(c, S){
  const cx = 225, cy = 225, R = 214, t = S.t, lat0 = ENV.place.lat, l0 = ENV.place.lon, s0 = ENV.sl, c0 = ENV.cl;
  const proj = (lat, lon) => {
    const f = lat * RAD, d = (lon - l0) * RAD, cf = Math.cos(f), sf = Math.sin(f), cdl = Math.cos(d);
    if (s0 * sf + c0 * cf * cdl < 0) return null;
    return [cx + R * cf * Math.sin(d), cy - R * (c0 * sf - s0 * cf * cdl)];
  };
  const v = view('F', Math.ceil(2 * R * K), (x, yDown) => {
    const y = -yDown, r2 = x * x + y * y; if (r2 > 1) return null;
    const cc = Math.sqrt(1 - r2); return [Math.asin(Math.max(-1, Math.min(1, cc * s0 + y * c0))) / RAD, l0 + Math.atan2(x, c0 * cc - y * s0) / RAD];
  });
  c.save(); disc(c, cx, cy, R); c.clip();
  c.drawImage(shade(v, t), cx - R, cy - R, 2 * R, 2 * R);
  landOver(c, v.land, cx - R, cy - R, 2 * R, 2 * R);
  const round = c.createRadialGradient(cx, cy, 0, cx, cy, R); round.addColorStop(0, 'rgba(0,0,0,0)'); round.addColorStop(.45, 'rgba(0,0,0,0)'); round.addColorStop(1, 'rgba(0,0,0,.5)');
  c.fillStyle = round; c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  // The wearer's latitude, right round the globe.
  const mine = []; for (let d = -180; d <= 180; d += 3) mine.push(proj(lat0, l0 + d));
  c.setLineDash([]); c.strokeStyle = 'rgba(156,195,240,.8)'; c.lineWidth = .95; polyline(c, mine);
  // Each line: the places where the sun stands at that time's height just now; west of the sun it is morning, east of it afternoon.
  // The Asr line has a true corner where the sun is overhead at noon, so that latitude is drawn exactly.
  const ls = sunLon(t), sd = ENV.sd, cd = ENV.cd;
  const lats = []; for (let lat = -88; lat <= 88; lat += 2) lats.push(lat); lats.push(ENV.dec / RAD); lats.sort((a, b) => a - b);
  const where = (altOf, side) => lats.map(lat => {
    const f = lat * RAD, ch = (Math.sin(altOf(lat) * RAD) - Math.sin(f) * sd) / (Math.cos(f) * cd);
    return Math.abs(ch) > 1 ? null : proj(lat, ls + side * Math.acos(ch) / RAD);
  });
  const lines = {
    fajr: where(() => -18, -1), sunrise: where(() => -.833, -1), dhuhr: lats.map(lat => proj(lat, ls)),
    asr: where(lat => Math.atan(1 / (1 + Math.tan(Math.abs(lat * RAD - ENV.dec)))) / RAD, 1), maghrib: where(() => -.833, 1), isha: where(() => -17, 1),
  };
  for (const k of KEYS){ markStroke(c, { next: k === S.nextKey }, 1.5); polyline(c, lines[k]); }
  c.setLineDash([]);
  const sp = proj(ENV.dec / RAD, ls); if (sp) sun(c, sp[0], sp[1], true);
  // Each time where its line crosses the wearer's latitude: none near the edge, none on top of another, the nearest first.
  const placed = [];
  for (const m of around(t - DAY / 2, t + DAY / 2).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))){
    const p = proj(lat0, l0 + (m.t - t) / 4); if (!p) continue;
    const far = Math.hypot(p[0] - cx, p[1] - cy); if (far > R * .86 || far < 26 || placed.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 42)) continue;
    placed.push(p); text(c, fmt(m.t), p[0], p[1] + 21, 17, m.t === S.next.t ? P.gold : P.label);
  }
  veil(c, cx, cy - 122, 150, .8, .6, .55, cx - R, cy - R, 2 * R, 2 * R);
  c.restore();
  c.strokeStyle = 'rgba(156,195,240,.55)'; c.lineWidth = 1.2; disc(c, cx, cy, R); c.stroke();
  youAreHere(c, cx, cy);
  rr(c, cx - 132, cy + 88, 264, 34, 17); c.fillStyle = 'rgba(0,0,0,.5)'; c.fill();
}

/* ---------- face C's hands and minute ticks ---------- */
function ticks(c){
  c.setLineDash([]); c.lineCap = 'round';
  for (let i = 0; i < 60; i++){
    const a = i * 6 * RAD, five = i % 5 === 0, r2 = five ? 136 : 142, sx = Math.sin(a), sy = -Math.cos(a);
    c.strokeStyle = five ? P.icon : '#6B7478'; c.lineWidth = five ? 2.5 : 1.5;
    c.beginPath(); c.moveTo(225 + 146 * sx, 225 + 146 * sy); c.lineTo(225 + r2 * sx, 225 + r2 * sy); c.stroke();
  }
  c.lineCap = 'butt';
}
function hands(c, t){
  const tm = ((Math.floor(t) % DAY) + DAY) % DAY, hour = Math.floor(tm / 60) % 12, minute = tm % 60;
  const hand = (deg, x, y, w, h, r) => {
    c.save(); c.translate(225, 225); c.rotate(deg * RAD); c.translate(-225, -225);
    rr(c, x, y, w, h, r); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#000'; c.setLineDash([]); c.stroke(); c.restore();
  };
  hand(hour * 30 + minute * .5, 220, 140, 10, 97, 5);
  hand(minute * 6, 221, 98, 8, 139, 4);
  disc(c, 225, 225, 8); c.fillStyle = P.goldTime; c.fill(); c.lineWidth = 2; c.strokeStyle = '#000'; c.stroke();
  disc(c, 225, 225, 2); c.fillStyle = '#000'; c.fill();
}

/* ---------- the six faces, laid out as in their watchface.xml ---------- */
const FACES = {
  A(c, S){
    dateText(c, S.t, 0, 30, 450, 26, 20);
    clockText(c, S.t, 0, 54, 450, 96, 92);
    c.save(); c.translate(45, 138); sunGraph(c, S); c.restore();
    battery(c, 76, 268, 96, 27); moon(c, 177, 268, 96, S); weather(c, 278, 268, 96, 27, S);
    nextLine(c, S, 75, 368, 300, 30, 18);
  },
  B(c, S){
    dateText(c, S.t, 0, 24, 450, 23, 17);
    battery(c, 101, 48, 76, 21); moon(c, 187, 48, 76, S); weather(c, 273, 48, 76, 21, S);
    clockText(c, S.t, 0, 116, 450, 82, 80);
    c.save(); c.translate(45, 198); centredSky(c, S); c.restore();
    nextLine(c, S, 75, 369, 300, 30, 18);
  },
  C(c, S, style){
    ring(c, S);
    if (style === 'digital'){
      clockText(c, S.t, 0, 90, 450, 58, 58);
      dateText(c, S.t, 177, 215, 96, 22, 16);
    } else {
      if (style === 'ticks') ticks(c);
      clockText(c, S.t, 0, 88, 450, 38, 34);
      dateText(c, S.t, 0, 126, 450, 22, 16);
    }
    battery(c, 99, 189, 78, 22); weather(c, 273, 189, 78, 22, S);
    nextLine(c, S, 88, 150, 274, 30, 17);
    moon(c, 186, 255, 78, S);
    if (style !== 'digital') hands(c, S.t);
  },
  D(c, S){
    dateText(c, S.t, 0, 24, 450, 23, 17);
    battery(c, 101, 48, 76, 21); moon(c, 187, 48, 76, S); weather(c, 273, 48, 76, 21, S);
    clockText(c, S.t, 0, 116, 450, 82, 80);
    c.save(); c.translate(0, 204); bandPicture(c, S); c.restore();
    nextLine(c, S, 75, 372, 300, 30, 18);
  },
  E(c, S){
    ring(c, S);
    c.save(); c.translate(87, 87); polarPicture(c, S); c.restore();
    scaled(c, 114, 273, 76, .842, () => battery(c, 114, 273, 76, 21));
    scaled(c, 260, 273, 76, .842, () => weather(c, 260, 273, 76, 21, S));
    clockText(c, S.t, 0, 185, 450, 66, 64);
    moon(c, 187, 273, 76, S);
    nextLine(c, S, 115, 245, 220, 26, 17);
  },
  F(c, S){
    globePicture(c, S);
    dateText(c, S.t, 0, 14, 450, 23, 17);
    battery(c, 103, 41, 76, 21); moon(c, 187, 41, 76, S); weather(c, 271, 41, 76, 21, S);
    clockText(c, S.t, 0, 119, 450, 78, 76);
    nextLine(c, S, 93, 315, 264, 30, 18);
  },
};

/*
  A round watch, drawn as large as its canvas: a dark bezel round a black face with the face's
  450 units inside it, or with `bare` the face alone, filling the canvas, for store pictures.
*/
function drawWatch(cv, draw, bare){
  const cssW = cv.clientWidth || 300, dpr = Math.min(window.devicePixelRatio || 1, 3), n = Math.round(cssW * dpr);
  if (cv.width !== n){ cv.width = n; cv.height = n; }
  const c = cv.getContext('2d');
  if (bare){
    const s = n / 450;
    c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, 450, 450);
    disc(c, 225, 225, 225); c.fillStyle = '#000'; c.fill();
    c.save(); disc(c, 225, 225, 225); c.clip(); K = s;
  } else {
    const s = n / 470;
    c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, 470, 470);
    disc(c, 235, 235, 232); c.fillStyle = '#000'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#34373e'; c.stroke();
    c.save(); disc(c, 235, 235, 225); c.clip(); c.translate(10, 10); K = s;
  }
  draw(c);
  c.restore();
}

/* ---------- the page ---------- */
const $ = id => document.getElementById(id);
const all = role => document.querySelectorAll('[data-role="' + role + '"]');
const ui = { place: 0, y: 2026, m: 0, d: 1, now: 720, live: true, styleC: 'digital', playing: false, speed: 5 };
/* How long Play takes for a whole day, in seconds, one for each step of the speed slider. */
const SPEEDS = [10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 600];
function speedLabel(s){ const m = Math.floor(s / 60), r = s % 60; return 'A day in ' + (m ? m + ' min' + (r ? ' ' + r + ' s' : '') : r + ' s'); }
/* The large view: one face filling the window, for looking closely and for recording clips. */
const big = { open: false, key: 'C', bezel: true, bg: 'black', panel: true, opener: null };
let queued = false;

/* The date and time now at the chosen place, from this device's clock. */
function nowAtPlace(){
  const ms = Date.now(), place = PLACES[ui.place];
  const today = new Date(ms), off = zoneOffset(place, today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const local = new Date(ms + off * 60000);
  return { y: local.getUTCFullYear(), m: local.getUTCMonth(), d: local.getUTCDate(), t: local.getUTCHours() * 60 + local.getUTCMinutes() };
}
function goLive(){
  const n = nowAtPlace(); ui.y = n.y; ui.m = n.m; ui.d = n.d; ui.now = n.t; ui.live = true; setup(PLACES[ui.place], ui.y, ui.m, ui.d); syncControls(); render();
}
/* Puts every control, on the page and in the large view, in step with the state. */
function syncControls(){
  all('time').forEach(i => { i.value = String(Math.floor(ui.now) % DAY); });
  $('date').value = ui.y + '-' + String(ui.m + 1).padStart(2, '0') + '-' + String(ui.d).padStart(2, '0');
  $('now').setAttribute('aria-pressed', String(ui.live));
  const pressed = (sel, test) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', String(test(b))));
  pressed('[data-place]', b => +b.dataset.place === ui.place);
  pressed('[data-style]', b => b.dataset.style === ui.styleC);
  pressed('[data-face]', b => b.dataset.face === big.key);
  pressed('[data-bg]', b => b.dataset.bg === big.bg);
  $('bezel').setAttribute('aria-pressed', String(big.bezel));
  const s = speedLabel(SPEEDS[ui.speed]);
  all('speed').forEach(i => { i.value = String(ui.speed); i.setAttribute('aria-valuetext', s); });
  all('speed-out').forEach(o => { o.textContent = s; });
  all('play').forEach(b => { b.setAttribute('aria-pressed', String(ui.playing)); b.textContent = ui.playing ? 'Pause' : 'Play'; });
  $('largeStyles').hidden = big.key !== 'C';
  $('large').dataset.bg = big.bg;
}

const NAMES = { A: 'Sun Graph', B: 'Sky and Times', C: 'Sky Ring', D: 'Earth Band', E: 'Polar Earth', F: 'Globe' };
function faceLabel(key, S){
  return 'Face ' + key + ', ' + NAMES[key] + (key === 'C' ? ', ' + { digital: 'digital', analog: 'analog', ticks: 'analog with minute ticks' }[ui.styleC] : '') +
    ', at ' + fmtAP(ui.now) + ' on ' + dateLabel(ui.now) + ' in ' + ENV.place.name + '. Next prayer ' + LABEL[S.nextKey] + ' at ' + fmt(S.next.t) + ', in ' + countdown(S.left) + '.';
}
function setLabel(el, label){ if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label); }
function render(){
  queued = false;
  const S = state(ui.now), h = hijri(ui.now);
  if (big.open){
    // Only the large face is drawn; the others catch up when the large view closes.
    const cv = $('largeFace');
    drawWatch(cv, c => FACES[big.key](c, S, ui.styleC), !big.bezel);
    setLabel(cv, faceLabel(big.key, S));
    for (const key of Object.keys(FACES)) stale.add(key);
  } else {
    for (const key of Object.keys(FACES)){
      const cv = $('face-' + key); if (!cv) continue;
      // A face scrolled out of view waits until it comes back, which keeps playback smooth.
      if (seen && !seen.has(key)){ stale.add(key); continue; }
      stale.delete(key);
      drawWatch(cv, c => FACES[key](c, S, ui.styleC), false);
      setLabel(cv, faceLabel(key, S));
    }
  }
  all('clock-out').forEach(o => { o.textContent = fmtAP(ui.now); });
  $('summary').textContent = ENV.place.name + ' · ' + dateLabel(ui.now) + (h ? ' · ' + h.label : '') + ' · ' +
    KEYS.map(k => LABEL[k] + ' ' + fmt(T[k])).join(', ');
}
function queue(){ if (!queued){ queued = true; requestAnimationFrame(render); } }
/* Which faces are on screen; null where the browser cannot tell, and then every face is drawn. */
let seen = null;
const stale = new Set();
function watchVisibility(){
  if (!('IntersectionObserver' in window)) return;
  seen = new Set(Object.keys(FACES));
  const io = new IntersectionObserver(entries => {
    let back = false;
    for (const e of entries){ const key = e.target.id.slice(5); if (e.isIntersecting){ seen.add(key); if (stale.has(key)) back = true; } else seen.delete(key); }
    if (back && !big.open) queue();
  }, { rootMargin: '120px' });
  for (const key of Object.keys(FACES)){ const cv = $('face-' + key); if (cv) io.observe(cv); }
}

/*
  Play moves the time by the clock, not by the screen's frames, so a day takes the same time on any
  screen and the motion stays even in a screen recording. The speed can change while it plays.
*/
let playRun = 0;
function startPlaying(){
  ui.playing = true; ui.live = false; syncControls();
  const run = ++playRun;   // a Pause and Play within one frame must not leave two loops running
  let last = null;
  const tick = stamp => {
    if (!ui.playing || run !== playRun) return;
    // A long gap (the tab was hidden) moves the time on by no more than half a second's worth.
    const dt = last === null ? 0 : Math.min(stamp - last, 500); last = stamp;
    ui.now = (ui.now + dt * DAY / (SPEEDS[ui.speed] * 1000)) % DAY;
    all('time').forEach(i => { i.value = String(Math.floor(ui.now)); });
    render(); requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function stopPlaying(){ ui.playing = false; syncControls(); }
function togglePlaying(){ if (ui.playing) stopPlaying(); else startPlaying(); }

/* ---------- the large view ---------- */
/*
  The controls sit beside the watch, or under it on a tall screen, so they never cover it. Hiding
  them (the button, a click on the watch, or H) leaves the watch alone with a small "Show controls"
  button, which fades away with the pointer after a moment, so a recording shows only the watch.
*/
let idleTimer = 0;
function wake(){
  const L = $('large'); L.classList.remove('idle'); clearTimeout(idleTimer);
  if (big.open && !big.panel) idleTimer = setTimeout(() => L.classList.add('idle'), 2500);
}
function setPanel(shown){
  big.panel = shown;
  $('large').classList.toggle('no-panel', !shown);
  $('showPanel').hidden = shown;
  wake(); queue();   // the watch has a different amount of room now
  const next = shown ? $('hidePanel') : $('showPanel');
  if (document.activeElement && $('large').contains(document.activeElement)) next.focus({ preventScroll: true });
}
const pageParts = () => document.querySelectorAll('body > a.skip, body > header, body > main, body > footer');
function openLarge(key, opener){
  big.open = true; big.key = key; big.opener = opener || null;
  $('large').hidden = false; document.body.classList.add('large-open');
  pageParts().forEach(el => { el.inert = true; });
  try { history.replaceState(null, '', '#large-' + key); } catch (e) { /* not allowed here */ }
  $('large').classList.toggle('no-panel', !big.panel); $('showPanel').hidden = big.panel;
  syncControls(); wake(); render();
  (big.panel ? $('playL') : $('showPanel')).focus({ preventScroll: true });
}
function closeLarge(){
  if (!big.open) return;
  big.open = false; clearTimeout(idleTimer);
  $('large').hidden = true; $('large').classList.remove('idle'); document.body.classList.remove('large-open');
  pageParts().forEach(el => { el.inert = false; });
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* not allowed here */ }
  render();
  if (big.opener) big.opener.focus();
}
function showFace(key){ big.key = key; syncControls(); try { history.replaceState(null, '', '#large-' + key); } catch (e) { /* not allowed here */ } render(); }
function fromHash(){
  const m = /^#large-([A-F])$/.exec(location.hash);
  if (m && !big.open) openLarge(m[1]); else if (m) showFace(m[1]); else closeLarge();
}

function start(){
  // The places, the date, the time and face C's style.
  document.querySelectorAll('[data-place]').forEach(b => b.addEventListener('click', () => {
    ui.place = +b.dataset.place;
    if (ui.live) goLive(); else { setup(PLACES[ui.place], ui.y, ui.m, ui.d); syncControls(); render(); }
  }));
  $('date').addEventListener('change', e => {
    const v = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.target.value); if (!v) return;
    ui.y = +v[1]; ui.m = +v[2] - 1; ui.d = +v[3]; ui.live = false; setup(PLACES[ui.place], ui.y, ui.m, ui.d); syncControls(); render();
  });
  all('time').forEach(i => i.addEventListener('input', e => {
    ui.now = +e.target.value; ui.live = false;
    all('time').forEach(o => { if (o !== e.target) o.value = e.target.value; });
    $('now').setAttribute('aria-pressed', 'false'); queue();
  }));
  $('now').addEventListener('click', () => { if (ui.playing) stopPlaying(); goLive(); });
  document.querySelectorAll('[data-before]').forEach(b => b.addEventListener('click', () => {
    if (ui.playing) stopPlaying();
    ui.live = false; ui.now = ((T[b.dataset.before] - 10) % DAY + DAY) % DAY; syncControls(); render();
  }));
  document.querySelectorAll('[data-style]').forEach(b => b.addEventListener('click', () => { ui.styleC = b.dataset.style; syncControls(); render(); }));
  all('play').forEach(b => b.addEventListener('click', togglePlaying));
  all('speed').forEach(i => i.addEventListener('input', e => { ui.speed = +e.target.value; syncControls(); }));

  // The large view.
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openLarge(b.dataset.open, b)));
  document.querySelectorAll('[data-face]').forEach(b => b.addEventListener('click', () => showFace(b.dataset.face)));
  document.querySelectorAll('[data-bg]').forEach(b => b.addEventListener('click', () => { big.bg = b.dataset.bg; syncControls(); }));
  $('bezel').addEventListener('click', () => { big.bezel = !big.bezel; syncControls(); render(); });
  $('largeClose').addEventListener('click', closeLarge);
  $('hidePanel').addEventListener('click', () => setPanel(false));
  $('showPanel').addEventListener('click', () => setPanel(true));
  $('large').addEventListener('pointermove', wake);
  // A click on the watch, or round it, hides or shows the controls.
  $('largeStage').addEventListener('click', () => setPanel(!big.panel));
  document.addEventListener('keydown', e => {
    if (!big.open) return;
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'BUTTON' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if (e.key === 'Escape'){ closeLarge(); return; }
    wake();
    if ((e.key === ' ' || e.key === 'k') && !typing){ e.preventDefault(); togglePlaying(); }
    else if (e.key === 'h' && !(t && t.tagName === 'INPUT')){ setPanel(!big.panel); }
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(t && t.tagName === 'INPUT')){
      const keys = Object.keys(FACES), i = keys.indexOf(big.key);
      showFace(keys[(i + (e.key === 'ArrowRight' ? 1 : keys.length - 1)) % keys.length]);
    }
  });
  window.addEventListener('hashchange', fromHash);

  // Keep the faces on the current minute while they show now.
  setInterval(() => { if (ui.live && !ui.playing){ const n = nowAtPlace(); if (n.t !== ui.now || n.d !== ui.d){ goLive(); } } }, 15000);
  window.addEventListener('resize', queue);
  watchVisibility();
  goLive();
  if (/^#large-[A-F]$/.test(location.hash)) fromHash();
  if (document.fonts && document.fonts.load) document.fonts.load('300 40px Saira').then(queue, () => {});
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
