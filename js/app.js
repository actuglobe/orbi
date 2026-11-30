/* =========================================================
   Orbi – le monde, pays par pays (v2 : personnalisation, thèmes, sources fiables)
   Globe : globe.gl (three.js) · Données : /data/*.json
   ========================================================= */
(() => {
'use strict';

// ---------- Thèmes et sports ----------
const THEMES = {
  good:          { label: 'Good news',       icon: '🌈', color: '#58cc02' },
  geo:           { label: 'Géopolitique',    icon: '⚔️', color: '#ff4b4b' },
  politique:     { label: 'Politique',       icon: '🗳️', color: '#3b82f6' },
  eco:           { label: 'Économie',        icon: '💼', color: '#8e7dff' },
  droit:         { label: 'Droit & justice', icon: '⚖️', color: '#64748b' },
  sante:         { label: 'Santé',           icon: '🩺', color: '#ff5d8f' },
  sciences:      { label: 'Sciences & tech', icon: '🔬', color: '#06b6d4' },
  environnement: { label: 'Environnement',   icon: '🌱', color: '#22a55a' },
  culture:       { label: 'Culture',         icon: '🎭', color: '#d946ef' },
  sport:         { label: 'Sport',           icon: '🏅', color: '#2bb673' },
  animaux:       { label: 'Animaux',         icon: '🐾', color: '#c2771d' },
};
const SPORTS = { foot: '⚽ Foot', rugby: '🏉 Rugby', tennis: '🎾 Tennis', f1: '🏎️ F1 & moteurs', basket: '🏀 Basket', cyclisme: '🚴 Cyclisme', equitation: '🐎 Équitation', events: '🏆 Grands événements' };
const DEFAULT_PREFS = { themes: ['good', 'geo', 'eco', 'sante', 'sciences', 'culture', 'sport', 'animaux'], sports: Object.keys(SPORTS), zen: false, blocked: [], favs: [], done: false };

// ---------- Réglages visuels ----------
const OCEAN = '#4cc3f1';
const CONTINENT_COLORS = { 'Europe': '#5fd39a', 'Asia': '#ff9b54', 'Africa': '#ffc93c', 'North America': '#9d8cff', 'South America': '#2ec4b6', 'Oceania': '#ff7eb6', 'Antarctica': '#f4f8fc', 'Seven seas (open ocean)': '#9d8cff' };
const CONTINENT_FR = { 'Europe': 'Europe', 'Asia': 'Asie', 'Africa': 'Afrique', 'North America': 'Amérique du Nord', 'South America': 'Amérique du Sud', 'Oceania': 'Océanie', 'Antarctica': 'Antarctique', 'Seven seas (open ocean)': 'Océans' };
const NEUTRAL = '#e9eef5';
const SEV_COLORS = { 3: '#ff5a5a', 2: '#ffa53d', 1: '#ffd84d' };
const RELATED = '#f6d3d3';

// ---------- État ----------
const S = {
  mode: 'all', sub: 'all', features: [], byIso: {}, daily: null, geo: null, deals: null, transfers: null, sources: null,
  hover: null, selected: null, newsCache: {}, panel: null, focusArc: null, marker: null, prefs: loadPrefs(),
};
const $ = (s) => document.querySelector(s);
const isMobile = () => window.matchMedia('(max-width: 760px)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const cut = (s, n = 170) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s);

function loadPrefs() {
  let p;
  try { p = { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem('orbi.prefs.v2') || '{}') }; } catch { p = { ...DEFAULT_PREFS }; }
  // ancienne version : Musique et Cinéma sont devenus « Culture »
  if (p.themes.some(t => t === 'musique' || t === 'cinema')) p.themes = [...new Set(p.themes.map(t => (t === 'musique' || t === 'cinema') ? 'culture' : t))];
  p.themes = p.themes.filter(t => THEMES[t]);
  return p;
}
function savePrefs() { localStorage.setItem('orbi.prefs.v2', JSON.stringify(S.prefs)); }

// ---------- Filtre personnel (mots bloqués, mode zen, centres d'intérêt) ----------
// bloquer « rugby » cache aussi les articles de rugby qui ne contiennent pas le mot (« XV de France », « les Bleus »…)
const SPORT_BLOCK = { rugby: 'rugby', foot: 'foot', football: 'foot', soccer: 'foot', tennis: 'tennis', f1: 'f1', 'formule 1': 'f1', basket: 'basket', nba: 'basket', cyclisme: 'cyclisme', velo: 'cyclisme', equitation: 'equitation', cheval: 'equitation', 'jeux olympiques': 'events', jo: 'events' };
function visible(it) {
  const txt = norm(it.t + ' ' + (it.o || ''));
  const blocked = S.prefs.blocked.map(norm).filter(Boolean);
  if (blocked.some(w => txt.includes(w))) return false;
  if (blocked.includes('sport') && (it.g || []).includes('sport')) return false;
  if (it.sp && blocked.some(w => SPORT_BLOCK[w] && it.sp.includes(SPORT_BLOCK[w]))) return false;
  const g = it.g || [];
  if (S.prefs.zen && (it.b || g.includes('geo'))) return false;
  if (g.includes('sport') && it.sp && !it.sp.some(s => S.prefs.sports.includes(s)) && g.length === 1) return false;
  // un article dont tous les thèmes ont été décochés n'apparaît pas
  if (g.length && !g.some(t => S.prefs.themes.includes(t))) return false;
  return true;
}
const activeThemes = () => Object.keys(THEMES).filter(t => S.prefs.themes.includes(t) && !(S.prefs.zen && t === 'geo'));

// ---------- Utilitaires couleur / format ----------
function shade(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = pct < 0 ? 0 : 255, p = Math.abs(pct);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return '#' + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1);
}
const rtf = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
function ago(d) {
  const diff = (new Date(d) - Date.now()) / 1000, a = Math.abs(diff);
  if (a < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  return rtf.format(Math.round(diff / 86400), 'day');
}
const popFmt = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });
const flagUrl = (iso) => /^[A-Z]{2}$/.test(iso) ? `https://flagcdn.com/w160/${iso.toLowerCase()}.png` : null;
const moodColor = (m) => mix('#e3e8ee', '#2fb344', Math.max(0, Math.min(1, (m + 0.6) / 1)));
const moodLabel = (m) => m >= 0.15 ? 'Plutôt de bonnes nouvelles 😊' : m >= -0.15 ? 'Actu mitigée 😐' : m >= -0.45 ? 'Actu plutôt sombre 😟' : 'Actu très sombre 😢';

// ---------- Index des données curées ----------
function zonesOf(iso) { return (S.geo?.zones || []).filter(z => z.countries.includes(iso) || (z.related || []).includes(iso)); }
function maxSev(iso) { return (S.geo?.zones || []).filter(z => z.countries.includes(iso)).reduce((m, z) => Math.max(m, z.severity), 0); }
const isRelatedOnly = (iso) => !maxSev(iso) && zonesOf(iso).length > 0;
function dealsOf(iso) { return (S.deals?.deals || []).filter(d => d.buyer.iso === iso || d.target.iso === iso); }
function transfersOf(iso) { return (S.transfers?.transfers || []).filter(t => t.from.iso === iso || t.to.iso === iso); }
const counts = (iso) => S.daily?.counts?.[iso] || { n: 0, th: {} };
const footOn = () => S.prefs.sports.includes('foot');

// ---------- Couleur des pays selon le filtre ----------
function baseColor(f) {
  const p = f.properties, iso = p.iso, m = S.mode, c = counts(iso);
  if (m === 'all') return shade(CONTINENT_COLORS[p.continent] || '#ccc', ((p.color || 4) - 4) * 0.035);
  if (m === 'good') return c.n ? moodColor(c.mood ?? 0) : NEUTRAL;
  if (m === 'geo') { const s = maxSev(iso); return s ? SEV_COLORS[s] : (isRelatedOnly(iso) ? RELATED : NEUTRAL); }
  if (m === 'eco' && dealsOf(iso).length) return '#a99bff';
  if (m === 'sport' && footOn() && S.daily?.football?.[iso] && (S.sub === 'all' || S.sub === 'foot')) return '#6fd66f';
  const n = c.th?.[m] || 0;
  return n ? mix('#eef2f7', THEMES[m].color, Math.min(1, 0.5 + n / 8)) : NEUTRAL;
}
function capColor(f) {
  const c = baseColor(f);
  if (S.selected === f.properties.iso) return shade(c, -0.12);
  if (S.hover === f) return shade(c, 0.22);
  return c;
}
const sideColor = (f) => shade(baseColor(f), -0.25);
const altitude = (f) => S.selected === f.properties.iso ? 0.045 : S.hover === f ? 0.025 : 0.008;

// ---------- Globe ----------
const el = $('#globe');
let world;
try { world = new Globe(el, { animateIn: true }); } catch { world = Globe()(el); }
world
  .backgroundColor('rgba(0,0,0,0)')
  .showAtmosphere(true).atmosphereColor('#a6e3ff').atmosphereAltitude(0.18)
  .showGraticules(false)
  .polygonCapColor(capColor).polygonSideColor(sideColor)
  .polygonStrokeColor(() => '#ffffff').polygonAltitude(altitude)
  .polygonsTransitionDuration(250)
  .polygonLabel(tooltip)
  .onPolygonHover((f) => { S.hover = f; el.style.cursor = f ? 'pointer' : 'grab'; refreshPolygons(); })
  .onPolygonClick((f) => openCountry(f.properties.iso))
  .arcStartLat((a) => a.from[0]).arcStartLng((a) => a.from[1]).arcEndLat((a) => a.to[0]).arcEndLng((a) => a.to[1])
  // flèches : petits tirets qui avancent sur toute la longueur (on voit le sens partout), lentement
  .arcDashLength(0.06).arcDashGap(0.035).arcDashInitialGap(() => Math.random()).arcDashAnimateTime((a) => a.slow ? 9000 : 6000)
  // départ (petit point) et arrivée (gros point) des flèches
  .pointLat('lat').pointLng('lng').pointColor('color').pointRadius('r').pointAltitude('alt').pointsMerge(false).pointsTransitionDuration(0)
  .pointLabel((p) => p.label ? `<div class="tip"><b>${esc(p.label)}</b></div>` : '')
  .arcStroke((a) => (S.focusArc && S.focusArc === a.ref ? 2 : a.stroke || 0.7))
  .arcColor((a) => (S.focusArc && S.focusArc !== a.ref) ? ['rgba(31,42,68,0.08)', 'rgba(31,42,68,0.12)'] : a.colors)
  .arcAltitudeAutoScale(0.55)
  .arcLabel((a) => `<div class="tip"><b>${esc(a.label)}</b>${a.sub ? `<div>${esc(a.sub)}</div>` : ''}</div>`)
  .onArcClick((a) => a.onClick && a.onClick())
  .pathPoints('points').pathPointLat((p) => p[0]).pathPointLng((p) => p[1]).pathPointAlt(0.014)
  .pathColor((p) => p.color).pathStroke((p) => p.stroke)
  .pathDashLength((p) => p.dash ? 0.06 : 1).pathDashGap((p) => p.dash ? 0.04 : 0).pathDashAnimateTime(() => 0)
  .pathLabel((p) => `<div class="tip"><b>${esc(p.label)}</b></div>`)
  .pathTransitionDuration(0)
  .ringColor((r) => (t) => `rgba(${r.color || '255,70,70'},${1 - t})`).ringMaxRadius(4.5).ringPropagationSpeed(2.2).ringRepeatPeriod(1300)
  .ringAltitude(0.01)
  .htmlAltitude(0.02)
  .htmlElement((d) => d.el)
  .onGlobeClick(() => { if (isMobile()) closePanel(); });
if (world.htmlElementVisibilityModifier) world.htmlElementVisibilityModifier((elm, v) => { elm.style.opacity = v ? 1 : 0; elm.style.pointerEvents = v ? 'auto' : 'none'; });
if (world.onZoom) world.onZoom((pov) => document.body.classList.toggle('zoomed', pov.altitude < 1.45));
window.__orbi = { world, S };

const mat = world.globeMaterial();
mat.color.set(OCEAN);
if (mat.emissive) { mat.emissive.set('#2aa8e0'); mat.emissiveIntensity = 0.35; }
if ('shininess' in mat) mat.shininess = 6;

const controls = world.controls();
controls.autoRotate = true; controls.autoRotateSpeed = 0.45;
controls.enableDamping = true; controls.dampingFactor = 0.1;
controls.minDistance = 130; controls.maxDistance = 600;
let idleTimer;
controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(idleTimer); });
controls.addEventListener('end', () => scheduleRotate());
function scheduleRotate() { clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (!S.panel) controls.autoRotate = true; }, 20000); }
function resize() { world.width(window.innerWidth).height(window.innerHeight); }
window.addEventListener('resize', resize);
resize();
world.pointOfView({ lat: 30, lng: 15, altitude: isMobile() ? 2.9 : 2.2 });
function refreshPolygons() { world.polygonCapColor(capColor).polygonAltitude(altitude).polygonSideColor(sideColor); }

// ---------- Info-bulle ----------
function tooltip(f) {
  const p = f.properties, iso = p.iso, c = counts(iso), m = S.mode;
  let sub = '';
  if (m === 'all') sub = c.top ? '📰 ' + c.top : '';
  else if (m === 'good') sub = c.n ? moodLabel(c.mood ?? 0) + (c.topGood ? ' · 🌈 ' + c.topGood : '') : '';
  else if (m === 'geo') { const z = zonesOf(iso); sub = z.length ? z.map(z => `${S.geo.types[z.type].icon} ${z.name}`).join(' · ') : 'Pas de zone de tension suivie'; }
  else if (m === 'eco' && dealsOf(iso).length) sub = dealsOf(iso).map(d => `${d.buyer.name} → ${d.target.name}`).join(' · ');
  else if (m === 'sport' && S.daily?.football?.[iso] && footOn()) sub = `🏆 ${S.daily.football[iso].league} · 1er : ${S.daily.football[iso].rows[0]?.team}`;
  else if (THEMES[m]) sub = `${THEMES[m].icon} ${c.th?.[m] || 0} actu${(c.th?.[m] || 0) > 1 ? 's' : ''} ${THEMES[m].label.toLowerCase()}`;
  return `<div class="tip"><b>${esc(p.name)}</b>${sub ? `<div>${esc(cut(sub, 140))}</div>` : ''}</div>`;
}

// ---------- Badges HTML sur le globe ----------
function badge({ emoji, img, label, cls = '', title, onClick, rank }) {
  const b = document.createElement('div');
  b.className = 'gbadge ' + cls + (img ? ' logo' : '');
  b.innerHTML = (img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="e">${emoji}</span>`) + (label ? `<span class="lbl">${esc(label)}</span>` : '') + (rank ? `<span class="rank">${rank}</span>` : '');
  if (title) b.title = title;
  b.addEventListener('click', (e) => { e.stopPropagation(); onClick && onClick(); });
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  return b;
}

// ---------- Couches selon le filtre ----------
function applyLayers() {
  const m = S.mode;
  const arcs = [], paths = [], rings = [], html = [];
  if (m === 'geo' && S.geo) {
    for (const z of S.geo.zones) {
      html.push({ lat: z.lat, lng: z.lng, el: badge({ emoji: S.geo.types[z.type].icon, label: z.name, cls: 's' + z.severity, title: z.name, onClick: () => openZone(z.id) }) });
      if (z.severity === 3) rings.push({ lat: z.ring ? z.ring[0] : z.lat, lng: z.ring ? z.ring[1] : z.lng });
      for (const a of z.arrows || []) arcs.push({ from: a.from, to: a.to, label: a.label, sub: z.name, colors: ['rgba(255,90,90,0.25)', '#e11d48'], stroke: 0.9, ref: z.id, onClick: () => openZone(z.id) });
      if (z.line) paths.push({ points: z.line.points, label: z.line.label, color: z.line.blocked ? '#e11d48' : (z.type === 'tension' ? '#f59e0b' : '#b91c1c'), stroke: z.line.blocked ? 3.2 : 2, dash: !!z.line.blocked });
    }
  }
  if (m === 'sport' && footOn() && (S.sub === 'all' || S.sub === 'foot')) {
    // top 3 de chaque championnat, posé sur la ville du club (le 1er toujours visible, 2e et 3e quand on zoome)
    for (const [iso, fb] of Object.entries(S.daily?.football || {})) {
      const f = S.byIso[iso]; if (!f) continue;
      fb.rows.slice(0, 3).forEach((r, k) => {
        const hasPos = r.lat != null;
        if (!hasPos && k > 0) return; // sans position connue, seul le leader est affiché (au centre du pays)
        html.push({ lat: hasPos ? r.lat : f.properties.lat, lng: hasPos ? r.lng : f.properties.lng,
          el: badge({ img: r.logo, emoji: '⚽', cls: `club rk${k + 1}`, rank: k + 1, title: `${k + 1}${k ? 'e' : 'er'} de ${fb.league} : ${r.team} (${r.pts} pts)`, onClick: () => openCountry(iso) }) });
      });
    }
    (S.transfers?.transfers || []).forEach((t, i) => arcs.push({
      from: [t.from.lat, t.from.lng], to: [t.to.lat, t.to.lng], label: `${t.player} · ${t.fee}`, sub: `${t.from.club} → ${t.to.club}`,
      colors: ['#9be36b', '#1c8cf6'], stroke: 1, ref: 't' + i, onClick: () => openTransfer(i),
      startColor: '#7ad14a', endColor: '#1c6ff6', fromLabel: `Départ : ${t.from.club}`, toLabel: `Arrivée : ${t.to.club}`,
    }));
  }
  if (m === 'eco') {
    const seen = new Set();
    for (const d of S.deals?.deals || []) {
      arcs.push({ from: [d.buyer.lat, d.buyer.lng], to: [d.target.lat, d.target.lng], label: `${d.buyer.name} → ${d.target.name}`, sub: `${d.amount} · ${d.sector}`, colors: ['#c9bfff', '#6c3cf0'], stroke: 1, ref: d.id, onClick: () => openDeal(d.id), slow: true,
        startColor: '#a99bff', endColor: '#4c1fd6', fromLabel: `Acheteur : ${d.buyer.name}`, toLabel: `Cible : ${d.target.name}` });
      for (const [co, ico] of [[d.buyer, '💼'], [d.target, '🎯']]) {
        if (seen.has(co.name)) continue; seen.add(co.name);
        html.push({ lat: co.lat, lng: co.lng, el: badge({ emoji: ico, label: co.name, cls: 'co', title: co.name, onClick: () => openDeal(d.id) }) });
      }
    }
  }
  // thèmes « mondiaux » (animaux, musique…) : un badge là où l'histoire se passe
  if (THEMES[m] && !['geo', 'eco', 'good', 'sport'].includes(m)) {
    const per = {};
    for (const it of (S.daily?.themes?.[m] || []).filter(visible).filter(subOk)) for (const iso of it.iso || []) (per[iso] ||= []).push(it);
    for (const [iso, its] of Object.entries(per)) {
      const f = S.byIso[iso]; if (!f) continue;
      html.push({ lat: f.properties.lat, lng: f.properties.lng, el: badge({ emoji: THEMES[m].icon, label: `${its.length} · ${cut(its[0].t, 40)}`, cls: 'theme', title: its[0].t, onClick: () => openCountry(iso) }) });
    }
  }
  if (S.marker) {
    html.push({ lat: S.marker.lat, lng: S.marker.lng, el: badge({ emoji: S.marker.emoji, label: S.marker.label, cls: 'focus' }) });
    rings.push({ lat: S.marker.lat, lng: S.marker.lng, color: S.marker.color });
  }
  // pointe de flèche « > » à l'arrivée de chaque flèche (transferts, rachats, offensives)
  for (const a of arcs) {
    const dim = S.focusArc && S.focusArc !== a.ref;
    const color = dim ? 'rgba(31,42,68,0.15)' : (a.endColor || a.colors[1]);
    paths.push({ points: arrowHead(a.from, a.to), color, stroke: S.focusArc === a.ref ? 3 : 2.2, dash: false, label: a.label, head: true });
  }
  world.arcsData(arcs).pathsData(paths).ringsData(rings).htmlElementsData(html).pointsData([]);
}
function setMarker(m) { S.marker = m; applyLayers(); }

// Pointe de flèche : deux petits traits qui partent de l'arrivée, orientés dans le sens du trajet
const RAD = Math.PI / 180;
function arrowHead(from, to) {
  const [la1, lo1, la2, lo2] = [to[0] * RAD, to[1] * RAD, from[0] * RAD, from[1] * RAD];
  // distance du trajet (pour adapter la taille de la pointe) et cap de l'arrivée vers le départ
  const dist = Math.acos(Math.min(1, Math.sin(la1) * Math.sin(la2) + Math.cos(la1) * Math.cos(la2) * Math.cos(lo2 - lo1)));
  const back = Math.atan2(Math.sin(lo2 - lo1) * Math.cos(la2), Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(lo2 - lo1));
  const d = Math.min(3, Math.max(0.7, dist / RAD * 0.14)) * RAD;
  const pt = (brg) => {
    const la = Math.asin(Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(brg));
    const lo = lo1 + Math.atan2(Math.sin(brg) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la));
    return [la / RAD, lo / RAD];
  };
  return [pt(back - 28 * RAD), to, pt(back + 28 * RAD)];
}
const subOk = (it) => S.mode !== 'sport' || S.sub === 'all' || (it.sp || []).includes(S.sub);

// ---------- Défilement horizontal à la souris (molette + glisser) ----------
function hScroll(el) {
  if (!el || el._hs) return; el._hs = true;
  el.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { el.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  let down = false, x0 = 0, s0 = 0, moved = false;
  el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; x0 = e.clientX; s0 = el.scrollLeft; });
  window.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - x0; if (Math.abs(dx) > 5) moved = true; el.scrollLeft = s0 - dx; });
  window.addEventListener('pointerup', () => { down = false; });
  el.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}

// ---------- Barre de filtres ----------
function renderFilters() {
  const modes = ['all', ...activeThemes()];
  if (!modes.includes(S.mode)) S.mode = 'all';
  $('#filters').innerHTML = modes.map(m => {
    const t = m === 'all' ? { label: 'Tout', icon: '🌍', color: '#1cb0f6' } : THEMES[m];
    return `<button data-mode="${m}" class="chip ${m === S.mode ? 'active' : ''}" style="--c:${t.color}"><span>${t.icon}</span>${t.label}</button>`;
  }).join('') + `<button class="chip edit" data-edit="1"><span>＋</span>Mes thèmes</button>`;
  hScroll($('#filters'));
}
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.edit) return openPrefs();
  setMode(b.dataset.mode);
});
function setMode(mode, { keepPanel = true } = {}) {
  S.mode = mode; S.focusArc = null; S.marker = null; if (mode !== 'sport') S.sub = 'all';
  document.body.dataset.mode = mode;
  renderFilters(); refreshPolygons(); applyLayers(); renderHighlights(); renderLegend();
  if (keepPanel && S.panel?.kind === 'country') renderCountry(S.panel.iso);
  else if (S.panel && S.panel.kind !== 'country') closePanel();
}

// ---------- Caméra ----------
function flyTo(lat, lng, alt = 1.7) {
  controls.autoRotate = false;
  const mob = isMobile(), a = mob ? Math.max(alt, 1.9) : alt;
  world.pointOfView({ lat: mob ? lat - 9 * a : lat, lng: (!mob && S.panel) ? lng + 9 * a : lng, altitude: a }, 1100);
}

// ---------- Panneau ----------
const panel = $('#panel'), pc = $('#panelContent');
function openPanel() { panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); }
function closePanel() {
  S.panel = null; S.selected = null; S.focusArc = null;
  panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true');
  refreshPolygons(); setMarker(null); scheduleRotate();
}
$('#panelClose').addEventListener('click', closePanel);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#modalBg').hidden) closeModal(); else closePanel(); } });

async function loadNews(iso) {
  if (S.newsCache[iso]) return S.newsCache[iso];
  try {
    const r = await fetch(`data/news/${iso}.json`, { cache: 'no-cache' });
    if (!r.ok) throw 0;
    const j = await r.json();
    return (S.newsCache[iso] = { fr: j.fr || j.all || [], loc: j.loc || [], ed: j.ed || null });
  } catch { return (S.newsCache[iso] = { fr: [], loc: [], ed: null }); }
}

function newsList(items, { tags = true, max = 30, explain = true } = {}) {
  if (!items?.length) return '';
  return `<ul class="news">${items.slice(0, max).map(i => {
    const isLoc = i.k === 'loc';
    const src = isLoc ? `<span class="src-loc" title="Média local, titre traduit automatiquement">📍 ${esc(i.s)}${i.o ? ' · traduit' : ''}</span>` : `<span class="src-ok" title="Média reconnu">✔ ${esc(i.s)}</span>`;
    const tg = tags ? (i.g || []).filter(g => THEMES[g] && g !== S.mode).slice(0, 3).map(g => `<span class="tag" style="background:${THEMES[g].color}22;color:${shade(THEMES[g].color, -0.35)}">${THEMES[g].icon} ${THEMES[g].label}</span>`).join('') : '';
    const alt = i.n > 1 ? `<details class="alt"><summary>✔ Confirmé par ${i.n} médias</summary>${(i.x || []).map(x => `<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.s)} ↗</a>`).join('')}</details>` : '';
    return `<li><a href="${esc(i.u)}" target="_blank" rel="noopener">
      <div class="t">${esc(cut(i.t))}</div>${i.o ? `<div class="orig">${esc(cut(i.o, 120))}</div>` : ''}
      <div class="m">${src}<span>·</span><span>${ago(i.d)}</span>${tg}</div></a>
      ${explain ? `<button class="explain" data-premium="explain" title="Comprendre ce sujet (Premium)">💡</button>` : ''}${alt}</li>`;
  }).join('')}</ul>`;
}
const upToDate = () => `<div class="uptodate"><b>✅</b>Tu es à jour !<br><span style="font-weight:700;color:var(--ink-3);font-size:12.5px">Pas de fil infini ici : reviens demain pour la suite.</span></div>`;

function headCountry(f) {
  const p = f.properties, fu = flagUrl(p.iso), fav = S.prefs.favs.includes(p.iso);
  return `<div class="p-head">
    ${fu ? `<img class="p-flag" src="${fu}" alt="">` : '<div class="p-flag">🌐</div>'}
    <div><div class="p-name">${esc(p.name)}</div>
    <div class="p-meta">${CONTINENT_FR[p.continent] || ''}${p.pop ? ' · ' + popFmt.format(p.pop) + ' hab.' : ''}</div></div>
  </div>
  <div class="p-actions">
    <button class="fav ${fav ? 'on' : ''}" data-fav="${p.iso}">${fav ? '⭐ Dans mes pays' : '☆ Ajouter à mes pays'}</button>
    <button class="fav" data-premium="alerts" title="Alertes (Premium)">🔔 M'alerter 🔒</button>
  </div>`;
}

async function openCountry(iso) {
  const f = S.byIso[iso]; if (!f) return;
  S.panel = { kind: 'country', iso }; S.selected = iso; S.focusArc = null;
  refreshPolygons(); if (S.marker) setMarker(null); else world.arcColor(world.arcColor());
  openPanel(); flyTo(f.properties.lat, f.properties.lng);
  pc.innerHTML = headCountry(f) + '<div class="empty" style="margin-top:20px">Chargement des actus…</div>';
  bindCards();
  await loadNews(iso);
  if (S.panel?.iso === iso) renderCountry(iso);
}

function renderCountry(iso) {
  const f = S.byIso[iso], n = S.newsCache[iso] || { fr: [], loc: [] };
  const fr = n.fr.filter(visible), loc = n.loc.filter(visible);
  const all = [...fr, ...loc];
  const has = (t) => (i) => (i.g || []).includes(t);
  const zones = S.prefs.zen ? [] : zonesOf(iso), fb = S.daily?.football?.[iso], trs = transfersOf(iso), dls = dealsOf(iso);
  const cnt = (m) => m === 'all' ? all.length : all.filter(has(m)).length + (m === 'geo' ? zones.length : 0) + (m === 'eco' ? dls.length : 0) + (m === 'sport' && footOn() ? (fb ? 1 : 0) + trs.length : 0);
  const modes = ['all', ...activeThemes()];
  const m = S.mode;
  let body = '';
  const sectionLists = (filt, emptyMsg) => {
    const a = fr.filter(filt), b = loc.filter(filt);
    let h = '';
    if (a.length) h += `<div class="sec-title">📰 Presse francophone · médias reconnus</div>` + newsList(a);
    const ed = (n.ed || '').replace(/^presse /, 'édition ');
    if (b.length) h += `<div class="sec-title">📍 Vu par les médias du pays</div><div class="sec-note">Articles de l’${esc(ed || 'édition locale')} de Google Actualités qui parlent de ce pays · traduits automatiquement, titre original en italique</div>` + newsList(b);
    return h ? h + upToDate() : `<div class="empty">${emptyMsg}</div>`;
  };
  if (m === 'all') body = sectionLists(() => true, 'Aucune actu de médias reconnus sur ce pays ces derniers jours.');
  else if (m === 'good') body = sectionLists(has('good'), 'Pas de bonne nouvelle repérée cette semaine 🤷<br><small>Le tri est automatique (voir « Nos sources »).</small>');
  else if (m === 'geo') body = (zones.length ? `<div class="sec-title">Zones de tension suivies</div>` + zones.map(z => zoneCard(z, { compact: true })).join('') : '') + sectionLists(has('geo'), `Rien de notable repéré ces derniers jours ${zones.length ? '' : '✅'}`);
  else if (m === 'eco') body = (dls.length ? `<div class="sec-title">Grands rachats</div>` + dls.map(d => dealCard(d)).join('') : '') + sectionLists(has('eco'), 'Pas d’actu économique récente.');
  else if (m === 'sport') {
    const subs = ['all', ...S.prefs.sports];
    body = `<div class="subchips">${subs.map(s => `<button data-sub="${s}" class="${S.sub === s ? 'on' : ''}">${s === 'all' ? 'Tous mes sports' : SPORTS[s]}</button>`).join('')}</div>`;
    if (footOn() && (S.sub === 'all' || S.sub === 'foot')) {
      body += (fb ? standings(fb) : '') + (trs.length ? `<div class="sec-title">Mercato d'été 2026</div>` + trs.map(t => transferCard(S.transfers.transfers.indexOf(t))).join('') : '');
    }
    body += sectionLists((i) => has('sport')(i) && subOk(i), 'Pas d’actu sport récente pour ce pays.');
  } else body = sectionLists(has(m), `Pas d’actu « ${THEMES[m].label.toLowerCase()} » dans les médias reconnus pour ce pays ces derniers jours.<br><small>👉 Les actus ${THEMES[m].label.toLowerCase()} du monde entier sont dans la liste à gauche, et les pays colorés sur le globe en ont.</small>`);

  pc.innerHTML = headCountry(f)
    + `<div class="tabs-wrap"><button class="tabs-arrow" data-dir="-1" aria-label="Thèmes précédents">‹</button><div class="tabs">${modes.map(k => { const t = k === 'all' ? { icon: '🌍', label: 'Tout' } : THEMES[k]; return `<button class="tab ${k === m ? 'active' : ''}" data-tab="${k}">${t.icon} ${t.label}<span class="n">${cnt(k)}</span></button>`; }).join('')}</div><button class="tabs-arrow" data-dir="1" aria-label="Thèmes suivants">›</button></div>`
    + body;
  pc.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setMode(b.dataset.tab)));
  const tabsEl = pc.querySelector('.tabs');
  hScroll(tabsEl);
  pc.querySelectorAll('.tabs-arrow').forEach(b => b.addEventListener('click', () => tabsEl.scrollBy({ left: +b.dataset.dir * 220, behavior: 'smooth' })));
  pc.querySelectorAll('[data-sub]').forEach(b => b.addEventListener('click', () => { S.sub = b.dataset.sub; applyLayers(); refreshPolygons(); renderCountry(iso); renderHighlights(); }));
  bindCards();
  const act = pc.querySelector('.tab.active'); if (act) act.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function standings(fb) {
  return `<div class="sec-title">🏆 ${esc(fb.league)} ${fb.group ? '· ' + esc(fb.group) : ''}</div>
  <table class="standings"><thead><tr><th>#</th><th style="text-align:left">Équipe</th><th>J</th><th>V</th><th>N</th><th>D</th><th>Diff</th><th>Pts</th></tr></thead><tbody>
  ${fb.rows.slice(0, 10).map(r => `<tr class="${r.r <= 3 ? 'top' : ''}"><td>${r.r}</td><td class="team">${r.logo ? `<img src="${esc(r.logo)}" alt="" loading="lazy">` : ''}${esc(r.team)}</td><td>${r.pj ?? ''}</td><td>${r.v ?? ''}</td><td>${r.n ?? ''}</td><td>${r.d ?? ''}</td><td>${r.diff ?? ''}</td><td class="pts">${r.pts ?? ''}</td></tr>`).join('')}
  </tbody></table><div class="sec-note" style="margin-top:6px">Source : ESPN, mis à jour chaque matin</div>`;
}

function zoneCard(z, { compact = false } = {}) {
  const t = S.geo.types[z.type];
  const live = (S.daily?.zoneNews?.[z.id] || []).filter(visible);
  const sevTxt = { 3: 'Gravité élevée', 2: 'Gravité moyenne', 1: 'À surveiller' }[z.severity];
  return `<div class="zone s${z.severity}">
    <div class="zone-h"><div class="zone-ico">${t.icon}</div><div><div class="zone-name">${esc(z.name)}</div><div class="zone-type">${esc(t.label)}</div></div></div>
    <span class="pill s${z.severity}">${sevTxt}</span>${z.status ? `<span class="pill grey">${esc(z.status)}</span>` : ''}<span class="pill grey">Depuis : ${esc(z.since)}</span>
    <p>${esc(z.summary)}</p>
    <button class="lockcard" data-premium="explain"><span style="font-size:22px">💡</span><span><b>Comprendre ce conflit en 3 points 🔒</b><small>Origines, acteurs, enjeux : expliqué simplement par l’IA d’Orbi (Premium)</small></span></button>
    ${!compact ? `<div class="chips-c">${[...z.countries, ...(z.related || [])].map(c => S.byIso[c] ? `<button data-country="${c}">${esc(S.byIso[c].properties.name)}</button>` : '').join('')}</div>` : `<div class="chips-c"><button data-zone="${z.id}">Voir sur le globe →</button></div>`}
    ${live.length ? `<div class="live"><div class="live-h">En direct · médias reconnus · 7 jours</div>${newsList(live.slice(0, compact ? 3 : 6), { tags: false, explain: false })}</div>` : ''}
    <div class="srcs" style="margin-top:8px">Sources de la fiche : ${z.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(' · ')}</div>
  </div>`;
}
function transferCard(i) {
  const t = S.transfers.transfers[i];
  return `<button class="transfer" data-transfer="${i}">
    <div class="tr-player">${esc(t.player)} <span style="font-weight:700;color:var(--ink-3);font-size:13px">· ${esc(t.pos)}</span></div>
    <div class="tr-route">${esc(t.from.club)} <span class="tr-arrow">➜</span> ${esc(t.to.club)}</div>
    <span class="tr-fee">${esc(t.fee)}</span>${t.highlight ? ` <span class="pill grey">${esc(t.highlight)}</span>` : ''}
  </button>`;
}
function dealCard(d, full = false) {
  const live = (S.daily?.dealNews?.[d.id] || []).filter(visible);
  return `<div class="deal" ${full ? '' : `data-deal="${d.id}" role="button" tabindex="0"`}>
    <div class="tr-player">${esc(d.buyer.name)} <span class="tr-arrow">➜</span> ${esc(d.target.name)}</div>
    <div class="tr-route" style="font-weight:700;color:var(--ink-2);font-size:13px">${esc(d.buyer.city)} → ${esc(d.target.city)} · ${esc(d.sector)}</div>
    <span class="tr-fee">${esc(d.amount)}</span> <span class="pill grey">${esc(d.status)} · ${esc(d.date)}</span>
    ${full ? `<p>${esc(d.summary)}</p>
      <button class="lockcard" data-premium="explain"><span style="font-size:22px">💡</span><span><b>Pourquoi ce rachat compte 🔒</b><small>Analyse simple des enjeux par l’IA d’Orbi (Premium)</small></span></button>
      ${live.length ? `<div class="live"><div class="live-h">Dans la presse · médias reconnus</div>${newsList(live, { tags: false, explain: false })}</div>` : ''}
      <div class="srcs" style="margin-top:8px">Source : <a href="${esc(d.source.url)}" target="_blank" rel="noopener">${esc(d.source.name)}</a></div>
      <div class="chips-c">${[d.buyer.iso, d.target.iso].filter((v, i, a) => a.indexOf(v) === i).map(c => S.byIso[c] ? `<button data-country="${c}">${esc(S.byIso[c].properties.name)}</button>` : '').join('')}</div>` : ''}
  </div>`;
}

function bindCards(root = pc) {
  root.querySelectorAll('[data-country]').forEach(b => b.addEventListener('click', () => openCountry(b.dataset.country)));
  root.querySelectorAll('[data-zone]').forEach(b => b.addEventListener('click', () => openZone(b.dataset.zone)));
  root.querySelectorAll('[data-transfer]').forEach(b => b.addEventListener('click', () => openTransfer(+b.dataset.transfer)));
  root.querySelectorAll('[data-deal]').forEach(b => b.addEventListener('click', () => openDeal(b.dataset.deal)));
  root.querySelectorAll('[data-premium]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openPremium(b.dataset.premium); }));
  root.querySelectorAll('[data-fav]').forEach(b => b.addEventListener('click', () => toggleFav(b.dataset.fav)));
}
function toggleFav(iso) {
  const f = S.prefs.favs;
  S.prefs.favs = f.includes(iso) ? f.filter(x => x !== iso) : [...f, iso];
  savePrefs();
  if (S.panel?.kind === 'country') renderCountry(S.panel.iso);
  renderHighlights();
  toast(S.prefs.favs.includes(iso) ? `⭐ ${S.byIso[iso].properties.name} ajouté à tes pays` : 'Retiré de tes pays');
}

function openZone(id) {
  const z = S.geo.zones.find(z => z.id === id); if (!z) return;
  if (S.mode !== 'geo') setMode('geo', { keepPanel: false });
  S.panel = { kind: 'zone', id }; S.selected = null; S.focusArc = null;
  refreshPolygons(); if (S.marker) setMarker(null); else world.arcColor(world.arcColor());
  pc.innerHTML = `<div class="sec-title" style="margin-top:4px">Zone de tension</div>` + zoneCard(z)
    + `<p class="srcs">Fiche rédigée à la main le ${new Date(S.geo.updatedAt).toLocaleDateString('fr-FR')} à partir des sources citées. ${esc(S.geo.note)}</p>`;
  bindCards(); openPanel(); pc.scrollTop = 0;
  flyTo(z.ring ? z.ring[0] : z.lat, z.ring ? z.ring[1] : z.lng, z.type === 'maritime' ? 0.75 : 1.3);
}
function openTransfer(i) {
  const t = S.transfers.transfers[i]; if (!t) return;
  if (S.mode !== 'sport') setMode('sport', { keepPanel: false });
  S.panel = { kind: 'transfer', i }; S.selected = null; S.focusArc = 't' + i;
  refreshPolygons();
  setMarker({ lat: t.to.lat, lng: t.to.lng, emoji: '🏁', label: `${t.player} ➜ ${t.to.club}`, color: '28,140,246' });
  pc.innerHTML = `<div class="sec-title" style="margin-top:4px">🔁 ${esc(S.transfers.window)}</div>` + transferCard(i)
    + `<div class="chips-c">${[t.from.iso, t.to.iso].filter((v, k, a) => a.indexOf(v) === k).map(c => `<button data-country="${c}">Sport en ${esc(S.byIso[c]?.properties.name)}</button>`).join('')}</div>`
    + `<p class="srcs" style="margin-top:14px">${esc(S.transfers.note)}<br>Sources : ${S.transfers.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(' · ')}</p>`;
  bindCards(); openPanel();
  flyTo((t.from.lat + t.to.lat) / 2, (t.from.lng + t.to.lng) / 2, 0.9);
}
function openDeal(id) {
  const d = S.deals.deals.find(d => d.id === id); if (!d) return;
  if (S.mode !== 'eco') setMode('eco', { keepPanel: false });
  S.panel = { kind: 'deal', id }; S.selected = null; S.focusArc = id;
  refreshPolygons();
  setMarker({ lat: d.target.lat, lng: d.target.lng, emoji: '🎯', label: `${d.target.name} (${d.amount})`, color: '108,60,240' });
  pc.innerHTML = `<div class="sec-title" style="margin-top:4px">💼 Rachat / fusion</div>` + dealCard(d, true);
  bindCards(); openPanel(); pc.scrollTop = 0;
  const dLng = Math.abs(d.buyer.lng - d.target.lng);
  flyTo((d.buyer.lat + d.target.lat) / 2, (d.buyer.lng + d.target.lng) / 2, dLng > 60 ? 2.2 : 1.3);
}

// ---------- Carte « À la une » ----------
const hl = $('#highlights');
function flagImg(iso) { const u = flagUrl(iso); return u ? `<img src="${u}" alt="" style="border-radius:4px;object-fit:cover">` : '🌐'; }
function item(icon, title, sub, attrs) {
  return `<button class="hl-item" ${attrs}><span class="hl-ico">${icon}</span><span class="hl-main"><div class="hl-title">${esc(title)}</div>${sub ? `<div class="hl-sub">${esc(sub)}</div>` : ''}</span></button>`;
}
function renderHighlights() {
  const m = S.mode, body = $('#hlBody');
  const t = m === 'all' ? { icon: '👋', label: 'Bienvenue' } : THEMES[m];
  $('#hlTitle').textContent = m === 'all' ? 'Bienvenue 👋' : `${t.icon} ${t.label}`;
  $('#hlFabLabel').textContent = m === 'all' ? 'À la une' : 'Liste';
  let h = '';
  if (m === 'all') {
    h = `<p class="hl-intro">Fais tourner le globe 👆 et touche un pays. Tes thèmes sont en haut : tu peux les changer dans ⚙️.</p>`
      + `<button class="lockcard" data-premium="recap"><span style="font-size:22px">📰</span><span><b>Ton récap de la semaine 🔒</b><small>Les 10 infos à retenir, selon tes thèmes (Premium)</small></span></button>`;
    if (S.prefs.favs.length) h += `<div class="hl-section">⭐ Mes pays</div>` + S.prefs.favs.map(iso => item(flagImg(iso), S.byIso[iso]?.properties.name, cut(counts(iso).top, 90), `data-country="${iso}"`)).join('');
    h += `<div class="hl-section">Essaie</div><div class="quick">${['FR', 'UA', 'JP', 'SN', 'US', 'BR', 'CD', 'VN'].map(c => S.byIso[c] ? `<button data-country="${c}">${esc(S.byIso[c].properties.name)}</button>` : '').join('')}</div>`;
    if (!S.prefs.zen && S.prefs.themes.includes('geo')) h += `<div class="hl-section">Points chauds</div>` + S.geo.zones.filter(z => z.severity === 3).slice(0, 4).map(z => item(S.geo.types[z.type].icon, z.name, z.status || S.geo.types[z.type].label, `data-zone="${z.id}"`)).join('');
  } else if (m === 'good') {
    const top = Object.entries(S.daily?.counts || {}).filter(([iso, c]) => c.topGood && S.byIso[iso] && visible({ t: c.topGood, g: ['good'] })).sort((a, b) => (b[1].mood ?? 0) - (a[1].mood ?? 0)).slice(0, 10);
    h = `<p class="hl-intro">Plus un pays est vert, plus son actu est positive. Le sport n'est pas compté ici : il a son propre thème.</p>`
      + top.map(([iso, c]) => item(flagImg(iso), S.byIso[iso]?.properties.name, cut(c.topGood, 100), `data-country="${iso}"`)).join('')
      + themeFeed('good');
  } else if (m === 'geo') {
    h = [...S.geo.zones].sort((a, b) => b.severity - a.severity).map(z => item(S.geo.types[z.type].icon, z.name, ({ 3: '🔴 Gravité élevée', 2: '🟠 Gravité moyenne', 1: '🟡 À surveiller' }[z.severity]) + (z.status ? ' · ' + z.status : ''), `data-zone="${z.id}"`)).join('')
      + `<p class="hl-intro" style="margin-top:10px;font-size:12px">Fiches sourcées, mises à jour le ${new Date(S.geo.updatedAt).toLocaleDateString('fr-FR')} · titres « en direct » mis à jour chaque jour.</p>`
      + themeFeed('geo');
  } else if (m === 'eco') {
    // d'abord l'actu éco de tous les pays, puis les grands rachats
    h = themeFeed('eco') + `<div class="hl-section">💼 Grands rachats 2026</div>`
      + (S.deals?.deals || []).map(d => item('💼', `${d.buyer.name} → ${d.target.name}`, `${d.amount} · ${d.sector} · ${d.status}`, `data-deal="${d.id}"`)).join('');
  } else if (m === 'sport') {
    h = `<div class="subchips" style="margin:0 6px 6px">${['all', ...S.prefs.sports].map(s => `<button data-hsub="${s}" class="${S.sub === s ? 'on' : ''}">${s === 'all' ? 'Tous' : SPORTS[s]}</button>`).join('')}</div>`
      + themeFeed('sport');
    if (footOn() && (S.sub === 'all' || S.sub === 'foot')) {
      h += `<div class="hl-section">🔁 Mercato d'été 2026</div>` + (S.transfers?.transfers || []).map((t, i) => item('🔁', t.player, `${t.from.club} → ${t.to.club} · ${t.fee}`, `data-transfer="${i}"`)).join('')
        + `<div class="hl-section">🏆 Championnats</div>` + Object.entries(S.daily?.football || {}).map(([iso, fb]) => item(fb.rows[0]?.logo ? `<img src="${esc(fb.rows[0].logo)}" alt="">` : '⚽', `${S.byIso[iso]?.properties.name} · ${fb.league}`, `1er : ${fb.rows[0]?.team} (${fb.rows[0]?.pts} pts)`, `data-country="${iso}"`)).join('');
    }
  } else {
    h = `<p class="hl-intro">Les dernières actus « ${THEMES[m].label.toLowerCase()} » des médias reconnus. ${THEMES[m].icon} sur le globe = là où ça se passe.</p>` + themeFeed(m);
  }
  body.innerHTML = h;
  bindCards(body);
  body.querySelectorAll('[data-hsub]').forEach(b => b.addEventListener('click', () => { S.sub = b.dataset.hsub; applyLayers(); refreshPolygons(); renderHighlights(); if (S.panel?.kind === 'country') renderCountry(S.panel.iso); }));
  body.querySelectorAll('[data-country],[data-zone],[data-transfer],[data-deal]').forEach(b => b.addEventListener('click', () => { if (isMobile()) toggleHl(false); }));
}
function themeFeed(th) {
  const items = (S.daily?.themes?.[th] || []).filter(visible).filter(subOk).slice(0, 20);
  if (!items.length) return `<div class="empty" style="margin:8px 6px">Rien pour le moment dans ce thème.</div>`;
  return `<div class="hl-section">📰 Dernières actus · tous pays</div>` + items.map(i => `<a class="hl-item" href="${esc(i.u)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">
    <span class="hl-ico">${i.iso?.[0] ? flagImg(i.iso[0]) : THEMES[th].icon}</span>
    <span class="hl-main"><div class="hl-title">${esc(cut(i.t, 110))}</div><div class="hl-sub">✔ ${esc(i.s)} · ${ago(i.d)}${i.n > 1 ? ` · confirmé par ${i.n} médias` : ''}</div></span></a>`).join('');
}
$('#hlToggle').addEventListener('click', () => { hl.classList.toggle('collapsed'); $('#hlToggle').textContent = hl.classList.contains('collapsed') ? '+' : '–'; });
function toggleHl(force) { const open = force ?? !hl.classList.contains('mobile-open'); hl.classList.toggle('mobile-open', open); document.body.classList.toggle('hl-open', open); }
$('#hlFab').addEventListener('click', () => toggleHl());

// ---------- Légende ----------
function renderLegend() {
  const m = S.mode, L = $('#legend');
  const sw = (c, t) => `<span class="lg"><span class="sw" style="background:${c}"></span>${t}</span>`;
  const ln = (c, t) => `<span class="lg"><span class="ln" style="background:${c}"></span>${t}</span>`;
  if (m === 'geo') {
    L.innerHTML = `<div class="lg-title">Comment lire la carte</div><div class="lg-row">${sw(SEV_COLORS[3], 'Grave')}${sw(SEV_COLORS[2], 'Moyen')}${sw(SEV_COLORS[1], 'À surveiller')}${sw(RELATED, 'Concerné')}</div>
      <div class="lg-row" style="margin-top:6px">${Object.values(S.geo.types).map(t => `<span class="lg">${t.icon} ${t.label}</span>`).join('')}</div>
      <div class="lg-row" style="margin-top:6px">${ln('#e11d48', 'Flèche = offensive / frappes')}${ln('repeating-linear-gradient(90deg,#e11d48 0 5px,transparent 5px 8px)', 'Passage bloqué')}</div>`;
  } else if (m === 'good') {
    L.innerHTML = `<div class="lg-title">Humeur de l'actu (analyse automatique des titres)</div><div class="lg-row">${sw(moodColor(-0.6), 'Sombre')}${sw(moodColor(-0.2), '')}${sw(moodColor(0.1), '')}${sw(moodColor(0.4), 'Positive')}</div>`;
  } else if (m === 'sport') {
    L.innerHTML = `<div class="lg-row">${footOn() ? sw('#6fd66f', 'Championnat de foot suivi') + ln('linear-gradient(90deg,#9be36b,#1c8cf6)', 'Transfert (bleu = arrivée)') + '<span class="lg">Logo = leader</span>' : ''}<span class="lg">🏅 = actu sport</span></div>`;
  } else if (m === 'eco') {
    L.innerHTML = `<div class="lg-row">${sw('#a99bff', 'Pays d’un grand rachat')}${ln('linear-gradient(90deg,#c9bfff,#6c3cf0)', 'Rachat (acheteur → cible)')}</div>`;
  } else if (THEMES[m]) {
    L.innerHTML = `<div class="lg-row">${sw(mix('#eef2f7', THEMES[m].color, 0.35), 'Peu')}${sw(THEMES[m].color, 'Beaucoup d’actus')}<span class="lg">${THEMES[m].icon} = histoire localisée</span></div>`;
  } else {
    L.innerHTML = `<div class="lg-row">${Object.entries(CONTINENT_COLORS).slice(0, 6).map(([k, c]) => sw(c, CONTINENT_FR[k])).join('')}</div>`;
  }
}
$('#legend').addEventListener('click', () => $('#legend').classList.toggle('expanded'));

// ---------- Fenêtres : préférences, sources, premium ----------
const modalBg = $('#modalBg'), mc = $('#modalContent');
function openModal(html) { mc.innerHTML = html; modalBg.hidden = false; mc.scrollTop = 0; }
function closeModal() {
  modalBg.hidden = true;
  if (S._prefsOpen) { S._prefsOpen = false; if (!S.prefs.done) { S.prefs.done = true; savePrefs(); } }
}
$('#modalClose').addEventListener('click', closeModal);
modalBg.addEventListener('click', (e) => { if (e.target === modalBg) closeModal(); });
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); }

function openPrefs() {
  S._prefsOpen = true;
  const first = !S.prefs.done;
  const draft = JSON.parse(JSON.stringify(S.prefs));
  const render = () => {
    openModal(`
      <h2>${first ? 'Bienvenue sur Orbi 👋' : '⚙️ Mes préférences'}</h2>
      <p class="lead">${first ? 'Ton actu du monde, à ta façon. Choisis ce que tu veux voir et ce que tu préfères éviter. Tu pourras tout changer plus tard dans ⚙️.' : 'Ton tableau de bord s’adapte à tes choix.'}</p>
      <h3>1. Ce qui t’intéresse</h3>
      <div class="tgrid">${Object.entries(THEMES).map(([k, t]) => `<button class="tchip ${draft.themes.includes(k) ? 'on' : ''}" style="--c:${t.color}" data-th="${k}">${t.icon} ${t.label}</button>`).join('')}</div>
      ${draft.themes.includes('sport') ? `<h3>Tes sports</h3><div class="tgrid">${Object.entries(SPORTS).map(([k, l]) => `<button class="tchip ${draft.sports.includes(k) ? 'on' : ''}" style="--c:#2bb673" data-sp="${k}">${l}</button>`).join('')}</div>` : ''}
      <h3>2. Ce que tu préfères éviter</h3>
      <label class="switch"><input type="checkbox" id="zen" ${draft.zen ? 'checked' : ''}><span><b>🧘 Mode zen</b><small>Masque les guerres, attentats et mauvaises nouvelles. Idéal quand l’actu te pèse.</small></span></label>
      <div style="margin-top:12px;font-weight:800;font-size:14px">🚫 Mots, sujets ou personnes à ne plus voir</div>
      <div class="kw" style="margin-top:6px"><input id="kwIn" placeholder="ex. présidentielle, un nom, un parti…" maxlength="40"><button id="kwAdd">Bloquer</button></div>
      <div class="kwlist">${draft.blocked.map((w, i) => `<span>${esc(w)} <button data-rm="${i}" aria-label="Retirer">✕</button></span>`).join('')}</div>
      <div class="kwsugg">Idées : ${['présidentielle', 'faits divers', 'people', 'téléréalité', 'crypto'].map(w => `<button data-sugg="${w}">+ ${w}</button>`).join('')}</div>
      <h3>3. Suivre un sujet de près ✨</h3>
      <button class="lockcard" data-premium="alerts"><span style="font-size:22px">🔔</span><span><b>Alertes sur mots-clés et pays favoris 🔒</b><small>Reçois une notification dès qu’on parle de ce qui t’intéresse (Premium)</small></span></button>
      <button class="btn big" id="prefsSave">${first ? 'C’est parti 🚀' : 'Enregistrer'}</button>
      ${first ? '<button class="skip" id="prefsSkip">Passer, je verrai plus tard</button>' : ''}`);
    mc.querySelectorAll('[data-th]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.th; draft.themes = draft.themes.includes(k) ? draft.themes.filter(x => x !== k) : [...draft.themes, k]; render(); }));
    mc.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.sp; draft.sports = draft.sports.includes(k) ? draft.sports.filter(x => x !== k) : [...draft.sports, k]; render(); }));
    mc.querySelector('#zen').addEventListener('change', (e) => { draft.zen = e.target.checked; });
    const add = (w) => { w = (w || '').trim(); if (w && !draft.blocked.some(x => norm(x) === norm(w))) draft.blocked.push(w); render(); mc.querySelector('#kwIn')?.focus(); };
    mc.querySelector('#kwAdd').addEventListener('click', () => add(mc.querySelector('#kwIn').value));
    mc.querySelector('#kwIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(e.target.value); });
    mc.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { draft.blocked.splice(+b.dataset.rm, 1); render(); }));
    mc.querySelectorAll('[data-sugg]').forEach(b => b.addEventListener('click', () => add(b.dataset.sugg)));
    mc.querySelectorAll('[data-premium]').forEach(b => b.addEventListener('click', () => openPremium(b.dataset.premium)));
    mc.querySelector('#prefsSave').addEventListener('click', () => {
      if (!draft.themes.length) return toast('Choisis au moins un thème 🙂');
      S.prefs = { ...draft, done: true }; savePrefs(); S._prefsOpen = false; modalBg.hidden = true;
      S.newsCache = S.newsCache; renderFilters(); setMode(S.prefs.themes.includes(S.mode) || S.mode === 'all' ? S.mode : 'all');
      toast(first ? 'Ton Orbi est prêt ✨' : 'Préférences enregistrées ✅');
    });
    mc.querySelector('#prefsSkip')?.addEventListener('click', () => { S.prefs.done = true; savePrefs(); S._prefsOpen = false; modalBg.hidden = true; });
  };
  render();
}
$('#btnPrefs').addEventListener('click', openPrefs);

function openSources() {
  const src = S.sources, st = S.daily?.stats;
  const nEd = Object.keys(src?.editions || {}).length;
  openModal(`
    <h2>ℹ️ Nos sources et notre méthode</h2>
    <p class="lead">D’où vient chaque info, et comment on la choisit.</p>
    ${st ? `<div class="statrow"><div class="stat"><b>${st.fr}</b><span>articles de médias reconnus</span></div><div class="stat"><b>${st.loc}</b><span>articles de presse locale (${st.translated} traduits)</span></div><div class="stat"><b>${st.rejected}</b><span>articles de sites non reconnus écartés</span></div>${st.offtopic != null ? `<div class="stat"><b>${st.offtopic}</b><span>articles hors sujet écartés (le titre ne parle pas du pays)</span></div>` : ''}</div>
    <p class="sec-note">Collecte automatique du ${new Date(S.daily.updatedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</p>` : ''}
    <h3>Comment ça marche</h3>
    <ul>${(src?.method || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h3>Les limites, en toute transparence</h3>
    <ul>${(src?.limits || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h3>✔ Médias reconnus (${(src?.trusted || []).reduce((s, g) => s + g.names.length, 0)})</h3>
    ${(src?.trusted || []).map(g => `<div class="srcgroup"><b>${esc(g.group)}</b><div>${g.names.map(esc).join(' · ')}</div></div>`).join('')}
    <h3>📍 Presse locale traduite : ${nEd} pays</h3>
    <p class="sec-note" style="margin:0 0 8px">Médias du pays effectivement utilisés lors de la collecte du jour (les plus fréquents en premier).</p>
    ${Object.keys(src?.editions || {}).map(iso => [S.byIso[iso]?.properties.name || iso, S.daily?.locSources?.[iso] || []]).sort((a, b) => a[0].localeCompare(b[0], 'fr'))
      .map(([name, list]) => `<div class="srcgroup"><b>${esc(name)}</b><div>${list.length ? list.map(esc).join(' · ') : 'aucun article retenu aujourd’hui'}</div></div>`).join('')}
    <h3>Autres données</h3>
    <ul><li>Classements de football : ESPN (mis à jour chaque matin).</li><li>Fiches géopolitiques, mercato et rachats : rédigés à la main, sources citées dans chaque fiche.</li><li>Frontières : Natural Earth · Drapeaux : flagcdn.com</li></ul>`);
}
$('#btnSources').addEventListener('click', openSources);

const PREMIUM_FEATURES = {
  explain: '💡 « Comprendre ce sujet » : l’IA t’explique le contexte en 3 points',
  alerts: '🔔 Alertes sur tes pays favoris et tes mots-clés',
  recap: '📰 Ton récap de la semaine, selon tes thèmes',
};
function openPremium(focus) {
  openModal(`
    <h2>✨ Orbi Premium</h2>
    <p class="lead">L’essentiel reste gratuit, pour toujours. Premium, c’est pour aller plus loin et financer le développement d’Orbi.</p>
    <div class="plans">
      <div class="plan"><h4>Gratuit</h4><div class="price">0 €</div>
        <ul><li>🌍 Globe et actus de tous les pays</li><li>✔ Médias reconnus + presse locale traduite</li><li>🎛️ Thèmes à la carte, mots bloqués, mode zen</li><li>⭐ Pays favoris</li><li>⚔️ Fiches géopolitiques sourcées</li></ul></div>
      <div class="plan pro"><h4>Premium</h4><div class="price">2,99 € <small>/ mois · ou 24 €/an</small></div>
        <ul>${Object.entries(PREMIUM_FEATURES).map(([k, v]) => `<li class="${k === focus ? 'hl' : ''}">${v}</li>`).join('')}<li>🗂️ Archives : retrouve les actus des semaines passées</li></ul></div>
    </div>
    <button class="btn big gold" id="goPremium">Essayer 7 jours gratuitement</button>
    <p class="sec-note" style="text-align:center;margin-top:10px">Sans publicité · sans revente de données · résiliable en 1 clic</p>`);
  mc.querySelector('#goPremium').addEventListener('click', () => { closeModal(); toast('🚧 Démo : le paiement n’est pas encore actif dans ce prototype. Merci de ton intérêt !'); });
}
$('#btnPremium').addEventListener('click', () => openPremium());

// ---------- Recherche ----------
const search = $('#search');
function doSearch() {
  const v = norm(search.value); if (!v) return;
  const f = S.features.find(f => norm(f.properties.name) === v) || S.features.find(f => norm(f.properties.name).startsWith(v)) || S.features.find(f => norm(f.properties.name).includes(v));
  if (f) { openCountry(f.properties.iso); search.value = ''; search.blur(); }
}
search.addEventListener('change', doSearch);
search.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });

// ---------- Chargement ----------
async function getJSON(u, fallback) { try { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw 0; return await r.json(); } catch { return fallback; } }
(async function init() {
  const [geojson, daily, geo, deals, transfers, sources] = await Promise.all([
    getJSON('data/countries.geojson', { features: [] }), getJSON('data/daily.json', null),
    getJSON('data/geopolitics.json', { zones: [], types: {} }), getJSON('data/business.json', { deals: [] }),
    getJSON('data/transfers.json', { transfers: [] }), getJSON('data/sources.json', null),
  ]);
  Object.assign(S, { features: geojson.features, daily, geo, deals, transfers, sources });
  for (const f of S.features) S.byIso[f.properties.iso] = f;
  $('#countryList').innerHTML = [...S.features].sort((a, b) => a.properties.name.localeCompare(b.properties.name, 'fr')).map(f => `<option value="${esc(f.properties.name)}">`).join('');
  $('#updated').textContent = daily?.updatedAt ? 'Actus du ' + new Date(daily.updatedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Données de démonstration';
  world.polygonsData(S.features);
  const qs = new URLSearchParams(location.search);
  if (qs.get('mode') === 'foot') { qs.set('mode', 'sport'); S.sub = 'foot'; }
  const wanted = qs.get('mode');
  setMode(wanted && (wanted === 'all' || activeThemes().includes(wanted)) ? wanted : 'all');
  setTimeout(() => $('#loader').classList.add('hide'), 300);
  setTimeout(() => $('#loader').remove(), 900);
  if (qs.get('pays')) openCountry(qs.get('pays').toUpperCase());
  if (qs.has('accueil') || !S.prefs.done) setTimeout(() => { if (qs.has('accueil')) S.prefs.done = false; openPrefs(); }, 700);
})();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
})();
