// =============================================================
//  Collecte quotidienne des données (lancée chaque matin par GitHub Actions)
//  1. Presse francophone : Google Actualités (fr), ne garde QUE les médias reconnus (data/sources.json)
//  2. Presse locale : édition nationale de Google Actualités, titres traduits en français
//  3. Thèmes (santé, sciences, musique, animaux…) et sports : flux thématiques + tri par mots-clés
//  4. Regroupement des articles qui parlent du même événement (« confirmé par X médias »)
//  5. Classements de foot (ESPN), actus des zones de tension et des rachats
//  Résultat : data/daily.json (résumé) + data/news/<PAYS>.json (lu au clic)
//  Usage : node scripts/update-data.mjs  [--quick pour tester sur 12 pays]
// =============================================================
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const J = (p) => JSON.parse(readFileSync(ROOT + p, 'utf8'));
const countries = J('scripts/countries.json');
const geopolitics = J('data/geopolitics.json');
const deals = J('data/business.json');
const SRC = J('data/sources.json');
const QUICK = process.argv.includes('--quick');

// ---------- Médias reconnus ----------
const TRUSTED = SRC.trusted.flatMap(g => g.names).map(n => n.toLowerCase());
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'");
const TRUSTED_N = TRUSTED.map(norm);
function isTrusted(source) {
  const s = norm(source || '');
  return TRUSTED_N.some(n => n.length <= 4
    ? s === n || s.startsWith(n + ' ') || s.endsWith(' ' + n)
    : s === n || s.includes(n));
}

// ---------- Termes de recherche par pays ----------
const QUERY = {
  US: '"États-Unis"', GB: '"Royaume-Uni"', CD: '(RDC OR "RD Congo")', CG: '"Congo-Brazzaville"',
  PS: '(Gaza OR Cisjordanie OR Palestiniens)', MM: 'Birmanie', KR: '"Corée du Sud"', KP: '"Corée du Nord"',
  CI: '"Côte d\'Ivoire"', EH: '"Sahara occidental"', SV: '"Salvador" Bukele', GE: 'Géorgie Tbilissi',
  NE: 'Niger -Nigeria', GN: '"Guinée" Conakry', TF: '"Terres australes"', 'CY-N': '"Chypre du Nord"',
  AQ: 'Antarctique', FK: 'Malouines', TL: '"Timor oriental"', CZ: '(Tchéquie OR "République tchèque")',
  AE: '"Émirats arabes unis"', SA: '"Arabie saoudite"', ZA: '"Afrique du Sud"', NZ: '"Nouvelle-Zélande"',
  SS: '"Soudan du Sud"', SD: 'Soudan -"Soudan du Sud"',
};
const q = (c) => QUERY[c.iso] || (/[\s-]/.test(c.name) ? `"${c.name}"` : c.name);

// ---------- Thèmes (appliqués aux titres en français) ----------
// Mots-clés sans accents, comparés à des MOTS ENTIERS du titre (pour éviter « opéra » dans « coopération »).
// Un mot terminé par * accepte toutes les fins (ex. « medecin* » → médecin, médecins, médecine).
const KW = {
  geo: 'guerre* conflit* armee armees militaire* soldat* frappes frappe-aerienne frappes-aeriennes frappe-de-drone frappes-de-drones frappe-israelienne frappe-russe frappe-americaine bombard* missile* drone* attaque* otage* cessez-le-feu sanctions diplomat* negociation* coup-d-etat putsch* rebelle* terroris* jihad* djihad* refugie* arme-nucleaire armes-nucleaires nucleaire-iranien essai-nucleaire menace-nucleaire otan onu blocus invasion offensive* annexion ligne-de-front casques-bleus genocide*',
  politique: 'election* electora* scrutin* vote votes voter presidentielle* legislatives municipales europeennes gouvernement* premier-ministre parlement* parlementaire* assemblee-nationale senat senateur* parti-politique partis-politiques parti-socialiste parti-communiste parti-democrate parti-republicain rassemblement-national france-insoumise depute* deputee* ministre* opposant* coalition referendum campagne-electorale chef-de-l-etat president-de-la-republique motion-de-censure',
  eco: 'entreprise* rachat* rachete* acquisition* fusion* milliard* bourse-de-paris cac-40 wall-street indices-boursiers pib inflation economi* croissance investiss* usine* emplois chomage licenci* exportation* importation* douane* droits-de-douane start-up startup* pdg chiffre-d-affaires banque* bancaire* petrole industri* commerce commercial* budget* dette* taux-d-interet salaire* salarie* marches-financiers actionnaire* faillite* recession',
  droit: 'justice judiciaire* tribunal tribunaux proces juge juges jugement* condamne* condamnation* cour-d-appel cour-de-cassation cour-supreme conseil-constitutionnel conseil-d-etat avocat* plainte* loi lois legislation droits-de-l-homme droits-humains mis-en-examen verdict* peine-de-prison peine-de-mort prison* parquet garde-a-vue incarcer* inculp* acquitt* magistrat*',
  sante: 'sante medecin* medical* medicale* hopital hopitaux maladie* epidemie* vaccin* cancer* patients soins oms pandemie* grippe diabete chirurg* medicament* pharmac* alzheimer vih sida paludisme dengue cholera mpox therapie* essai-clinique infirmier* infirmiere*',
  sciences: 'science sciences scientifique* chercheur* chercheuse* decouverte-scientifique etude-publiee spatial* spatiale* nasa esa cnes fusee* satellite* astronom* telescope* technologi* intelligence-artificielle ia robot* numerique* quantique* physicien* biolog* fossile* archeolog* genetique* dinosaure* laboratoire* asteroide* comete*',
  environnement: 'climatique* rechauffement-climatique changement-climatique dereglement-climatique crise-climatique sur-le-climat pour-le-climat accord-de-paris environnement* ecolog* biodiversite pollution* co2 carbone gaz-a-effet-de-serre secheresse* inondation* canicule* feux-de-foret incendie-de-foret renouvelable* panneaux-solaires energie-solaire eolienne* deforestation oceans ocean-atlantique ocean-pacifique ocean-indien ocean-arctique protection-des-oceans pollution-plastique dechets-plastiques transition-energetique glacier* recyclage cop28 cop29 cop30 cop31',
  culture: 'musique* musicien* musicienne* musical musicale musicales concert concerts album* chanteur* chanteuse* chanson* rappeur* rappeuse* rap festival* orchestre* opera operas grammy* victoires-de-la-musique eurovision rock jazz hip-hop rnb pop-star chorale clip dj cinema* film films realisateur* realisatrice* actrice* comedien* comedienne* oscar* cesars festival-de-cannes box-office netflix tournage* long-metrage* court-metrage* documentaire* mostra berlinale en-salles serie-tele serie-televisee bande-annonce hollywood expo musee* peintre* peinture* sculpt* artiste* art-contemporain galerie* vernissage retrospective* biennale patrimoine-culturel theatre* piece-de-theatre danse* danseu* ballet* litterature* romancier* romanciere* ecrivain* ecrivaine* prix-goncourt bande-dessinee manga* spectacle* humoriste* photographe* salon-du-livre bibliotheque* culturel culturels culturelle culturelles ministre-de-la-culture ministere-de-la-culture',
  animaux: 'animal animaux espece-menacee especes-menacees espece-protegee especes-protegees faune oiseau* baleine* tortue* elephant* lion lions lionne* tigres tigre-du-bengale panda* ours loup loups louve* gorille* singe* chimpanze* requin* rhinoceros girafe* zoo zoos refuge-pour-animaux veterinaire* lynx koala* guepard* orang-outan* abeille* parc-animalier reserve-naturelle parc-national chien chiens chiot* chat chats chaton* hippopotame* phoque* manchot* pingouin* loutre* castor* ane anes',
};
const SPORTS_KW = {
  foot: 'football* foot ligue 1 ligue des champions premier league liga serie a bundesliga mercato psg om real madrid barca ballon d or fifa uefa coupe de france ligue europa',
  rugby: 'rugby xv de france top 14 six nations springboks all blacks',
  tennis: 'tennis roland-garros wimbledon us open open d australie atp wta coupe davis',
  f1: 'formule 1 f1 motogp rallye* verstappen hamilton leclerc grand prix de f1 grand prix du grand prix de grand prix d',
  basket: 'basket* nba wembanyama euroligue',
  cyclisme: 'cyclisme cycliste* tour de france giro vuelta pogacar peloton',
  equitation: 'equitation cavalier* cavaliere* hippique* jumping saut d obstacles dressage prix de l arc hippisme turf',
  events: 'jeux olympiques jo paralympique* coupe du monde championnats du monde championnat du monde mondial de football mondial de rugby',
};
// vocabulaire sportif « sans le nom du sport » (« les Bleus », « le tournoi », « qualifiés »…) pour bien écarter le sport des Good news
const SPORT_ANY_KW = 'sport sports sportif* sportive* match matchs championnat* medaille* athletisme handball natation ski biathlon boxe mma golf marathon selectionneur entraineur* finale* joueur* joueuse* equipe-de-france les-bleus les-bleues tournoi* podium* qualifie* qualification* champion* championne* coupe ligue stade club clubs sacre* victoire-face victoire-contre defaite-face titre-mondial record-du-monde record-personnel competition* athlete* skieur* nageu* pilote* coureur* coureuse* olympique* jo-d-hiver mi-temps penalty buteur* gardien* attaquant* demi-de-melee ouvreur talonneur pilier* troisieme-ligne seconde-ligne';
// Normalise un titre : minuscules, sans accents, apostrophes et ponctuation → espaces
const plain = (t) => ' ' + norm(t).replace(/[’'`´-]/g, ' ').replace(/[^a-z0-9+ ]/g, ' ').replace(/\s+/g, ' ') + ' ';
// Construit une expression : chaque entrée est un mot ou une expression de plusieurs mots
function buildRx(entries) {
  const alts = entries.map(e => {
    const star = e.endsWith('*');
    const w = (star ? e.slice(0, -1) : e).replace(/-/g, ' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return star ? `${w}[a-z0-9]*` : w;
  });
  return new RegExp(` (?:${alts.join('|')})(?= )`);
}
// Les listes sont écrites en texte : on les découpe en entrées (expressions multi-mots connues + mots seuls)
const MULTI = /(?:cessez-le-feu|coup d etat|ligne de front|premier ministre|assemblee nationale|campagne electorale|chef de l etat|president de la republique|cac 40|chiffre d affaires|taux d interet|marches financiers|cour d appel|cour de cassation|cour supreme|conseil constitutionnel|conseil d etat|droits de l homme|droits humains|mis en examen|peine de|garde a vue|essai clinique|decouverte scientifique|etude publiee|intelligence artificielle|gaz a effet de serre|feux de foret|incendie de foret|panneaux solaires|energie solaire|transition energetique|festival de musique|victoires de la musique|hip hop|pop star|festival de cannes|en salles|serie tele|serie televisee|espece menacee|especes menacees|espece protegee|especes protegees|refuge pour animaux|parc animalier|reserve naturelle|parc national|ligue 1|ligue des champions|premier league|serie a|real madrid|ballon d or|coupe de france|ligue europa|xv de france|top 14|six nations|all blacks|us open|open d australie|coupe davis|formule 1|grand prix de f1|grand prix du|grand prix de|grand prix d|mondial de football|mondial de rugby|tour de france|saut d obstacles|prix de l arc|jeux olympiques|coupe du monde|championnats du monde|championnat du monde|equipe de france)/g;
const split = (s) => { const multi = s.match(MULTI) || []; const rest = s.replace(MULTI, ' ').split(/\s+/).filter(Boolean); return [...multi, ...rest]; };
const TH = Object.fromEntries(Object.entries(KW).map(([k, v]) => [k, buildRx(split(v))]));
const SPORTS = Object.fromEntries(Object.entries(SPORTS_KW).map(([k, v]) => [k, buildRx(split(v))]));
const SPORT_ANY = buildRx(split(SPORT_ANY_KW));
// mots « bonne nouvelle » : SANS le vocabulaire sportif (victoire, exploit, champion, médaille, sacré, record…)
const POS = /succ[èe]s|r[ée]ussi|sauv[ée]|sauvetage|gu[ée]ri|d[ée]couv|innov|inaugur|solidarit|\bpaix\b|lib[ée]r[ée]s?\b|progr[èe]s|laur[ée]at|r[ée]compens|espoir|renaiss|r[ée]habilit|reboise|naissance|g[ée]n[ée]reu|b[ée]n[ée]vol|premi[èe]re mondiale|r[ée]ouv|baisse du ch[ôo]mage|vaccin|biodiversit|prim[ée]|bonne nouvelle|r[ée]introdu|(^|[^a-zà-ÿ])n[ée]e?s? (au|dans|en)/i;
const NEG = /arr[êe]t[ée]e?s?(?![a-zà-ÿ])|interpell|d[ée]couverte d.{1,3} corps|cadavre|mort|tu[ée]s?\b|d[ée]c[èe]s|victime|bless|attaque|guerre|crise|drame|explos|incendie|accident|chute|effondr|menace|condamn|violen|inqui[ée]t|meurtre|\bviol|arrest|pol[ée]mique|scandale|catastroph|s[ée]isme|inondation|famine|[ée]pid[ée]mie|faillite|licenci|gr[èe]ve|terror|bombard|frappe|d[ée]faite|perd|recul|alerte|danger|disparu|enl[èe]v|otage|fraude|corruption|proc[èe]s|pire|tension|sanction|expuls|aucun|\bpas\b|\bfin aux?\b|[ée]chec|refus|rejet|suspen|d[ée]ficit|accus|plainte|interdi|braconn|abattu|maltrait|extinction|menac/i;

const ANIMAL_POS = /naissance|\bn[ée]e?s?\b|b[ée]b[ée]|sauv|r[ée]introdu|prot[ée]g|retour|en hausse|augment|d[ée]couv|adopt|soign|rel[âa]ch|lib[ée]r|record|nouvelle esp[èe]ce|r[ée]serve|refuge|magie|star|c[ée]l[ée]br|repeupl|observ[ée]|aper[çc]u|solidaire|bonne nouvelle/i;
const NEG_EXTRA = /meurt|[ée]teint|euthanasi|abattu|tu[ée]s?\b|d[ée]c[ée]d|mortalit|empoisonn|massacr|chass/i;
const ADS = /みんかぶ|株探|kabutan|minkabu|newscast|investing\.com|marketscreener|pr times|prtimes|newswire|business wire|globenewswire|moomoo|line today|tradingview|communiqu[ée] de presse|@press/i;
const STRONG_GEO = / (guerre|militaire|armee|missile|bombard|frappe|otage|terroris|cessez le feu|sanctions|invasion|exclu|exclue|boycott)/;
function tag(t) {
  if (NEG_EXTRA.test(t)) t = t + ' mort'; // force le classement « mauvaise nouvelle »
  const p = plain(t).replace(/ de concert /g, ' ').replace(/ sciences po /g, ' '); // « agir de concert » n'est pas de la musique
  const g = Object.keys(TH).filter(k => TH[k].test(p));
  const sp = Object.keys(SPORTS).filter(k => SPORTS[k].test(p));
  // un article de sport ne compte pas aussi en environnement, culture… (« un océan de bonheur »)
  // un score (« 40-34 », « 2-1 ») signale aussi du sport ; les années (« 2026-2027 ») ne comptent pas
  if (sp.length || SPORT_ANY.test(p) || /(^|[^0-9])[0-9]{1,3} ?[-–] ?[0-9]{1,3}([^0-9]|$)/.test(t)) { g.push('sport'); for (const x of ['environnement', 'culture', 'sciences', 'sante', 'animaux', ...(STRONG_GEO.test(p) ? [] : ['geo'])]) { const k = g.indexOf(x); if (k >= 0) g.splice(k, 1); } }
  const bad = NEG.test(t);
  // bonne nouvelle : positive, pas négative, et pas du sport (le sport a son propre thème)
  // (et jamais un sujet militaire ou de conflit : « sous-marin nucléaire inauguré » n'est pas une bonne nouvelle)
  if (POS.test(t) && !bad && !g.includes('sport') && !g.includes('geo')) g.push('good');
  // animaux : uniquement les nouvelles clairement positives (« good vibe »)
  if (g.includes('animaux') && (bad || !ANIMAL_POS.test(t))) g.splice(g.indexOf('animaux'), 1);
  const o = { g };
  if (sp.length) o.sp = sp;
  if (bad) o.b = 1;
  return o;
}

const INTL = /\bbbc\b|\bcnn\b|reuters|the guardian|al jazeera|associated press|\bap news\b|bloomberg|new york times|washington post|fox news|abc news|\bnbc\b|\bcbs\b|sky news|daily mail|the independent|telegraph|yahoo|\bmsn\b|forbes|cnbc|politico|euronews|\bdw\b|deutsche welle|france 24|\brfi\b|the economist|financial times|business insider|people\.com|tmz|variety|billboard/i;

// ---------- Outils réseau ----------
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const decode = (s) => s.replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
const T0 = Date.now();
const elapsed = () => (Date.now() - T0) / 60000; // minutes écoulées
async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; OrbiMVP/2.0)' }, signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.text();
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      return null;
    } catch { await sleep(1500 * (i + 1)); }
  }
  return null;
}
function parseRss(xml) {
  const items = [], seen = new Set();
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const it = m[1];
    const pick = (tg) => (it.match(new RegExp(`<${tg}[^>]*>([\\s\\S]*?)</${tg}>`)) || [])[1];
    let t = decode(pick('title') || '');
    const s = decode(pick('source') || '');
    if (s && t.endsWith(' - ' + s)) t = t.slice(0, -(s.length + 3));
    const key = t.toLowerCase().slice(0, 60);
    if (!t || seen.has(key)) continue;
    seen.add(key);
    const d = new Date(pick('pubDate'));
    items.push({ t, s, u: decode(pick('link') || ''), d: isNaN(d) ? new Date().toISOString() : d.toISOString() });
  }
  return items.sort((a, b) => b.d.localeCompare(a.d));
}
async function gnewsFr(query, days = 3) {
  const xml = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(query + ` when:${days}d`)}&hl=fr&gl=FR&ceid=FR:fr`);
  return xml ? parseRss(xml) : [];
}
// Édition locale : on CHERCHE les articles qui parlent du pays, dans la langue du pays
// (ex. « エチオピア » n'est pas utile : au Japon on cherche « 日本 », en Éthiopie « Ethiopia »).
// Exception : États-Unis et Royaume-Uni, où la une nationale est déjà centrée sur le pays.
async function gnewsEdition(gl, hl) {
  const ceidLang = hl === 'pt-PT' ? 'pt-150' : hl;
  let url = `https://news.google.com/rss?hl=${hl}&gl=${gl}&ceid=${gl}:${ceidLang}`;
  if (!['US', 'GB'].includes(gl)) {
    let name;
    try { name = new Intl.DisplayNames([hl.split('-')[0] === 'no' ? 'nb' : hl.split('-')[0]], { type: 'region' }).of(gl); } catch { }
    if (name && name !== gl) url = `https://news.google.com/rss/search?q=${encodeURIComponent(`"${name}" when:3d`)}&hl=${hl}&gl=${gl}&ceid=${gl}:${ceidLang}`;
  }
  const xml = await get(url);
  return xml ? parseRss(xml) : [];
}
// nom du pays dans la langue de son édition (« 日本 », « Brasil », « Россия »…)
function localName(gl, hl) {
  try { const n = new Intl.DisplayNames([hl.split('-')[0] === 'no' ? 'nb' : hl.split('-')[0]], { type: 'region' }).of(gl); return n && n !== gl ? n : null; } catch { return null; }
}
async function gnewsEditionQuery(gl, hl, query, days = 7) {
  const ceidLang = hl === 'pt-PT' ? 'pt-150' : hl;
  const xml = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(`${query} when:${days}d`)}&hl=${hl}&gl=${gl}&ceid=${gl}:${ceidLang}`);
  return xml ? parseRss(xml) : [];
}
// mots « culture » traduits une fois par langue (film, album, concert…), pour chercher dans la presse du pays
const CULTURE_FR = ['film', 'album', 'concert', 'exposition', 'musée', 'chanteur', 'cinéma', 'série', 'festival', 'théâtre'];
const cultureCache = {};
async function cultureWords(hl) {
  const lang = hl.split('-')[0];
  if (lang === 'fr') return CULTURE_FR;
  if (lang in cultureCache) return cultureCache[lang];
  let out = null;
  try {
    const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=fr&tl=${lang === 'zh' ? hl : lang}&` + CULTURE_FR.map(w => 'q=' + encodeURIComponent(w)).join('&');
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) });
    if (r.ok) { const j = (await r.json()).map(x => Array.isArray(x) ? x[0] : x); if (j.length === CULTURE_FR.length && j.every(x => typeof x === 'string')) out = [...new Set(j.map(w => w.trim()).filter(Boolean))]; }
  } catch { }
  return (cultureCache[lang] = out);
}
// sites qui ne sont pas de la presse (encyclopédies, réseaux sociaux, institutions, fédérations…)
const NOT_PRESS = /britannica|wikipedia|facebook|youtube|instagram|tiktok|linkedin|twitter|\bx\.com|tver|\.gov|government|regierung|ministry|minist[eè]re|ministerio|ejército|army|f[ée]d[ée]ra(tion|ción)|federa[çc][aã]o|federazione|olympic|olympics|association|協会|stiftung|institute|university|universit[éy]/i;
// Traduction gratuite des titres (service Google non officiel, secours : MyMemory).
// Sécurités : délai max par requête, coupe-circuit si un service échoue, budget de temps global.
// Si la traduction est impossible, les titres restent en langue originale (l'appli l'indique).
const TR = { google: true, mymemory: true, gFails: 0 };
async function translate(titles, lang) {
  if (!titles.length || elapsed() > 8) return titles.map(() => null);
  if (titles.length > 8) { // par paquets de 8 titres (URL trop longue sinon)
    const out = [];
    for (let i = 0; i < titles.length; i += 8) out.push(...await translate(titles.slice(i, i + 8), lang));
    return out;
  }
  if (TR.google) {
    try {
      const url = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=fr&' + titles.map(t => 'q=' + encodeURIComponent(t)).join('&');
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) });
      if (r.ok) {
        const out = (await r.json()).map(x => Array.isArray(x) ? x[0] : x);
        if (out.length === titles.length && out.every(x => typeof x === 'string')) { TR.gFails = 0; return out; }
      }
    } catch { }
    if (++TR.gFails >= 3) { TR.google = false; console.log('\n[traduction] service Google indisponible, passage au secours'); }
  }
  if (!TR.mymemory) return titles.map(() => null);
  const out = [];
  for (const t of titles) {
    if (!TR.mymemory) { out.push(null); continue; }
    try {
      const r = await fetch(`https://api.mymemory.translated.net/get?langpair=${lang.split('-')[0]}|fr&q=${encodeURIComponent(t)}`, { signal: AbortSignal.timeout(8000) });
      const j = await r.json();
      const txt = j?.responseData?.translatedText || '';
      if (j?.responseStatus != 200 || /MYMEMORY WARNING|QUOTA/i.test(txt)) { TR.mymemory = false; console.log('\n[traduction] quota MyMemory atteint'); out.push(null); continue; }
      out.push(txt);
    } catch { out.push(null); }
  }
  return out;
}
async function pool(list, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < list.length) { const k = i++; await fn(list[k], k); await sleep(250); }
  }));
}

// ---------- Regroupement des articles sur le même événement ----------
const STOP = new Set('les des une pour dans avec sur par aux est son ses ces qui que quoi dont mais plus apres avant entre sous selon face contre leur leurs elle elles ils nous vous cette cet comme tout tous toute fait faire etre avoir sont ont pas deja encore apres depuis lors vers chez sans'.split(' '));
const toks = (t) => new Set(norm(t).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)));
function cluster(items, max) {
  const out = [];
  for (const it of items) {
    const tk = toks(it.t);
    const c = out.find(o => { let k = 0; for (const w of tk) if (o._tk.has(w)) k++; return k >= 3 && k / Math.min(tk.size, o._tk.size) >= 0.5; });
    if (c) {
      if (c.s !== it.s && !c.x?.some(x => x.s === it.s)) { (c.x ||= []).push({ s: it.s, u: it.u }); }
      continue;
    }
    out.push({ ...it, _tk: tk });
  }
  return out.slice(0, max).map(({ _tk, ...o }) => { if (o.x) { o.n = o.x.length + 1; o.x = o.x.slice(0, 5); } return o; });
}

// ---------- Repérage des pays cités dans un titre (pour les flux thématiques) ----------
const DEMONYMS = { US: 'américain', CN: 'chinois', RU: 'russe', UA: 'ukrainien', JP: 'japonais', DE: 'allemand', GB: 'britannique', BR: 'brésilien', IN: 'indien', IL: 'israélien', IR: 'iranien', IT: 'italien', ES: 'espagnol', CA: 'canadien', MX: 'mexicain', AU: 'australien', SN: 'sénégalais', MA: 'marocain', DZ: 'algérien', TN: 'tunisien', BE: 'belge', CH: 'suisse', PT: 'portugais', AR: 'argentin', KE: 'kényan', ZA: 'sud-africain', KR: 'sud-coréen', TR: 'turc', EG: 'égyptien', GR: 'grec', NL: 'néerlandais', SE: 'suédois', NO: 'norvégien', PL: 'polonais', CI: 'ivoirien', CM: 'camerounais', NG: 'nigérian', CO: 'colombien', PE: 'péruvien', CL: 'chilien', NZ: 'néo-zélandais', ID: 'indonésien', TH: 'thaïlandais', VN: 'vietnamien', MG: 'malgache', IE: 'irlandais' };
const COUNTRY_RX = countries.filter(c => !['AQ', 'TF', 'CY-N', 'SO-S'].includes(c.iso)).map(c => {
  const names = [c.name, DEMONYMS[c.iso]].filter(Boolean).map(n => norm(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (c.iso === 'US') names.push('etats-unis', 'washington');
  if (c.iso === 'GB') names.push('angleterre', 'londres', 'ecosse');
  if (c.iso === 'FR') names.push('paris', 'francais');
  if (c.iso === 'CD') names.push('rdc', 'kinshasa');
  return { iso: c.iso, rx: new RegExp(`(^|[^a-z])(${names.join('|')})`, 'i') };
});
// un article de presse régionale française sans pays cité parle presque toujours de la France
const FR_REGIONAL = SRC.trusted.find(g => g.group.includes('régionale')).names.map(norm);
// Mots qui désignent chaque pays (nom + habitants + capitale + lieux et personnalités : scripts/aliases.json)
const ALIASES = J('scripts/aliases.json');
// Repérage d'un pays dans un titre :
//  • sans tenir compte des accents ni des majuscules (« Pékin » = « PEKIN » = « pekin ») ;
//  • mais en vérifiant les mots AUTOUR : un nom collé à un autre par un tiret (« Saint-Genès », « Nord-Kivu »,
//    « Nouvelle-Guinée ») ou précédé de Saint / San / Port / New… fait partie d'un nom composé et ne compte pas.
const aplain = (t) => ' ' + String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`´]/g, ' ').replace(/[^a-z0-9\- ]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const COMPOUND_BEFORE = '(?:saint|sainte|san|santa|sao|st|ste|port|fort|mont|bad|new|nouvelle|nouveau|north|south|east|west)[ -]';
function buildRxAcc(entries) {
  const alts = entries.map(e => {
    const star = e.endsWith('*');
    const w = aplain(star ? e.slice(0, -1) : e).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[ -]+/g, '[ -]');
    return star ? `${w}[a-z0-9]*` : w;
  });
  return new RegExp(`(?<![a-z0-9-])(?<!${COMPOUND_BEFORE})(?:${alts.join('|')})(?![a-z0-9-])`);
}
// Mots terminés par « ! » dans aliases.json : l'accent change le sens (« Tigré » ≠ « tigre », « Gênes » ≠ « gènes »,
// « Bâle » ≠ « Bale ») → ils doivent apparaître AVEC leur accent exact dans le titre.
function buildRxExact(entries) {
  if (!entries.length) return null;
  const alts = entries.map(e => e.toLowerCase().normalize('NFC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-/g, '[ -]'));
  return new RegExp(`(?<![\\p{L}\\p{N}-])(?:${alts.join('|')})(?![\\p{L}\\p{N}-])`, 'u');
}
const EXCLUDE = Object.fromEntries(Object.entries(ALIASES._exclure || {}).map(([k, v]) => [k, new RegExp(v)]));
const words = (iso) => (ALIASES[iso] || '').split(/\s+/).filter(Boolean);
const MENTION = Object.fromEntries(countries.map(c => [c.iso, buildRxAcc([c.name, ...words(c.iso).filter(w => !w.endsWith('!'))])]));
const MENTION_EXACT = Object.fromEntries(countries.map(c => [c.iso, buildRxExact(words(c.iso).filter(w => w.endsWith('!')).map(w => w.slice(0, -1)))]));
const mentions = (iso, t) => {
  const p = aplain(t);
  const hit = MENTION[iso]?.test(p) || !!MENTION_EXACT[iso]?.test(String(t).toLowerCase().normalize('NFC'));
  return hit && !EXCLUDE[iso]?.test(p);
};
const countriesIn = (t) => countries.filter(c => !['AQ', 'TF', 'CY-N', 'SO-S'].includes(c.iso) && mentions(c.iso, t)).map(c => c.iso).slice(0, 3);
// L'article parle-t-il vraiment du pays ? Son TITRE doit citer le pays (ou ses habitants, sa capitale…).
// Pour la France, la presse française parle de la France sans la nommer : on accepte si aucun autre pays n'est cité.
const aboutCountry = (iso, t) => mentions(iso, t) || (iso === 'FR' && countriesIn(t).every(x => x === 'FR'));

// =============================================================
// 1. Actus par pays (presse francophone reconnue + presse locale traduite)
// =============================================================
const list = QUICK ? countries.filter(c => ['FR', 'US', 'UA', 'RU', 'CD', 'IR', 'JP', 'BR', 'PS', 'GB', 'SN', 'VN'].includes(c.iso)) : countries;
console.log(`Actualités : ${list.length} pays…`);
const news = {};
const locSources = {}; // médias locaux réellement utilisés, par pays (affichés dans « Nos sources »)
let stats = { fr: 0, loc: 0, rejected: 0, offtopic: 0, translated: 0 };
await pool(list, 4, async (c) => {
  const name = q(c);
  const raw = [
    ...await gnewsFr(name, 3),
    ...await gnewsFr(`${name} (santé OR science OR environnement OR culture OR film OR album OR exposition OR justice OR économie OR entreprise OR élection)`, 7),
    ...await gnewsFr(`${name} (record OR succès OR découverte OR inauguration OR solidarité OR innovation OR sauvetage OR espoir OR "bonne nouvelle")`, 7),
  ];
  const seen = new Set();
  const fr = raw.filter(i => { const k = i.t.toLowerCase().slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; })
    .filter(i => { const ok = isTrusted(i.s); if (!ok) stats.rejected++; return ok; })
    .filter(i => { const ok = aboutCountry(c.iso, i.t); if (!ok) stats.offtopic++; return ok; })
    .sort((a, b) => b.d.localeCompare(a.d))
    .map(i => ({ ...i, ...tag(i.t) }));
  news[c.iso] = { fr: cluster(fr, 45), loc: [], ed: null };
  stats.fr += news[c.iso].fr.length;

  const ed = SRC.editions[c.iso];
  if (ed && c.iso !== 'FR') {
    const [hl, adj] = ed;
    // section « presse locale » : on retire les grands médias internationaux (BBC, CNN…) sauf dans leur propre pays
    const intlOk = (s) => !INTL.test(s) || (c.iso === 'GB' && /bbc|guardian|sky|independent|telegraph|financial times/i.test(s)) || (c.iso === 'US' && !/bbc|guardian|al jazeera|dw|france 24|rfi|euronews/i.test(s));
    const okLocal = (i) => !ADS.test(i.s) && !NOT_PRESS.test(i.s) && intlOk(i.s);
    let loc = (await gnewsEdition(c.iso, hl)).filter(okLocal).slice(0, 20);
    // culture vue par les médias du pays : recherche « pays + film / album / exposition… » dans la langue du pays
    const cw = await cultureWords(hl);
    if (cw) {
      const extra = (await gnewsEditionQuery(c.iso, hl, `${localName(c.iso, hl) ? `"${localName(c.iso, hl)}" ` : ''}(${cw.join(' OR ')})`, 7)).filter(okLocal).filter(i => !loc.some(x => x.t === i.t)).slice(0, 8);
      loc.push(...extra.map(i => ({ ...i, _culture: true })));
    }
    if (loc.length) {
      if (!hl.startsWith('fr')) {
        const tr = await translate(loc.map(i => i.t), hl);
        loc = loc.map((i, k) => tr[k] ? { ...i, o: i.t, t: tr[k] } : i);
      }
      // les articles de la recherche culture ne sont gardés que s'ils sont bien classés « culture »
      const tagged = loc.map(({ _culture, ...i }) => ({ ...i, k: 'loc', ...tag(i.t), _culture })).filter(i => !i._culture || i.g.includes('culture')).map(({ _culture, ...i }) => i);
      news[c.iso].loc = cluster(tagged, 20);
      stats.translated += news[c.iso].loc.filter(i => i.o).length; // seulement les titres traduits réellement affichés
      news[c.iso].ed = `édition ${adj}`;
      const freq = {}; for (const i of loc) freq[i.s] = (freq[i.s] || 0) + 1;
      locSources[c.iso] = Object.entries(freq).sort((a, b) => b[1] - a[1]).map(([s]) => s).slice(0, 8);
      stats.loc += news[c.iso].loc.length;
    }
  }
  process.stdout.write(`${c.iso}(${news[c.iso].fr.length}+${news[c.iso].loc.length}) `);
});
console.log('\n', stats);

// =============================================================
// 2. Flux thématiques mondiaux (pour les thèmes rares) et sports
// =============================================================
console.log('Flux thématiques…');
const THEME_Q = {
  sante: ['santé OR médecine OR hôpital', 'découverte médicale OR traitement OR vaccin'],
  sciences: ['découverte scientifique OR chercheurs OR astronomie', 'intelligence artificielle OR innovation OR espace'],
  environnement: ['climat OR biodiversité OR environnement', 'énergie renouvelable OR pollution OR océans'],
  culture: ['musique OR concert OR album', 'cinéma OR film OR série', 'exposition OR musée OR "art contemporain"', 'théâtre OR littérature OR festival'],
  droit: ['justice OR tribunal OR procès', 'loi OR Conseil constitutionnel OR Cour suprême'],
  politique: ['élection OR gouvernement OR parlement'],
  good: ['"bonne nouvelle" OR solidarité OR sauvetage', 'inauguration OR "première mondiale" OR découverte'],
  eco: ['économie OR croissance OR inflation', 'bourse OR entreprise OR rachat', 'emploi OR industrie OR commerce'],
  geo: ['guerre OR conflit OR frappes', 'diplomatie OR sanctions OR cessez-le-feu'],
  animaux: ['animaux sauvés OR "espèce protégée" OR réintroduction', 'naissance zoo OR "bébé" animal OR refuge animaux', 'espèce menacée population hausse OR biodiversité retour'],
  sport: ['football', 'rugby', 'tennis', '"Formule 1" OR MotoGP', 'basket OR NBA', 'cyclisme', 'équitation OR hippisme OR jumping', '"Jeux olympiques" OR "Coupe du monde"'],
};
const themes = {};
await pool(Object.entries(THEME_Q), 3, async ([th, qs]) => {
  let items = [];
  for (const qq of qs) items.push(...await gnewsFr(qq, th === 'animaux' ? 14 : 3));
  const seen = new Set();
  items = items.filter(i => isTrusted(i.s)).filter(i => { const k = i.t.toLowerCase().slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; })
    .map(i => ({ ...i, ...tag(i.t), iso: countriesIn(i.t) }))
    .filter(i => i.g.includes(th));
  // presse régionale française sans pays cité → France, mais au plus 6 par thème (pour ne pas écraser les autres pays)
  let frRegional = 0;
  for (const i of items) if (!i.iso.length && frRegional < 6 && FR_REGIONAL.some(n => norm(i.s).includes(n))) { i.iso = ['FR']; frRegional++; }
  items.sort((a, b) => b.d.localeCompare(a.d));
  themes[th] = cluster(items, th === 'sport' ? 60 : 30);
  // les articles thématiques qui citent un pays sont ajoutés à ce pays
  for (const it of themes[th]) for (const iso of it.iso) {
    const n = news[iso]; if (!n) continue;
    if (!n.fr.some(x => x.t === it.t)) n.fr.push({ ...it, iso: undefined });
  }
});
for (const n of Object.values(news)) n.fr.sort((a, b) => b.d.localeCompare(a.d));

// =============================================================
// 3. Classements de foot (ESPN)
// =============================================================
const LEAGUES = {
  FR: ['fra.1', 'Ligue 1'], GB: ['eng.1', 'Premier League'], ES: ['esp.1', 'LaLiga'], DE: ['ger.1', 'Bundesliga'],
  IT: ['ita.1', 'Serie A'], PT: ['por.1', 'Liga Portugal'], NL: ['ned.1', 'Eredivisie'], BE: ['bel.1', 'Pro League'],
  TR: ['tur.1', 'Süper Lig'], SA: ['ksa.1', 'Saudi Pro League'], US: ['usa.1', 'MLS'], MX: ['mex.1', 'Liga MX'],
  BR: ['bra.1', 'Brasileirão'], AR: ['arg.1', 'Liga Profesional'], JP: ['jpn.1', 'J1 League'], AU: ['aus.1', 'A-League'],
  AT: ['aut.1', 'Bundesliga autrichienne'], DK: ['den.1', 'Superliga'], GR: ['gre.1', 'Super League'], SE: ['swe.1', 'Allsvenskan'],
  NO: ['nor.1', 'Eliteserien'], RU: ['rus.1', 'Premier Liga'], CN: ['chn.1', 'Super League chinoise'], ZA: ['rsa.1', 'Premiership'],
  NG: ['nga.1', 'NPFL'], UY: ['uru.1', 'Primera División'], PE: ['per.1', 'Liga 1'], CL: ['chi.1', 'Primera División'], PY: ['par.1', 'Primera División'],
};
// ---------- Placer les clubs du top 3 sur leur ville ----------
// Ville connue pour les clubs dont le nom ne contient pas la ville ; sinon on la déduit du nom.
// Localisation via OpenStreetMap (Nominatim, gratuit), mémorisée dans data/clubs-geo.json (une seule recherche par club).
const CLUB_CITY = {
  'paris saint-germain': 'Paris', 'paris fc': 'Paris', 'inter': 'Milan', 'ac milan': 'Milan', 'juventus': 'Turin', 'torino': 'Turin', 'napoli': 'Naples', 'roma': 'Rome', 'lazio': 'Rome',
  'fiorentina': 'Florence', 'atalanta': 'Bergamo', 'bologna': 'Bologna', 'bayern': 'Munich', 'manchester': 'Manchester', 'arsenal': 'London', 'chelsea': 'London', 'tottenham': 'London',
  'west ham': 'London', 'fulham': 'London', 'crystal palace': 'London', 'brentford': 'London', 'aston villa': 'Birmingham', 'wolverhampton': 'Wolverhampton', 'nottingham': 'Nottingham',
  'everton': 'Liverpool', 'real sociedad': 'San Sebastián', 'athletic club': 'Bilbao', 'real betis': 'Seville', 'sevilla': 'Seville', 'atlético': 'Madrid', 'atletico': 'Madrid', 'real madrid': 'Madrid',
  'barcelona': 'Barcelona', 'espanyol': 'Barcelona', 'benfica': 'Lisbon', 'sporting': 'Lisbon', 'psv': 'Eindhoven', 'ajax': 'Amsterdam', 'feyenoord': 'Rotterdam', 'az': 'Alkmaar',
  'galatasaray': 'Istanbul', 'fenerbahce': 'Istanbul', 'besiktas': 'Istanbul', 'al hilal': 'Riyadh', 'al nassr': 'Riyadh', 'al ittihad': 'Jeddah', 'al ahli': 'Jeddah',
  'celtic': 'Glasgow', 'rangers': 'Glasgow', 'flamengo': 'Rio de Janeiro', 'fluminense': 'Rio de Janeiro', 'botafogo': 'Rio de Janeiro', 'vasco': 'Rio de Janeiro',
  'palmeiras': 'São Paulo', 'corinthians': 'São Paulo', 'boca juniors': 'Buenos Aires', 'river plate': 'Buenos Aires', 'olympique lyonnais': 'Lyon', 'lyon': 'Lyon', 'marseille': 'Marseille',
  'lille': 'Lille', 'lens': 'Lens', 'rennes': 'Rennes', 'stade rennais': 'Rennes', 'brest': 'Brest', 'monaco': 'Monaco', 'nice': 'Nice', 'union st.-gilloise': 'Brussels', 'anderlecht': 'Brussels',
  'club brugge': 'Bruges', 'rapid': 'Vienna', 'austria wien': 'Vienna', 'panathinaikos': 'Athens', 'aek': 'Athens', 'olympiacos': 'Piraeus', 'paok': 'Thessaloniki', 'bodo': 'Bodø',
  'midtjylland': 'Herning', 'copenhagen': 'Copenhagen', 'zenit': 'Saint Petersburg', 'orlando pirates': 'Johannesburg', 'kaizer chiefs': 'Johannesburg', 'mamelodi': 'Pretoria',
  'colo colo': 'Santiago', 'universidad de chile': 'Santiago', 'olimpia': 'Asunción', 'cerro porteño': 'Asunción', 'liverpool montevideo': 'Montevideo', 'peñarol': 'Montevideo', 'nacional': 'Montevideo',
  'guadalajara': 'Guadalajara', 'chivas': 'Guadalajara', 'américa': 'Mexico City', 'cruz azul': 'Mexico City', 'pumas': 'Mexico City', 'tigres': 'Monterrey',
};
// Coordonnées exactes (stade / ville) pour les clubs que la recherche automatique place mal (homonymes) ou qui jouent
// dans le championnat d'un autre pays (Wellington, Auckland en A-League australienne). Prioritaires sur tout le reste.
const CLUB_COORDS = {
  'internazionale': [45.48, 9.12], 'inter milan': [45.48, 9.12], 'ac milan': [45.48, 9.12], 'inter miami': [25.96, -80.24], 'new england': [42.09, -71.26],
  'trabzonspor': [41.0, 39.72], 'cruzeiro': [-19.92, -43.94], 'atletico mineiro': [-19.92, -43.94], 'gremio': [-30.03, -51.22], 'BR:internacional': [-30.03, -51.22],
  'BR:santos': [-23.96, -46.33], 'sao paulo': [-23.55, -46.63], 'corinthians': [-23.55, -46.47], 'BR:fortaleza': [-3.73, -38.52], 'BR:bahia': [-12.97, -38.5],
  'vasco': [-22.89, -43.23], 'botafogo': [-22.89, -43.29], 'fluminense': [-22.91, -43.23], 'flamengo': [-22.91, -43.23], 'wellington phoenix': [-41.29, 174.78],
  'auckland fc': [-36.85, 174.76], 'salzburg': [47.8, 13.04], 'sirius': [59.86, 17.64], 'hammarby': [59.29, 18.08], 'NO:viking': [58.97, 5.73],
  'shooting stars': [7.38, 3.94], 'sporting cristal': [-12.05, -77.04], 'universitario': [-12.05, -77.04], 'PY:libertad': [-25.28, -57.63],
  'lafc': [34.01, -118.28], 'los angeles fc': [34.01, -118.28], 'la galaxy': [33.86, -118.26], 'US:seattle': [47.6, -122.33], 'US:columbus': [39.96, -83.0],
  'US:cincinnati': [39.1, -84.51], 'US:philadelphia': [39.83, -75.38], 'orlando city': [28.54, -81.39], 'new york city': [40.83, -73.93], 'red bull new york': [40.74, -74.15],
  'chicago fire': [41.88, -87.63], 'atlanta united': [33.75, -84.4], 'toronto fc': [43.63, -79.42], 'cf montreal': [45.56, -73.55], 'CA:vancouver': [49.28, -123.11],
  'US:charlotte': [35.23, -80.84], 'd.c. united': [38.87, -77.01], 'dc united': [38.87, -77.01], 'US:minnesota': [44.95, -93.17], 'sporting kansas': [39.12, -94.82],
  'real salt lake': [40.58, -111.89], 'US:portland': [45.52, -122.69], 'austin fc': [30.39, -97.72], 'houston dynamo': [29.75, -95.35], 'fc dallas': [33.15, -96.84],
  'colorado rapids': [39.81, -104.89], 'US:san jose': [37.35, -121.92], 'st. louis': [38.63, -90.21], 'US:san diego': [32.78, -117.12], 'US:nashville': [36.13, -86.77],
  'rb leipzig': [51.35, 12.35], 'bayer leverkusen': [51.04, 7.0], 'eintracht frankfurt': [50.07, 8.65], 'vfb stuttgart': [48.79, 9.23],
  'red star belgrade': [44.78, 20.46], 'shakhtar': [47.82, 37.8], 'dynamo kyiv': [50.43, 30.52],
};
const CLUB_WORDS =/\b(fc|cf|ac|as|sc|afc|cd|sd|ud|rcd|ca|club|de|del|la|real|stade|olympique|united|city|sporting|racing|rc|ogc|losc|sv|vfb|vfl|tsg|borussia|bayer|eintracht|1\.|fk|nk|if|bk|sk|aik|town|rovers|athletic|deportivo|hotspur|wanderers|albion|calcio|ss|us|esporte|clube|atletico|atlético|cr|cs)\b/gi;
async function placeClubs(fb) {
  const file = ROOT + 'data/clubs-geo.json';
  let cache = {};
  try { cache = J('data/clubs-geo.json'); } catch { }
  let asked = 0;
  for (const [iso, lg] of Object.entries(fb)) {
    for (const row of lg.rows.slice(0, 3)) {
      const key = iso + '|' + (row.full || row.team);
      const nn = ' ' + norm(row.full || row.team).replace(/[^a-z0-9. ]/g, ' ') + ' ';
      const exact = Object.entries(CLUB_COORDS).find(([k]) => { const [c, name] = k.includes(':') ? k.split(':') : [null, k]; return (!c || c === iso) && nn.includes(' ' + name + ' '); });
      if (exact) cache[key] = exact[1]; // coordonnées exactes connues : prioritaires
      if (!(key in cache) && asked < 200) {
        const n = norm(row.full || row.team);
        const known = Object.entries(CLUB_CITY).find(([k]) => (' ' + n + ' ').includes(' ' + norm(k) + ' '));
        const guess = (row.full || row.team).replace(CLUB_WORDS, ' ').replace(/\s+/g, ' ').trim();
        const tries = [known?.[1], guess, guess.split(' ')[0]].filter((v, i, a) => v && a.indexOf(v) === i);
        cache[key] = null;
        for (const t of tries) {
          await sleep(1100); asked++; // règle d'usage de Nominatim : 1 requête par seconde
          try {
            const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=${iso.toLowerCase()}&q=${encodeURIComponent(t)}`, { headers: { 'User-Agent': 'OrbiMVP/2.0 (projet etudiant, github.com/actuglobe/orbi)' }, signal: AbortSignal.timeout(10000) });
            const j = await r.json();
            if (j[0]) { cache[key] = [Math.round(+j[0].lat * 100) / 100, Math.round(+j[0].lon * 100) / 100]; break; }
          } catch { }
        }
      }
      if (cache[key]) [row.lat, row.lng] = cache[key];
    }
  }
  writeFileSync(file, JSON.stringify(cache, null, 1));
  console.log(`Clubs placés : ${Object.values(cache).filter(Boolean).length}/${Object.keys(cache).length} (${asked} recherches)`);
}

console.log('Classements de foot…');
const football = {};
await pool(Object.entries(LEAGUES), 4, async ([iso, [code, label]]) => {
  const txt = await get(`https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`);
  if (!txt) return;
  try {
    const ch = JSON.parse(txt).children?.[0];
    const rows = (ch?.standings?.entries || []).map(e => {
      const st = Object.fromEntries((e.stats || []).map(s => [s.name, s.displayValue]));
      return { r: +st.rank || 0, team: e.team.shortDisplayName || e.team.displayName, full: e.team.displayName, logo: e.team.logos?.[0]?.href || '', pj: st.gamesPlayed, v: st.wins, n: st.ties, d: st.losses, diff: st.pointDifferential, pts: st.points };
    }).sort((a, b) => (a.r || 99) - (b.r || 99));
    if (rows.length) football[iso] = { league: label, group: /Conference|Group/.test(ch.name || '') ? ch.name : null, rows };
  } catch { }
});
await placeClubs(football);

// =============================================================
// 4. Actus des zones de tension et des rachats (médias reconnus uniquement)
// =============================================================
console.log('Zones de tension & rachats…');
const zoneNews = {}, dealNews = {};
await pool(geopolitics.zones, 3, async (z) => { zoneNews[z.id] = cluster((await gnewsFr(z.query, 7)).filter(i => isTrusted(i.s)), 6); });
await pool(deals.deals, 3, async (d) => { if (d.query) dealNews[d.id] = cluster((await gnewsFr(d.query, 30)).filter(i => isTrusted(i.s)), 4); });

// =============================================================
// 5. Écriture des fichiers
// =============================================================
mkdirSync(ROOT + 'data/news', { recursive: true });
if (!QUICK) for (const f of readdirSync(ROOT + 'data/news')) unlinkSync(ROOT + 'data/news/' + f);
const counts = {};
const THEME_IDS = [...Object.keys(TH), 'sport', 'good'];
for (const [iso, v] of Object.entries(news)) {
  writeFileSync(ROOT + `data/news/${iso}.json`, JSON.stringify(v));
  const all = [...v.fr, ...v.loc];
  const th = {};
  for (const t of THEME_IDS) { const k = all.filter(i => i.g.includes(t)).length; if (k) th[t] = k; }
  const n = all.length || 1;
  const mood = Math.round(((all.filter(i => i.g.includes('good')).length - all.filter(i => i.b).length) / n) * 100) / 100;
  counts[iso] = { n: all.length, fr: v.fr.length, loc: v.loc.length, th, mood, top: (v.fr[0] || v.loc[0])?.t || '', topGood: all.find(i => i.g.includes('good'))?.t || '' };
}
const out = { updatedAt: new Date().toISOString(), counts, themes, football, zoneNews, dealNews, stats, locSources };
writeFileSync(ROOT + 'data/daily.json', JSON.stringify(out));
console.log(`OK : ${stats.fr} articles de médias reconnus, ${stats.loc} de presse locale (${stats.translated} traduits), ${stats.rejected} écartés · ${Object.keys(football).length} championnats`);
