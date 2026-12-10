/* Global Vision Health · Milestone 6
   One argument, seven questions, one action:
   326 million people can't see clearly at a distance; 4 in 10 just need glasses; many don't have them;
   it's rising among young people; so test your own distance vision with Clearsight. */
(function(){
  "use strict";
  const CLEARSIGHT_URL = "https://wrahool007.github.io/clearsight/";   /* the live Clearsight test; empty = point visitors to the showcase station */
  const DEFAULT_COUNTRY = "CAN";   /* the showcase is in Vancouver, so the story opens on Canada */

  const $ = id => document.getElementById(id);
  const css = getComputedStyle(document.documentElement), tok = n => css.getPropertyValue(n).trim();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fail = m => { const l = $("loading"); l.textContent = m; l.hidden = false; };
  if(!window.GVH){ fail("The data file (data/gvh-data.js) did not load."); return; }

  /* ---------- data and formatting ---------- */
  const G = window.GVH, ALL = G.countries, TW = G.thesis_world, HOLDEN = G.holden_regions, EREC = G.erec_super_regions;
  const byIso = new Map(ALL.map(c => [c.iso3, c])), byM49 = new Map(ALL.map(c => [c.m49, c]));
  const SHORT = {"United States of America":"United States","Iran (Islamic Republic of)":"Iran","Republic of Korea":"South Korea","Democratic People's Republic of Korea":"North Korea",
    "United Republic of Tanzania":"Tanzania","Russian Federation":"Russia","Bolivia (Plurinational State of)":"Bolivia","Venezuela (Bolivarian Republic of)":"Venezuela",
    "Lao People's Democratic Republic":"Laos","Micronesia (Federated States of)":"Micronesia","Republic of Moldova":"Moldova","Syrian Arab Republic":"Syria","Viet Nam":"Vietnam",
    "Democratic Republic of the Congo":"DR Congo","Saint Vincent and the Grenadines":"St Vincent and the Grenadines"};
  const name = c => SHORT[c.country] || c.country;
  const supTiny = s => ({"High-income":"High income","Central Europe, Eastern Europe, and Central Asia":"C. Europe, C. Asia","Latin America and Caribbean":"Latin America",
    "North Africa and Middle East":"N. Africa, Mid. East","South Asia":"South Asia","Southeast Asia, East Asia, and Oceania":"E. & SE Asia","Sub-Saharan Africa":"Sub-Saharan Afr."}[s] || s);
  const supShort = s => s.replace("Central Europe, Eastern Europe, and Central Asia","Central Europe and Central Asia").replace("Southeast Asia, East Asia, and Oceania","East and Southeast Asia, Oceania");
  const fmt = (v, d=0) => v == null || Number.isNaN(v) ? "no data" : v.toLocaleString("en-CA", {maximumFractionDigits:d, minimumFractionDigits:0});
  const people = v => v == null ? "no data" : v >= 1e9 ? fmt(v/1e9, 2) + " billion" : v >= 1e6 ? fmt(v/1e6, v >= 1e8 ? 0 : 1) + " million" : fmt(Math.round(v));
  const ordinal = n => n + (["th","st","nd","rd"][(n % 100 - 20) % 10] || ["th","st","nd","rd"][n % 100] || "th");
  const GP2000 = G.global_myopia_projection[0], K2000 = (GP2000.people_billions * 1e9) / d3.sum(ALL, c => (c.myopia[2000] / 100) * c.population_2023);   /* scaled so the countries add up to the global 2000 figure */
  const popAt = (c, y) => { const p0 = c.population_2023 * K2000, p1 = c.population_2023, p2 = c.population_2050;
    if(y <= 2023) return Math.exp(Math.log(p0) + (y - 2000) / 23 * (Math.log(p1) - Math.log(p0)));
    return Math.exp(Math.log(p1) + (y - 2023) / 27 * (Math.log(p2) - Math.log(p1))); };
  const erecOf = (c, y) => y === 2030 ? (c.erec_2030_both ?? EREC[c.gbd_super_region][0]) : (c.erec_2023_both ?? c.erec_2023_super_both);
  const erecRegional = c => c.erec_2023_both == null;
  const buildCOL = () => ({ocean:tok("--ocean"), edge:tok("--ocean-edge"), grat:tok("--grat"), nodata:tok("--nodata"), nodata2:tok("--nodata-2"), line:tok("--land-line"), select:tok("--select"),
    quiet:tok("--land-quiet"), dot:tok("--dot"), dotNow:tok("--dot-now"), dotProj:tok("--dot-proj"), ink:tok("--ink"), ink2:tok("--ink-2"), grid:tok("--chart-grid"), refr:tok("--c-refraction"), other:tok("--c-other"), othercause:tok("--c-othercause"), gap:tok("--c-gap"),
    country:tok("--c-country"), region:tok("--c-region"), world:tok("--c-world"), context:tok("--c-context"), accent:tok("--accent"), deep:tok("--accent-deep"), oceanHi:tok("--ocean-hi"), glow:tok("--glow")});
  let COL = buildCOL();
  const buildRAMP = () => [1,2,3,4,5].map(i => tok("--d" + i));
  let RAMP = buildRAMP();   /* ColorBrewer YlGnBu: colour-blind safe, darker = bigger problem */

  /* ---------- the four lenses on the globe ---------- */
  const LENS = {
    distance:{label:"Distance vision loss", years:[2023], v:c => c.distance_loss_asr_2023, f:v => fmt(v / 1000, 1) + "%", unit:"share of each country’s people with moderate-to-severe distance vision loss or blindness (adjusted for age, so countries with older populations compare fairly; it is not a count of people)",
      tip:c => `${people(c.distance_loss_n_2023)} people, about 1 in ${c.one_in_x_distance_2023}`, n:c => c.distance_loss_n_2023, who:"people who can’t see clearly at a distance"},
    glasses:{label:"Uncorrected refractive error", years:[2023], v:c => c.refraction_share_of_distance_pct, f:v => fmt(v) + "%", unit:"share of distance vision loss that is uncorrected refractive error",
      tip:c => `${people(c.refraction_distance_n_2023)} people who just need glasses`, n:c => c.refraction_distance_n_2023, who:"people who just need glasses"},
    gap:{label:"Without correct glasses", years:[2023, 2030], v:(c,y) => 100 - erecOf(c, y), f:v => fmt(v) + "%", unit:"adults 50+ who need distance glasses but don’t have working ones",
      tip:(c,y) => `${fmt(erecOf(c,y))}% have working glasses${erecRegional(c) ? " (regional estimate)" : ""}`, note:"2030 is projected"},
    myopia:{label:"Myopia (short-sightedness)", years:[2000, 2010, 2020, 2030, 2040, 2050], v:(c,y) => c.myopia[y], f:v => fmt(v) + "%", unit:"share of people who are short-sighted, by GBD region (regional estimate)",
      tip:(c,y) => `${fmt(c.myopia[y])}% in ${c.gbd_region}`, n:(c,y) => c.myopia[y] / 100 * popAt(c, y),
      who:"short-sighted people", note:"2050 is projected"}
  };
  const S = {m:"distance", y:2023, focus:DEFAULT_COUNTRY, hover:null, spin:!reduce, flat:matchMedia("(max-width:560px)").matches, dots:false, k:1, rot:[100, -25, 0],
    region:"all", income:"all"};
  const L = () => LENS[S.m], val = c => c ? L().v(c, S.y) : null;
  const passes = c => (S.region === "all" || c.gbd_super_region === S.region) && (S.income === "all" || c.income_group === S.income);
  const canDots = () => !!L().n && L().n(ALL[0], S.y) != null, dotsOn = () => S.dots && canDots();

  /* five classes at round numbers (quintiles, two significant figures) */
  let scale = d3.scaleThreshold();
  const nice = v => { if(v <= 0) return 0; const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
  function buildScale(){
    const vals = ALL.flatMap(c => L().years.map(y => L().v(c, y))).filter(v => v != null).sort(d3.ascending);
    let br = [.2, .4, .6, .8].map(q => nice(d3.quantileSorted(vals, q))); br = br.filter((b, i) => !i || b > br[i - 1]);
    scale = d3.scaleThreshold().domain(br).range(RAMP.slice(0, br.length + 1));
  }

  /* ================= the globe ================= */
  const canvas = $("globe"), ctx = canvas.getContext("2d");
  const ortho = d3.geoOrthographic().clipAngle(90), flat = d3.geoNaturalEarth1(), proj = () => S.flat ? flat : ortho;
  const path = d3.geoPath(null, ctx), grat = d3.geoGraticule10();
  let W = 0, H = 0, features = [];
  const hatch = (() => { const c = document.createElement("canvas"); c.width = c.height = 8; const g = c.getContext("2d");
    g.fillStyle = COL.nodata2; g.fillRect(0, 0, 8, 8); g.strokeStyle = COL.nodata; g.lineWidth = 3; g.beginPath(); g.moveTo(-2, 10); g.lineTo(10, -2); g.stroke();
    return x => x.createPattern(c, "repeat"); })();
  function resize(){ const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); fit(); draw(); }
  /* one centre for the globe and its glow, so the shadow always lines up with the sphere; the globe is sized to leave room around it */
  let GCX = 0;
  function fit(){
    /* the globe sits a little left of the middle of the free space, and is as large as that space allows */
    const cr = canvas.getBoundingClientRect(), lc = document.querySelector(".hero-left"), sp = document.querySelector(".side-panel");
    const freeL = lc ? lc.getBoundingClientRect().right : cr.left, freeR = sp && sp.offsetParent ? sp.getBoundingClientRect().left : cr.right;
    /* on tablets and phones the panels stack, so the globe is centred and as large as its box allows */
    const stacked = innerWidth <= 1100;
    const cx = stacked ? cr.width / 2 : (freeL + freeR) / 2 - 22;
    GCX = S.flat ? W / 2 : cx - (stacked ? 0 : cr.left);
    let R = Math.min(H / 2 - 10, W / 2 - 10, 2000);
    if(!S.flat && !stacked) R = Math.max(120, Math.min(R, freeR - cx - 10, cx - freeL - 10));
    if(!S.flat && stacked) R = Math.max(120, R);
    ortho.scale(R * S.k).translate([GCX, H / 2]).rotate(S.rot);
    const padR = W > 900 ? 300 : 8;
    flat.fitExtent([[24, 24], [W - padR, H - 24]], {type:"Sphere"}); flat.scale(flat.scale() * S.k); }
  const pool = new Map();
  function pointsFor(f, n){ let pts = pool.get(f); if(!pts){ pts = []; pool.set(f, pts); } if(pts.length >= n) return pts;
    let [[x0, y0], [x1, y1]] = d3.geoBounds(f); if(x1 < x0) x1 += 360; const rnd = d3.randomLcg((+f.data.m49 || 1) * 7919 + pts.length); let tries = 0;
    while(pts.length < n && tries < n * 400){ tries++; let lon = x0 + rnd() * (x1 - x0); const lat = y0 + rnd() * (y1 - y0); if(lon > 180) lon -= 360; if(d3.geoContains(f, [lon, lat])) pts.push([lon, lat]); }
    while(pts.length < n) pts.push(d3.geoCentroid(f)); return pts; }
  const dotUnit = () => d3.sum(ALL, c => L().n(c, S.y) || 0) >= 1e8 ? 1e6 : 1e5, unitText = () => dotUnit() === 1e6 ? "1 million" : "100,000";
  function draw(){
    if(!W || !H || H < 40 || !features.length) return;   /* wait until the globe box has its real size */
    path.projection(proj()); ctx.clearRect(0, 0, W, H);
    const Rr = ortho.scale(), cx = GCX, cy = H / 2;
    if(!S.flat){ const gr = Math.min(Rr * 1.12, H / 2 - 1, W / 2 - 1); const gl = ctx.createRadialGradient(cx, cy, Rr * .94, cx, cy, gr); gl.addColorStop(0, COL.glow); gl.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx, cy, gr, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); path({type:"Sphere"});
    if(S.flat) ctx.fillStyle = COL.ocean; else { const sg = ctx.createRadialGradient(cx - Rr * .36, cy - Rr * .4, Rr * .05, cx, cy, Rr); sg.addColorStop(0, COL.oceanHi); sg.addColorStop(1, COL.ocean); ctx.fillStyle = sg; }
    ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = COL.edge; ctx.stroke();
    ctx.beginPath(); path(grat); ctx.lineWidth = .6; ctx.strokeStyle = COL.grat; ctx.stroke();
    const on = dotsOn(), unit = on ? dotUnit() : 0;
    for(const f of features){
      const c = f.data, v = val(c); ctx.globalAlpha = c && !passes(c) ? .22 : 1;
      ctx.beginPath(); path(f); ctx.fillStyle = on ? (c ? COL.quiet : hatch(ctx)) : v == null ? hatch(ctx) : scale(v); ctx.fill();
      ctx.lineWidth = .4; ctx.strokeStyle = COL.line; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if(on){ const pr = proj(), centre = [-S.rot[0], -S.rot[1]], r = Math.max(1.2, Math.min(3, 1.3 * Math.sqrt(S.k)));
      const myo = S.m === "myopia";
      ctx.fillStyle = COL.dot; ctx.globalAlpha = .82;
      for(const f of features){ if(!f.data || !passes(f.data)) continue; const cnt = L().n(f.data, S.y); if(cnt == null) continue; const n = Math.round(cnt / unit); if(!n) continue;
        const n00 = myo ? Math.min(n, Math.round((L().n(f.data, 2000) || 0) / unit)) : n;   /* people already counted in 2000: teal */
        const n20 = myo ? Math.max(n00, Math.min(n, Math.round((L().n(f.data, 2020) || 0) / unit))) : n;   /* added 2000 to 2020: 2020 colour from 2020 onwards */
        const pts = pointsFor(f, n); for(let i = 0; i < n; i++){ const p = pts[i]; if(!S.flat && d3.geoDistance(p, centre) > Math.PI / 2) continue; const xy = pr(p); if(!xy) continue;
          ctx.fillStyle = !myo || i < n20 ? COL.dot : (S.y >= 2030 ? COL.dotProj : COL.dot);   /* base colour up to 2020; dots added after 2020 are dark red from 2030 */
          ctx.beginPath(); ctx.arc(xy[0], xy[1], r, 0, 2 * Math.PI); ctx.fill(); } }
      ctx.globalAlpha = 1; }
    for(const [iso, w, colr] of [[S.hover, 1.5, COL.ink2], [S.focus, 2.5, COL.select]]){ const f = iso && features.find(x => x.data && x.data.iso3 === iso); if(!f) continue;
      ctx.beginPath(); path(f); ctx.lineWidth = w; ctx.strokeStyle = colr; ctx.stroke(); }
  }
  if(window.d3 && window.topojson){
    fetch("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json").then(r => { if(!r.ok) throw new Error(r.status); return r.json(); }).then(topo => {
      features = topojson.feature(topo, topo.objects.countries).features.filter(f => f.id !== "010"); features.forEach(f => f.data = byM49.get(String(f.id)) || null);
      $("loading").hidden = true; new ResizeObserver(resize).observe(canvas); resize(); turnTo(byIso.get(S.focus)); prewarm();
    }).catch(e => fail("The map could not load (" + e.message + "). It comes from the internet; the questions below still work."));
  } else fail("D3 did not load from its CDN; the questions below still work.");
  let last = null, dragging = false, tweening = false; const spinFrom = performance.now();   /* the globe spins from the moment the page loads */
  if(window.d3){
    d3.timer(t => { if(S.spin && !S.flat && !dragging && !tweening && last != null && performance.now() > spinFrom){ S.rot[0] += (t - last) * .008; ortho.rotate(S.rot); draw(); } last = t; });
    d3.select(canvas).call(d3.drag().on("start", () => dragging = true).on("end", () => dragging = false)
      .on("drag", e => { if(S.flat) return; const s = 75 / ortho.scale(); S.rot[0] += e.dx * s * 2; S.rot[1] = Math.max(-80, Math.min(80, S.rot[1] - e.dy * s * 2)); ortho.rotate(S.rot); draw(); }));
  }
  canvas.addEventListener("wheel", e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if(S.flat || Math.hypot(x - GCX, y - H / 2) > ortho.scale()) return;   /* outside the globe: leave the wheel to the page */
    e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, {passive:false});
  function zoomBy(f){ S.k = Math.max(.8, Math.min(6, S.k * f)); fit(); draw(); }
  canvas.addEventListener("keydown", e => { const st = 10 / S.k, m = {ArrowLeft:[st,0], ArrowRight:[-st,0], ArrowUp:[0,-st], ArrowDown:[0,st]};
    if(m[e.key] && !S.flat){ e.preventDefault(); S.rot[0] += m[e.key][0]; S.rot[1] = Math.max(-80, Math.min(80, S.rot[1] + m[e.key][1])); ortho.rotate(S.rot); draw(); }
    else if(e.key === "+" || e.key === "=") zoomBy(1.2); else if(e.key === "-") zoomBy(1 / 1.2);
    else if(e.key === "Enter"){ const f = hit([W / 2, H / 2]); if(f && f.data) select(f.data.iso3); } });
  function hit(pt){ const ll = proj().invert(pt); if(!ll || (!S.flat && d3.geoDistance(ll, [-S.rot[0], -S.rot[1]]) > Math.PI / 2)) return null; return features.find(f => d3.geoContains(f, ll)) || null; }
  let raf = 0, downAt = null;
  canvas.addEventListener("mousemove", e => { if(dragging) return; const r = canvas.getBoundingClientRect(), pt = [e.clientX - r.left, e.clientY - r.top];
    cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const f = hit(pt), iso = f && f.data ? f.data.iso3 : null; if(iso !== S.hover){ S.hover = iso; draw(); }
      const t = $("tip"); if(!f || !f.data){ t.hidden = true; return; } const c = f.data;
      t.innerHTML = `<b>${name(c)}</b>${L().label}: ${L().f(val(c))}<br>${L().tip(c, S.y)}`; t.hidden = false;
      t.style.left = Math.min(pt[0] + 14, W - 250) + "px"; t.style.top = Math.max(6, pt[1] - 64) + "px"; }); });
  canvas.addEventListener("mouseleave", () => { $("tip").hidden = true; S.hover = null; draw(); });
  canvas.addEventListener("pointerdown", e => downAt = [e.clientX, e.clientY]);
  canvas.addEventListener("click", e => { if(downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return; const r = canvas.getBoundingClientRect();
    const f = hit([e.clientX - r.left, e.clientY - r.top]); if(f && f.data) select(f.data.iso3); });
  function turnTo(c){ const f = c && features.find(x => x.data === c); if(!f || S.flat) return; const [lon, lat] = d3.geoCentroid(f), to = [-lon, -Math.max(-60, Math.min(60, lat)), 0];
    if(reduce){ S.rot = to; ortho.rotate(S.rot); draw(); return; } const i = d3.interpolate(S.rot.slice(), to); tweening = true;
    d3.transition().duration(900).ease(d3.easeCubicInOut).tween("r", () => t => { S.rot = i(t); ortho.rotate(S.rot); draw(); }).on("end interrupt", () => tweening = false); }

  /* ================= controls ================= */
  const sorted = [...ALL].sort((a, b) => name(a).localeCompare(name(b)));
  function fillCountryList(){ $("countryList").innerHTML = sorted.filter(passes).map(c => `<option value="${name(c)}"></option>`).join(""); }
  [...new Set(ALL.map(c => c.gbd_super_region))].sort().forEach(r => $("fRegion").insertAdjacentHTML("beforeend", `<option value="${r}">${supShort(r)}</option>`));
  $("iCountry").innerHTML = sorted.map(c => `<option value="${c.iso3}">${name(c)}</option>`).join("");
  const find = q => { q = q.trim().toLowerCase(); if(!q) return null; return ALL.find(c => name(c).toLowerCase() === q || c.country.toLowerCase() === q) || ALL.find(c => name(c).toLowerCase().startsWith(q)) || null; };
  $("search").addEventListener("change", e => { const c = find(e.target.value); if(c){ $("searchMsg").textContent = ""; select(c.iso3); } else if(e.target.value.trim()) $("searchMsg").textContent = "No country by that name. Try another spelling."; });
  $("fRegion").addEventListener("change", e => { S.region = e.target.value; fillCountryList(); draw(); });
  document.querySelectorAll('input[name="m"]').forEach(i => i.addEventListener("change", () => { S.m = i.value; if(!L().years.includes(S.y)) S.y = S.m === "myopia" ? 2020 : L().years[0]; renderLens(); }));
  $("time").addEventListener("change", e => { if(e.target.name === "y"){ S.y = +e.target.value; renderLens(); } });
  $("dots").addEventListener("click", () => { S.dots = !S.dots; renderLens(); });
  $("spin").addEventListener("click", () => { S.spin = !S.spin; syncButtons(); });
  $("flat").addEventListener("click", () => { S.flat = !S.flat; S.k = 1; fit(); syncButtons(); draw(); });
  let csReturn = null;
  const openCS = () => { csReturn = document.activeElement; $("csModal").hidden = false; $("csGo").focus(); }, closeCS = () => { $("csModal").hidden = true; if(csReturn) csReturn.focus(); };
  document.addEventListener("click", e => { if(e.target.closest("[data-clearsight]")) openCS(); });
  $("csClose").addEventListener("click", closeCS); $("csModal").addEventListener("click", e => { if(e.target.id === "csModal") closeCS(); });
  if(CLEARSIGHT_URL){ $("csGo").href = CLEARSIGHT_URL; $("csGo").target = "_blank"; $("csGo").rel = "noopener"; }
  else $("csGo").addEventListener("click", e => { e.preventDefault(); $("csWhere").textContent = "At the showcase, the Clearsight station is right beside this screen: ask us and we’ll start it for you."; });
  document.addEventListener("keydown", e => { if(e.key === "Escape" && !$("csModal").hidden) closeCS(); });

  /* prepare every country\'s dot positions for every year, a few countries per idle moment */
  function prewarm(){
    const jobs = features.filter(f => f.data).map(f => [f, Math.max(1, ...Object.values(LENS).flatMap(m => m.n ? m.years.map(y => Math.round((m.n(f.data, y) || 0) / 1e6)) : []))]);
    let i = 0; const later = window.requestIdleCallback || (cb => setTimeout(cb, 16));
    const step = () => { const end = Math.min(jobs.length, i + 10); for(; i < end; i++) pointsFor(jobs[i][0], jobs[i][1]); if(i < jobs.length) later(step); };
    step();
  }
  function syncButtons(){
    $("spin").setAttribute("aria-pressed", S.spin && !S.flat); $("spin").textContent = S.spin ? "Pause spin" : "Spin"; $("spin").disabled = S.flat;
    $("flat").setAttribute("aria-pressed", S.flat); $("flat").textContent = S.flat ? "Globe" : "Flat map";
    $("dots").setAttribute("aria-pressed", dotsOn()); $("dots").disabled = !canDots();
    $("dots").title = canDots() ? "" : S.m === "gap" ? "Without correct glasses is a share, not a count of people" : "No population count for 2000";
    canvas.setAttribute("aria-label", dotsOn() ? `Map with one dot for every ${unitText()} ${L().who}` : `Map of ${L().label.toLowerCase()}: ${L().unit}`);
  }
  function renderLens(){
    buildScale();
    $("time").innerHTML = `<legend>Year</legend>` + L().years.map(y => `<label><input type="radio" name="y" value="${y}"${y === S.y ? " checked" : ""}><span>${y}${(S.m === "gap" && y === 2030) ? " (projected)" : (S.m === "myopia" && y === 2000) ? " est." : ""}</span></label>`).join("");
    if(dotsOn()){ const tot = d3.sum(ALL, c => L().n(c, S.y) || 0);
      $("legend").innerHTML = `<h4>${L().label}, ${S.y}</h4><div class="row"><span class="dotkey"></span>1 dot = ${unitText()} people</div>${S.m === "myopia" && S.y >= 2030 ? `<div class="row"><span class="dotkey" style="background:var(--dot-proj)"></span>Added 2020 to ${S.y} (projected)</div>` : ""}<div class="row">${people(tot)} people in all</div><p class="unit">Dots are placed at random inside each country.${S.m === "myopia" ? " Population for 2000 and 2010 to 2040 is estimated." : ""}</p>`; }
    else{ const br = scale.domain(), cols = scale.range();
      $("legend").innerHTML = `<h4>${L().label}</h4><p class="unit">${({distance:"Share of people, age-adjusted", glasses:"Share of that loss glasses would fix", gap:"Share of over-50s without the correct glasses", myopia:"Share of people short-sighted (regional)"})[S.m]}. Darker means a bigger problem.</p>` +
        cols.map((c, i) => { const lo = i ? br[i - 1] : null, hi = i < br.length ? br[i] : null;
          return `<div class="row"><i style="background:${c}"></i>${lo == null ? "under " + L().f(hi) : hi == null ? L().f(lo) + " and over" : L().f(lo) + " to " + L().f(hi)}</div>`; }).join("") +
        `<div class="row"><i class="nd"></i>No data</div>`; }
    syncButtons(); draw();
  }
  function select(iso){ S.focus = iso; S.hl = true; if(S.set && !S.set.includes(iso)){ S.set.unshift(iso); if(S.set.length > MAXSET) S.set.pop(); } syncButtons(); const c = byIso.get(iso); $("search").value = name(c); $("iCountry").value = iso;
    turnTo(c); draw(); drawCard(); if(S.set){ drawSetBar(); drawStory(); drawRadarPick(); drawRadar(); drawScore(); drawWhy(); } insight(); }

  /* ================= country card ================= */
  function drawCard(){
    const c = byIso.get(S.focus); if(!c){ $("card").innerHTML = `<p class="empty">Choose a country on the globe.</p>`; return; }
    const e = erecOf(c, 2023), r = c.refraction_share_of_distance_pct;
    const ranked = ALL.filter(x => x.distance_loss_asr_2023 != null).sort((a, b) => b.distance_loss_asr_2023 - a.distance_loss_asr_2023), rk = ranked.indexOf(c) + 1;
    $("card").innerHTML = `<div><h2 id="cardName">${name(c)}</h2><p class="meta">${c.gbd_region}${c.income_group ? " · " + c.income_group.toLowerCase() : ""}</p></div>
      <div class="hero-fig"><strong>1 in ${c.one_in_x_distance_2023}</strong>people can’t see clearly at a distance: ${people(c.distance_loss_n_2023)} in all</div>
      <p class="rank"><b>${fmt(c.distance_loss_asr_2023 / 1000, 1)}%</b> of people, ranking <b>${ordinal(rk)} of ${ranked.length}</b> countries by share (1st = highest)</p>
      <div class="row"><h3>Uncorrected refractive error</h3><b>${fmt(r)}%</b><p>of distance vision loss here is uncorrected refractive error: ${people(c.refraction_distance_n_2023)} people</p><p class="defn">Refractive errors can often be corrected with appropriately prescribed glasses. This is the share of vision loss that glasses alone would fix.</p><div class="meter"><span style="width:${r}%"></span></div></div>
      <div class="row"><h3>Without correct glasses</h3><b>${fmt(100 - e)}%</b><p>of adults 50+ who need distance glasses don’t have the correct prescription${erecRegional(c) ? " (regional estimate)" : ""}</p><div class="meter meter--gap"><span style="width:${100 - e}%"></span><p class="defn">The share of people who need distance glasses but don’t have the right prescription.</p></div></div>
      <div class="row"><h3>Looking ahead</h3><b>${fmt(c.myopia[2050])}%</b><p>of people in ${c.gbd_region} are projected to be short-sighted by 2050, up from ${fmt(c.myopia[2020])}% in 2020.</p></div>`;
  }

  /* ================= Chart.js: shared custom tooltip ================= */
  const chartOk = !!window.Chart, charts = {};
  if(chartOk){ Chart.defaults.font.family = "Poppins, system-ui, sans-serif"; Chart.defaults.font.size = matchMedia("(max-width:560px)").matches ? 14 : 16;   /* 12 pt labels; 14 px only on phones */ Chart.defaults.color = COL.ink2;
    Chart.defaults.responsive = true; Chart.defaults.maintainAspectRatio = false; Chart.defaults.animation.duration = reduce ? 0 : 1000; Chart.defaults.animation.easing = "easeOutQuart";
    Chart.defaults.transitions.active.animation.duration = reduce ? 0 : 200; }
  /* print and slow loads (Richard): redraw at full size before printing so no chart prints blank */
  window.addEventListener("beforeprint", () => Object.values(charts).forEach(ch => { ch.options.animation = false; ch.resize(); ch.update("none"); }));
  /* External HTML tooltip in the design system: a name, the dimension, the value, a one-line interpretation and the source. */
  function customTip(tipId, build){
    return {enabled:false, external(ctx){
      const el = $(tipId), t = ctx.tooltip; if(!el) return;
      if(t.opacity === 0 || !t.dataPoints || !t.dataPoints.length){ el.hidden = true; return; }
      const b = build(t.dataPoints[0]); if(!b){ el.hidden = true; return; }
      el.innerHTML = `<span class="t-dim">${b.dim}</span><span class="t-name">${b.name}</span><span class="t-val">${b.value}</span>${b.note ? `<span class="t-note">${b.note}</span>` : ""}<span class="t-src">Source: ${b.src}</span>`;
      el.hidden = false; const box = el.parentElement, bw = box.clientWidth, bh = box.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
      let x = t.caretX + 12, y = t.caretY - h / 2; if(x + w > bw - 4) x = t.caretX - w - 12; x = Math.max(4, Math.min(x, bw - w - 4)); y = Math.max(4, Math.min(y, bh - h - 4));
      el.style.left = x + "px"; el.style.top = y + "px"; }};
  }
  const endLabels = {id:"endLabels", afterDatasetsDraw(ch, _, o){ if(!o || !o.on) return; const c = ch.ctx; c.save(); c.font = `500 ${small() ? 14 : 16}px Poppins, sans-serif`;
    ch.data.datasets.forEach((ds, di) => { const meta = ch.getDatasetMeta(di); if(meta.hidden || ds.noLabel) return;
      if(o.on === "bars") meta.data.forEach((el, i) => { const v = ds.data[i]; if(v == null) return; c.fillStyle = COL.ink; c.textBaseline = "middle"; c.textAlign = "left"; c.fillText(o.fmt(v), el.x + 6, el.y); });
      if(o.on === "stack") meta.data.forEach((el, i) => { const v = ds.data[i]; if(v < 10) return; c.fillStyle = ds.labelColors ? ds.labelColors[i] : di === 0 ? "#ffffff" : COL.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(fmt(v) + "%", (el.x + el.base) / 2, el.y); });
      if(o.on === "total" && di === ch.data.datasets.length - 1) meta.data.forEach((el, i) => { const t = d3.sum(ch.data.datasets, d => d.data[i] || 0); c.fillStyle = COL.ink; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(fmt(t), el.x + 6, el.y); });
      if(o.on === "lines" && ds.endLabel){ const el = meta.data[meta.data.length - 1]; if(el){ c.fillStyle = ds.borderColor; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(ds.endLabel, el.x + 8, el.y); } }
    }); c.restore(); }};
  /* Create a chart once; afterwards update its data in place so Chart.js animates the change (Milestone 7, step 3) */
  const mk = (id, cfg) => { if(!chartOk) return; cfg.plugins = [endLabels]; const ch = charts[id];
    if(ch && ch.config.type === cfg.type){
      ch.data.labels = cfg.data.labels;
      cfg.data.datasets.forEach((ds, i) => { if(ch.data.datasets[i]){ const old = ch.data.datasets[i]; Object.keys(old).forEach(k => { if(!(k in ds) && k !== "_meta") delete old[k]; }); Object.assign(old, ds); } else ch.data.datasets.push(ds); });
      ch.data.datasets.length = cfg.data.datasets.length;
      ch.options = cfg.options; ch.update(reduce ? "none" : undefined); return; }
    if(ch) ch.destroy(); charts[id] = new Chart($(id), cfg); };
  const ax = t => ({display:true, text:t, color:COL.ink, font:{size:small() ? 16 : 19, weight:"500"}});   /* 14 pt axis titles */
  const small = () => matchMedia("(max-width:560px)").matches, mid = () => matchMedia("(max-width:900px)").matches;
  /* On phones, long category labels break onto two lines instead of squeezing the bars */
  const wrap = (t, n = 16) => { if(!small() || t.length <= n) return t; const w = t.split(" "), out = [""];
    w.forEach(x => { if((out[out.length - 1] + " " + x).trim().length > n && out[out.length - 1]) out.push(x); else out[out.length - 1] = (out[out.length - 1] + " " + x).trim(); }); return out; };
  const xTicks = () => small() ? {maxTicksLimit:5} : {};

  /* regional aggregates used by questions 5 and 6 */
  const REG = d3.groups(ALL, c => c.gbd_region).map(([r, list]) => { const w = list.filter(c => c.internet_pct != null && c.population_2023);
    return {region:r, internet:d3.sum(w, c => c.internet_pct * c.population_2023) / d3.sum(w, c => c.population_2023), myopia:HOLDEN[r][2]}; });
  const pearson = (xs, ys) => { const mx = d3.mean(xs), my = d3.mean(ys); let a = 0, b = 0, d = 0; xs.forEach((x, i) => { a += (x - mx) * (ys[i] - my); b += (x - mx) ** 2; d += (ys[i] - my) ** 2; }); return a / Math.sqrt(b * d); };
  const R5 = pearson(REG.map(r => r.internet), REG.map(r => r.myopia));
  const SUP = d3.groups(ALL, c => c.gbd_super_region).map(([s, list]) => ({sup:s, today:d3.sum(list, c => c.myopia[2020] / 100 * c.population_2023), y2050:d3.sum(list, c => c.myopia[2050] / 100 * c.population_2050)}))
    .sort((a, b) => b.y2050 - a.y2050);
  const VA = ALL.filter(c => c.school_years_lost_per_year_ure != null).sort((a, b) => b.school_years_lost_per_year_ure - a.school_years_lost_per_year_ure);

  /* ================= Milestone 7: countries in view, dimensions, highlight ================= */
  const DEFAULT_SET = ["CAN", "IND", "NGA", "BRA", "JPN"];
  S.set = DEFAULT_SET.slice(); S.hl = true; S.hidden = new Set();
  const MAXSET = 12;
  const inSet = c => S.set.includes(c.iso3);
  const setCountries = () => S.set.map(i => byIso.get(i)).filter(Boolean);
  const HLc = () => S.hl ? byIso.get(S.focus) : null;                     /* the highlighted country, or none */
  const DIMQ = [["Burden","q1"],["Causes","q2"],["Prescribed glasses","q3"],["Refractive error & myopia","q4"],["Lifestyle","q5"],["Population & ageing","q6"],["Impact","q7"]];
  function drawSetBar(){
    const f = S.focus;
    $("setTags").innerHTML = setCountries().map(c => `<span class="tag${c.iso3 === f && S.hl ? " focus" : ""}">${name(c)}<button type="button" data-rm="${c.iso3}" aria-label="Remove ${name(c)}">×</button></span>`).join("");
    $("vbNote").textContent = `${S.set.length} ${S.set.length === 1 ? "country" : "countries"} in view${S.hl && byIso.get(f) ? ` · ${name(byIso.get(f))} highlighted in amber` : ""} · every chart below shows only these countries.`;
    $("hlToggle").textContent = S.hl ? "Clear highlight" : `Highlight ${name(byIso.get(f))}`; $("hlToggle").setAttribute("aria-pressed", S.hl);
  }
  $("dimChips").innerHTML = DIMQ.map(([d, q]) => `<button type="button" data-q="${q}" aria-pressed="true">${d}</button>`).join("");
  $("dimChips").addEventListener("click", e => { const b = e.target.closest("[data-q]"); if(!b) return; const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", on); $(b.dataset.q).classList.toggle("is-hidden", !on);
    if(on && charts["c" + b.dataset.q.slice(1)]) charts["c" + b.dataset.q.slice(1)].resize(); });
  [...new Set(ALL.map(c => c.gbd_super_region))].sort().forEach(r => $("setRegion").insertAdjacentHTML("beforeend", `<option value="${r}">${supShort(r)}</option>`));
  function setChanged(){ drawSetBar(); drawStory(); drawRadarPick(); drawRadar(); drawScore(); drawWhy(); }
  $("setTags").addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if(!b) return; if(S.set.length <= 1){ $("vbNote").textContent = "Keep at least one country in view."; return; }
    S.set = S.set.filter(i => i !== b.dataset.rm); setChanged(); });
  $("setAdd").addEventListener("change", e => { const c = find(e.target.value); e.target.value = ""; if(!c) return; addToSet([c.iso3]); });
  $("setRegion").addEventListener("change", e => { const r = e.target.value; e.target.value = ""; if(!r) return;
    const list = ALL.filter(c => c.gbd_super_region === r).sort((a, b) => b.population_2023 - a.population_2023).slice(0, 6).map(c => c.iso3); addToSet(list, `Added the ${list.length} most populous countries in ${supShort(r)}.`); });
  function addToSet(list, msg){ list.forEach(i => { if(!S.set.includes(i) && S.set.length < MAXSET) S.set.push(i); }); setChanged(); if(msg) $("vbNote").textContent += " " + msg;
    if(S.set.length >= MAXSET) $("vbNote").textContent += ` Up to ${MAXSET} countries at once, so the charts stay readable.`; }
  $("setReset").addEventListener("click", () => { S.set = [S.focus, ...DEFAULT_SET.filter(i => i !== S.focus)].slice(0, 5); setChanged(); });
  $("hlToggle").addEventListener("click", () => { S.hl = !S.hl; drawSetBar(); drawStory(); drawScore(); draw(); });

  /* colours for a country in the story charts: amber when highlighted, muted grey for the rest while a highlight is on, teal otherwise */
  const tone = (c, strong = COL.region) => { const h = HLc(); return h ? (c === h ? COL.country : COL.context) : strong; };

  /* ================= the seven questions ================= */
  /* Burden heatmap: median country’s share with distance vision loss, by GBD super-region and income group */
  const INC4 = ["High income", "Upper middle income", "Lower middle income", "Low income"], INC4S = ["High", "Upper-mid", "Lower-mid", "Low"];
  function drawBurdenHeat(){
    const el = $("heatBurden"); if(!el) return; el.innerHTML = ""; const w = Math.max(300, el.getBoundingClientRect().width), rowH = 40, left = 200, top = 30;
    const rows = [...new Set(ALL.map(c => c.gbd_super_region))].sort().map(s => ({s, cells: INC4.map(g => { const L = ALL.filter(c => c.gbd_super_region === s && c.income_group === g);
      return {v: L.length ? d3.median(L, c => c.distance_loss_asr_2023 / 1000) : null, n: L.length}; })}));
    const all = rows.flatMap(r => r.cells.map(c => c.v)).filter(v => v != null), lo = d3.min(all), hi = d3.max(all);
    const col = d3.scaleQuantize().domain([lo, hi]).range(RAMP), h = top + rows.length * rowH + 30;
    const svg = d3.select(el).append("svg").attr("width", w).attr("height", h).attr("role", "img").attr("aria-label", "Heatmap of median distance vision loss by region and income group");
    const x = d3.scaleBand().domain(INC4.map((g, i) => i)).range([left, w - 4]).padding(.07);
    svg.selectAll("text.hd").data(INC4S).join("text").attr("x", (d, i) => x(i) + x.bandwidth() / 2).attr("y", 16).attr("text-anchor", "middle").attr("font-size", 11.5).attr("font-weight", 600).attr("fill", COL.ink2).text(d => d);
    const row = svg.selectAll("g.r").data(rows).join("g").attr("transform", (d, i) => `translate(0,${top + i * rowH})`);
    row.append("text").attr("x", left - 10).attr("y", rowH / 2 + 4).attr("text-anchor", "end").attr("font-size", 11.5).attr("fill", COL.ink).text(d => supShort(d.s));
    row.selectAll("rect").data(d => d.cells.map((c, i) => ({...c, i}))).join("rect").attr("x", d => x(d.i)).attr("y", 2).attr("width", x.bandwidth()).attr("height", rowH - 4).attr("rx", 6)
      .attr("fill", d => d.v == null ? COL.nodata : col(d.v)).append("title").text(d => d.v == null ? "No countries in this group" : `${d.n} countries, median ${fmt(d.v)}%`);
    row.selectAll("text.v").data(d => d.cells.map((c, i) => ({...c, i}))).join("text").attr("x", d => x(d.i) + x.bandwidth() / 2).attr("y", rowH / 2 + 4).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 600)
      .attr("fill", d => d.v == null ? COL.ink2 : d3.lab(col(d.v)).l > 62 ? "#0d1f24" : "#ffffff").text(d => d.v == null ? "–" : fmt(d.v) + "%");
    const ly = top + rows.length * rowH + 12;
    svg.append("text").attr("x", left).attr("y", ly + 11).attr("font-size", 11.5).attr("fill", COL.ink2).text("Less");
    RAMP.forEach((c, i) => svg.append("rect").attr("x", left + 40 + i * 34).attr("y", ly).attr("width", 34).attr("height", 12).attr("fill", c));
    svg.append("text").attr("x", left + 40 + RAMP.length * 34 + 8).attr("y", ly + 11).attr("font-size", 11.5).attr("fill", COL.ink2).text("More");
  }

  function drawStory(){ drawBurdenHeat();
    const c = byIso.get(S.focus); if(!c) return; const N = name(c), set = setCountries(), H = HLc();
    $("qFor").innerHTML = `Showing <strong>${set.length} countries in view</strong>${H ? `, with <strong>${N}</strong> highlighted` : ""}. Change them in the bar below, or choose a country on the globe.`;
    const tickFont = labels => ({color:COL.ink, font:ctx => ({weight: H && labels[ctx.index] === name(H) ? "700" : "400", size: small() ? 13 : 15})});

    /* 1 · icon array for the highlighted (or first) country */
    const c1 = H || set[0], N1 = name(c1), per100 = 100 / c1.one_in_x_distance_2023, on = Math.max(1, Math.round(per100)), glassesOn = Math.round(on * c1.refraction_share_of_distance_pct / 100), hall = Math.round(per100 * 2);
    $("ans1").innerHTML = `In ${N1}, about <strong>${fmt(per100, 1)} in every 100 people</strong> can’t see clearly at a distance.`;
    $("t1").textContent = `${N1}: 100 people, ${on} of them can’t see clearly at a distance`;
    const person = cls => `<svg viewBox="0 0 20 40" aria-hidden="true"><circle class="p ${cls}" cx="10" cy="7" r="6"/><path class="p ${cls}" d="M2 40V22a8 8 0 0 1 16 0v18z"/></svg>`;
    $("c1").innerHTML = Array.from({length:100}, (_, i) => person(i < glassesOn ? "on g" : i < on ? "on" : "")).join("");
    $("c1").querySelectorAll(".p.on").forEach(p => p.style.fill = COL.othercause); $("c1").querySelectorAll(".p.g").forEach(p => p.style.fill = COL.refr);
    $("a1").textContent = `Icon array of 100 people in ${N1}. ${on} are filled: ${glassesOn} in dark teal have uncorrected refractive error, ${on - glassesOn} in light teal have another cause; the other ${100 - on} can see clearly at a distance.`;
    $("k1").innerHTML = `<span><i style="background:${COL.refr}"></i>Uncorrected refractive error (${glassesOn})</span><span><i style="background:${COL.othercause}"></i>Another cause (${on - glassesOn})</span><span><i style="background:${tok("--rule-2")}"></i>Sees clearly (${100 - on})</span>`;

    /* 2 · causes: one stacked bar per country in view, plus the world */
    const share = list => d3.sum(list, x => x.refraction_distance_n_2023) / d3.sum(list, x => x.distance_loss_n_2023) * 100;
    const rows2 = [...set.map(x => [name(x), share([x]), x.refraction_distance_n_2023, x]), ["World", share(ALL), TW.refraction_distance_n, null]];
    const full2 = rows2.map(r => !H || r[3] === H || !r[3]);
    $("ans2").innerHTML = `<strong>${fmt(share([c]))}%</strong> of distance vision loss in ${N} is uncorrected refractive error: the eye focuses light in slightly the wrong place, and glasses fix it. Worldwide it’s <strong>${fmt(share(ALL))}%</strong>.`;
    $("t2").textContent = `${H ? N + ": " + fmt(share([c])) + "%" : fmt(share(ALL)) + "% worldwide"} of distance vision loss is uncorrected refractive error`;
    mk("c2", {type:"bar", data:{labels:rows2.map(r => wrap(r[0])), datasets:[
        {label:"Uncorrected refractive error", data:rows2.map(r => +r[1].toFixed(1)), backgroundColor:rows2.map((r, i) => full2[i] ? COL.refr : "rgba(10,92,100,.30)"), labelColors:rows2.map((r, i) => full2[i] ? "#ffffff" : COL.ink), borderWidth:0, barThickness:small() ? 22 : 26},
        {label:"Other causes (cataract, glaucoma and more)", data:rows2.map(r => +(100 - r[1]).toFixed(1)), backgroundColor:rows2.map((r, i) => full2[i] ? COL.other : "rgba(201,214,217,.45)"), borderWidth:0, barThickness:small() ? 22 : 26}]},
      options:{indexAxis:"y", plugins:{legend:{position:"bottom", labels:{color:COL.ink, boxWidth:12}}, endLabels:{on:"stack"},
        tooltip:customTip("tip2", p => ({dim:"Causes of distance vision loss", name:rows2[p.dataIndex][0], value:`${fmt(p.raw)}% ${p.datasetIndex === 0 ? "uncorrected refractive error" : "other causes"}`,
          note:p.datasetIndex === 0 ? `${people(rows2[p.dataIndex][2])} people a pair of glasses would help.` : "Cataract, glaucoma, macular degeneration and other conditions.", src:"GBD 2023 (IHME, 2024)"}))},
        scales:{x:{stacked:true, min:0, max:100, grid:{color:COL.grid}, ticks:{callback:v => v + "%", ...xTicks()}, title:ax(small() ? "Share (%)" : "Share of distance vision loss (%)")},
                y:{stacked:true, grid:{display:false}, ticks:tickFont(rows2.map(r => r[0]))}}}});
    $("a2").textContent = `100% stacked bar for the countries in view. Uncorrected refractive error makes up ${rows2.map(r => `${fmt(r[1])}% in ${r[0]}`).join(", ")}.`;
    $("box2") && null; $("c2").parentElement.style.height = Math.max(250, 80 + rows2.length * 38) + "px";

    /* 3 · access: glasses gap for each country in view, 2023 and projected 2030 */
    const rows3 = [...set.map(x => [name(x), erecOf(x, 2023), erecOf(x, 2030), erecRegional(x), x]), ["World (age-standardized)", EREC.Global[0], null, false, null]];
    const e23 = erecOf(c, 2023);
    $("ans3").innerHTML = `Of adults over 50 in ${N} who need distance glasses, <strong>${fmt(100 - e23)} in every 100</strong> don’t have glasses with the correct prescription.`;
    $("t3").textContent = H ? `${fmt(100 - e23)}% of over-50s in ${N} who need glasses don’t have the correct prescription` : "Share with the correct glasses (%), countries in view";
    mk("c3", {type:"bar", data:{labels:rows3.map(r => wrap(r[0])), datasets:[
        {label:"2023", data:rows3.map(r => r[1]), backgroundColor:rows3.map(r => r[4] ? tone(r[4], COL.context) : COL.world), borderWidth:0, borderRadius:2, barThickness:14},
        {label:"2030 (projected)", data:rows3.map(r => r[2]), backgroundColor:rows3.map(r => !H || r[4] === H ? COL.region : "rgba(12,115,124,.25)"), borderWidth:0, borderRadius:2, barThickness:14}]},
      options:{indexAxis:"y", layout:{padding:{right:52}}, plugins:{legend:{position:"bottom", labels:{color:COL.ink, boxWidth:12}}, endLabels:{on:"bars", fmt:v => fmt(v) + "%"},
        tooltip:customTip("tip3", p => p.raw == null ? null : ({dim:"Prescribed glasses (adults 50+)", name:`${rows3[p.dataIndex][0]}, ${p.dataset.label}`, value:`${fmt(p.raw, 1)}% have working distance glasses`,
          note:`${fmt(100 - p.raw)} in 100 who need them don’t.${rows3[p.dataIndex][3] ? " Regional estimate." : ""}`, src:"Bourne et al. (2025), Lancet Global Health"}))},
        scales:{x:{beginAtZero:true, max:100, grid:{color:COL.grid}, ticks:{callback:v => v + "%", ...xTicks()}, title:ax(small() ? "With working glasses (%)" : "Adults 50+ with working glasses (%)")}, y:{grid:{display:false}, ticks:tickFont(rows3.map(r => r[0]))}}}});
    $("a3").textContent = `Bar chart of effective refractive error coverage for adults 50 and over: ${rows3.map(r => `${r[0]} ${fmt(r[1])}%${r[2] ? ` (${fmt(r[2])}% projected for 2030)` : ""}`).join("; ")}.`;
    $("c3").parentElement.style.height = Math.max(250, 90 + rows3.length * 40) + "px";

    /* 4 · myopia, 2000 to 2050: one line per region of the countries in view, plus the world */
    const yrs = [2000, 2010, 2020, 2030, 2040, 2050], regs = [...new Set(set.map(x => x.gbd_region))].slice(0, 6), reg = c.gbd_region, hr = HOLDEN[reg];
    const lineCols = ["#0c737c", "#2c7fb8", "#41b6c4", "#253494", "#5f9ea6", "#7aa8c7"];
    $("ans4").innerHTML = `Short-sightedness in ${reg} rises from <strong>${fmt(hr[0])}%</strong> of people in 2000 to a projected <strong>${fmt(hr[5])}%</strong> by 2050. The world heads toward <strong>1 in 2</strong>.`;
    $("t4").textContent = H ? `${reg}: myopia from ${fmt(hr[0])}% in 2000 to ${fmt(hr[5])}% by 2050` : "Myopia in the regions of your countries, 2000 to 2050";
    const series = [...regs.map((r, i) => [r, HOLDEN[r], H ? (r === H.gbd_region ? COL.country : "#9fb7bd") : lineCols[i % lineCols.length], H && r === H.gbd_region ? 3.5 : 2, H && r === H.gbd_region ? "Region" : ""]), ["World", HOLDEN.Global, COL.world, 2, "World"]];
    mk("c4", {type:"line", data:{labels:yrs, datasets:series.map(([l, d, colr, w, end]) => ({label:l, data:d, borderColor:colr, backgroundColor:colr, borderWidth:w, pointRadius:3, pointHoverRadius:6, tension:.2, endLabel:end,
        segment:{borderDash:s => s.p0DataIndex >= 2 ? [6, 5] : undefined}}))},
      options:{layout:{padding:{right:small() ? 56 : 70}}, interaction:{mode:"nearest", intersect:false}, plugins:{legend:{display:!H, position:"bottom", labels:{color:COL.ink, boxWidth:12, filter:i => i.text !== "World"}}, endLabels:{on:"lines"},
        tooltip:customTip("tip4", p => ({dim:"Myopia (short-sightedness)", name:`${p.dataset.label}, ${p.label}`, value:`${fmt(p.raw)}% of people are short-sighted`,
          note:p.label > 2020 ? "Projected. About " + (p.raw >= 45 ? "1 in 2" : p.raw >= 30 ? "1 in 3" : "1 in " + Math.round(100 / p.raw)) + " people." : "Estimated from population surveys.", src:"Holden et al. (2016), Ophthalmology"}))},
        scales:{x:{type:"linear", min:2000, max:2050, grid:{color:COL.grid}, ticks:{stepSize:small() ? 25 : 10, callback:v => v}, title:ax("Year (dashed = projected)")},
                y:{beginAtZero:true, max:70, grid:{color:COL.grid}, ticks:{callback:v => v + "%"}, title:ax("People with myopia (%)")}}}});
    $("a4").textContent = `Line chart of myopia, 2000 to 2050, dashed after 2020 because it is projected, for ${regs.join(", ")} and the world.`;

    /* 5 · lifestyle: internet use vs myopia, by region (Richard: a regional pattern, not a cause) */
    const xs = REG.map(r => r.internet), mx = d3.mean(xs), my = d3.mean(REG.map(r => r.myopia)), slope = d3.sum(REG, r => (r.internet - mx) * (r.myopia - my)) / d3.sum(REG, r => (r.internet - mx) ** 2), lo = d3.min(xs), hi = d3.max(xs);
    const setRegs = new Set(set.map(x => x.gbd_region));
    const col5 = r => H ? (r.region === H.gbd_region ? COL.country : setRegs.has(r.region) ? "#8aa3ab" : "#d3dde0") : setRegs.has(r.region) ? COL.region : "#c9d6d9";
    $("ans5").innerHTML = `Myopia is most common in East and Southeast Asia and in high-income regions, and regions where more people are online have more of it (<strong>r = ${R5.toFixed(2)}</strong>). This compares regions, not people, so it can’t show that going online causes myopia; research links myopia to more close-up work and less time outdoors.`;
    $("t5").textContent = `Regions where more people are online have more myopia (r = ${R5.toFixed(2)}, 21 regions)`;
    mk("c5", {type:"scatter", data:{datasets:[
        {label:"Regions", data:REG.map(r => ({x:+r.internet.toFixed(1), y:r.myopia, region:r.region})), backgroundColor:REG.map(col5),
         pointRadius:REG.map(r => setRegs.has(r.region) ? 8 : 5), pointHoverRadius:10, borderWidth:REG.map(r => H && r.region === H.gbd_region ? 2 : 0), borderColor:COL.ink},
        {type:"line", label:"Fitted line", data:[{x:lo, y:my + slope * (lo - mx)}, {x:hi, y:my + slope * (hi - mx)}], borderColor:COL.world, borderDash:[5, 5], borderWidth:1.5, pointRadius:0, noLabel:true}]},
      options:{plugins:{legend:{display:false},
        tooltip:Object.assign(customTip("tip5", p => p.datasetIndex !== 0 ? null : ({dim:"Lifestyle and myopia (regional)", name:p.raw.region + (setRegs.has(p.raw.region) ? " (in view)" : ""),
          value:`${fmt(p.raw.x)}% online · ${fmt(p.raw.y)}% short-sighted (2020)`, note:"A regional pattern, not proof about individuals.", src:"Holden et al. (2016); World Bank / ITU"})), {filter:i => i.datasetIndex === 0})},
        scales:{x:{min:0, max:100, grid:{color:COL.grid}, ticks:{callback:v => v + "%", ...xTicks()}, title:ax("People using the internet (%)")},
                y:{beginAtZero:true, max:60, grid:{color:COL.grid}, ticks:{callback:v => v + "%"}, title:ax("People with myopia, 2020 (%)")}}}});
    $("a5").textContent = `Scatter plot of the 21 GBD regions: internet use against myopia in 2020, with a fitted line (r = ${R5.toFixed(2)}). Regions of the countries in view are larger. It shows a regional pattern, not a cause.`;

    /* 6 · today ↔ 2050 for the super-regions of the countries in view */
    const supsIn = new Set(set.map(x => x.gbd_super_region)), SUPv = SUP.filter(s => supsIn.has(s.sup)), tot = [d3.sum(SUP, s => s.today), d3.sum(SUP, s => s.y2050)];
    $("ans6").innerHTML = `Yes. With more people and higher rates, short-sighted people worldwide rise from about <strong>${people(tot[0])}</strong> today to <strong>${people(tot[1])}</strong> in 2050.`;
    $("t6").textContent = `Short-sighted people: ${people(tot[0])} today, ${people(tot[1])} by 2050 (regions in view)`;
    const lab = SUPv.map(s => small() ? supTiny(s.sup) : supShort(s.sup)), B = v => v / 1e9, mineSup = H ? H.gbd_super_region : null;
    mk("c6", {type:"bar", data:{labels:lab, datasets:[
        {label:"Change", data:SUPv.map(s => [B(s.today), B(s.y2050)]), backgroundColor:SUPv.map(s => s.sup === mineSup ? "rgba(199,125,24,.45)" : "rgba(12,115,124,.25)"), borderWidth:0, barThickness:6, noLabel:true},
        {type:"scatter", label:"Today", data:SUPv.map((s, i) => ({x:B(s.today), y:lab[i]})), backgroundColor:COL.world, pointRadius:7, pointHoverRadius:9},
        {type:"scatter", label:"2050 (projected)", data:SUPv.map((s, i) => ({x:B(s.y2050), y:lab[i]})), backgroundColor:SUPv.map(s => s.sup === mineSup ? COL.country : H ? "#8aa3ab" : COL.region), pointRadius:8, pointHoverRadius:10}]},
      options:{indexAxis:"y", plugins:{legend:{position:"bottom", labels:{color:COL.ink, boxWidth:12, filter:i => i.text !== "Change"}},
        tooltip:Object.assign(customTip("tip6", p => { const s = SUPv[p.dataIndex]; return {dim:"Population and myopia, today ↔ 2050", name:supShort(s.sup),
          value:`${people(s.today)} today → ${people(s.y2050)} in 2050`, note:`Up ${fmt((s.y2050 / s.today - 1) * 100)}%, from population growth and rising rates.`, src:"Holden et al. (2016); UN WPP 2024"}; }), {filter:i => i.datasetIndex > 0})},
        scales:{x:{beginAtZero:true, grid:{color:COL.grid}, ticks:{callback:v => v + " bn", ...xTicks()}, title:ax(small() ? "Billions" : "Short-sighted people (billions)")}, y:{type:"category", labels:lab, grid:{display:false}, ticks:{color:COL.ink, autoSkip:false, font:{size:small() ? 12.5 : 14}}}}}});
    $("a6").textContent = `Dumbbell chart of short-sighted people today and in 2050 for the regions of the countries in view: ${SUPv.map(s => `${supShort(s.sup)} ${people(s.today)} to ${people(s.y2050)}`).join("; ")}.`;
    $("c6").parentElement.style.height = Math.max(220, 110 + SUPv.length * 44) + "px";

    /* 7 · school years lost: the countries in view that have Vision Atlas data (otherwise all 20) */
    const vaIn = VA.filter(inSet), va = vaIn.length ? vaIn : VA, total = d3.sum(VA, x => x.school_years_lost_per_year_ure);
    $("ans7").innerHTML = `Children in these countries lose about <strong>${people(d3.sum(va, x => x.school_years_lost_per_year_ure))}</strong> years of learning every year because their short- or long-sightedness isn’t corrected: the learning missed by every child who can’t see the board, added up. Across all 20 countries with data: <strong>${people(total)}</strong> years.${vaIn.length ? "" : " None of your countries in view has a Vision Atlas figure, so all 20 are shown."}`;
    $("t7").textContent = `School years lost each year${vaIn.length ? ", countries in view" : " in 20 countries"}`;
    mk("c7", {type:"bar", data:{labels:va.map(name), datasets:[{label:"School years lost a year", data:va.map(x => x.school_years_lost_per_year_ure), backgroundColor:va.map(x => tone(x)), borderWidth:0, borderRadius:2, barThickness:small() ? 14 : 16}]},
      options:{indexAxis:"y", layout:{padding:{right:small() ? 48 : 80}}, plugins:{legend:{display:false}, endLabels:{on:"bars", fmt:v => v >= 1e6 ? fmt(v / 1e6, 2) + "M" : fmt(Math.round(v / 1000)) + "k"},
        tooltip:customTip("tip7", p => { const x = va[p.dataIndex]; return {dim:"Learning lost to uncorrected refractive error", name:name(x), value:`${fmt(x.school_years_lost_per_year_ure)} school years lost every year`,
          note:x.lifetime_income_gain_primary_ppp_kusd != null ? `Correcting one primary-school child’s vision is worth about $${fmt(x.lifetime_income_gain_primary_ppp_kusd)}k in lifetime income (PPP).` : "", src:"IAPB Vision Atlas (Dhakhwa et al., 2024)"}; })},
        scales:{x:{beginAtZero:true, grid:{color:COL.grid}, ticks:{callback:v => v >= 1e6 ? (v / 1e6) + "M" : (v / 1000) + "k", ...xTicks()}, title:ax(small() ? "Years lost each year" : "Years of schooling lost each year")},
                y:{grid:{display:false}, ticks:{color:COL.ink, autoSkip:false, font:ctx => ({weight: H && va[ctx.index] === H ? "700" : "400", size:small() ? 13 : 14})}}}}});
    $("a7").textContent = `Horizontal bar chart of school years lost each year to uncorrected refractive error: ${va.map(x => `${name(x)} ${fmt(x.school_years_lost_per_year_ure)}`).join(", ")}.`;
    $("c7").parentElement.style.height = Math.max(260, 70 + va.length * 26) + "px";

    drawFindings();
    $("summary").textContent = `${N}: 1 in ${c.one_in_x_distance_2023} people can’t see clearly at a distance; ${fmt(c.refraction_share_of_distance_pct)}% of that just needs glasses; ${fmt(e23)}% of over-50s who need glasses have working ones.`;
    if(location.hash === "#evidence") pinTooltips();
  }

  /* ================= Milestone 8: three cross-dimensional findings ================= */
  const rankArr = v => { const idx = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(v.length); let i = 0;
    while(i < idx.length){ let k = i; while(k + 1 < idx.length && idx[k + 1][0] === idx[i][0]) k++; for(let m = i; m <= k; m++) r[idx[m][1]] = (i + k) / 2; i = k + 1; } return r; };
  const spearman = (a, b) => { const ok = a.map((x, i) => x != null && b[i] != null); const A = a.filter((_, i) => ok[i]), Bv = b.filter((_, i) => ok[i]); return [pearson(rankArr(A), rankArr(Bv)), A.length]; };
  function drawFindings(){
    const med = (g, f) => d3.median(ALL.filter(x => x.income_group === g), f);
    const hiR = med("High income", x => x.refraction_share_of_distance_pct), loR = med("Low income", x => x.refraction_share_of_distance_pct), hiCov = med("High income", x => erecOf(x, 2023));
    $("f1big").textContent = `Where glasses are easiest to get, ${fmt(hiR)}% of distance vision loss is still just missing glasses.`;
    $("f1").textContent = `In high-income countries, a typical ${fmt(hiCov)}% of over-50s who need glasses have them, yet uncorrected refractive error is a bigger share of distance vision loss there (${fmt(hiR)}%) than in low-income countries (${fmt(loR)}%), where cataract weighs more. Once glasses are available, the gap is people who don’t know they need them.`;
    const hs = ALL.map(x => x.health_exp_pc_usd ?? null), [rGap, nG] = spearman(hs, ALL.map(x => 100 - erecOf(x, 2023))), [rDist] = spearman(hs, ALL.map(x => x.distance_loss_asr_2023));
    $("f2big").textContent = `More health spending, far smaller glasses gaps (ρ = ${rGap.toFixed(2)}).`;
    $("f2").textContent = `Across ${nG} countries, health spending per person tracks a smaller glasses gap (Spearman ρ = ${rGap.toFixed(2)}) and less distance vision loss (ρ = ${rDist.toFixed(2)}). Money helps, but Finding 1 shows it isn’t enough on its own.`;
    const [rPop] = spearman(ALL.map(x => x.vision_loss_change_pct), ALL.map(x => x.population_2050 / x.population_2023 * 100 - 100)), [rAge] = spearman(ALL.map(x => x.vision_loss_change_pct), ALL.map(x => x.pct_65plus_2050 - x.pct_65plus_2023));
    $("f3big").textContent = `By 2050, vision loss grows fastest in young, fast-growing countries, not ageing ones.`;
    $("f4big").textContent = `Regions where more people are online have more short-sightedness.`;
    $("f4").textContent = `Across 21 GBD regions, internet use tracks myopia (r = ${R5.toFixed(2)}). That is a regional pattern, not proof that screens cause myopia. It does point to where early eye checks and time outdoors matter most.`;
    $("f3").textContent = `A country’s growth in vision loss to 2050 follows its population growth (ρ = ${rPop.toFixed(2)}), not how fast it ages (ρ = ${rAge.toFixed(2)}). That puts the next generation, today’s children and students, at the centre of the problem.`;
  }

  /* ================= professor’s question: why should anyone care? ================= */
  function drawWhy(){
    const c = byIso.get(S.focus), med = (g, f) => d3.median(ALL.filter(x => x.income_group === g), f);
    const women = ALL.filter(x => x.vision_loss_asr_2023_female != null && x.vision_loss_asr_2023_female > x.vision_loss_asr_2023_male).length;
    const loGap = 100 - med("Low income", x => erecOf(x, 2023)), hiGap = 100 - med("High income", x => erecOf(x, 2023)), school = d3.sum(VA, x => x.school_years_lost_per_year_ure);
    const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const cnt50 = c.distance_loss_n_2023 * (1 + (c.vision_loss_change_pct ?? 0) / 100), one2050 = Math.round(c.population_2050 / cnt50);
    const cards = [
      ["Learning", icon('<path d="M3 7l9-4 9 4-9 4z"/><path d="M7 9v5c3 2 7 2 10 0V9"/>'), `${people(school)} years`, "of schooling lost every year in 20 countries, by children who can’t see the board clearly. A pair of glasses gives that learning back.", "IAPB Vision Atlas (Dhakhwa et al., 2024)"],
      ["Work and money", icon('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>'), "$244 billion", "of lost work and productivity worldwide in 2015, mostly from short-sightedness that was never corrected. People who can’t see clearly earn and produce less.", "Naidoo et al. (2019), via Ostrow & Kirkeby (2025)"],
      ["Health later in life", icon('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), "+67% risk", "higher risk of serious damage to the centre of the retina for each extra dioptre (a unit of lens strength) of short-sightedness. Slowing short-sightedness by one dioptre cuts that risk by 40%, so catching it early matters.", "Bullimore & Brennan (2019), via Ostrow & Kirkeby (2025)"],
      ["Fairness", icon('<path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>'), `${women} of 204`, `countries where women have higher rates of vision loss than men. In a typical low-income country, ${fmt(loGap)}% of over-50s who need glasses don’t have the correct prescription; in a high-income country, ${fmt(hiGap)}%.`, "GBD 2023 (IHME, 2024); Bourne et al. (2025)"],
      ["The cheapest fix in health", icon('<circle cx="7" cy="14" r="4"/><circle cx="17" cy="14" r="4"/><path d="M11 14h2M3 14l-1-4M21 14l1-4"/>'), "$14.3 billion", "would clear the backlog of about 1 billion people with vision impairment from short- or long-sightedness and cataract: roughly $14 a person, for a fix that lasts years.", "World Health Organization (2019)"],
      ["It’s here too", icon('<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'), `1 in ${c.one_in_x_distance_2023} in 2023`, `people in ${name(c)} can’t see clearly at a distance. Projected for 2050: <b>1 in ${isFinite(one2050) ? one2050 : "–"}</b>, if rates stay the same. Across rich countries, nearly half of it is people who just need glasses.`, "GBD 2023 (IHME, 2024); Holden et al. (2016)"]];
    $("whyGrid").innerHTML = cards.map(([k, ic, big, txt, src]) => `<article class="whycard">${ic}<p class="wk">${k}</p><p class="wbig">${big}</p><p>${txt}</p><p class="wsrc">Source: ${src}</p></article>`).join("");
    /* the cost to work, Vision Atlas countries */
    const P = ALL.filter(x => x.productivity_loss_total_musd != null).sort((a, b) => b.productivity_loss_total_musd - a.productivity_loss_total_musd), tot = d3.sum(P, x => x.productivity_loss_total_musd);
    $("ansW").innerHTML = `In just these 20 countries, poor vision among working-age adults (50 to 64) costs about <strong>$${fmt(tot / 1000, 0)} billion</strong> a year in lost productivity.`;
    $("tW").textContent = `Lost productivity from poor vision at ages 50 to 64, US$ millions a year`;
    mk("cW", {type:"bar", data:{labels:P.map(name), datasets:[{label:"Lost productivity", data:P.map(x => x.productivity_loss_total_musd), backgroundColor:P.map(x => inSet(x) ? tone(x) : "#c9d6d9"), borderWidth:0, borderRadius:2, barThickness:small() ? 14 : 16}]},
      options:{indexAxis:"y", layout:{padding:{right:small() ? 56 : 90}}, plugins:{legend:{display:false}, endLabels:{on:"bars", fmt:v => v >= 1000 ? "$" + fmt(v / 1000, 1) + "bn" : "$" + fmt(v) + "m"},
        tooltip:customTip("tipW", p => { const x = P[p.dataIndex]; return {dim:"The cost to work", name:name(x), value:`$${fmt(x.productivity_loss_total_musd)} million a year`, note:"Lost productivity from blindness and moderate-to-severe vision impairment at ages 50 to 64 (median estimate).", src:"IAPB Vision Atlas (Eckert et al., 2022)"}; })},
        scales:{x:{beginAtZero:true, grid:{color:COL.grid}, ticks:{callback:v => "$" + (v >= 1000 ? v / 1000 + "bn" : v + "m"), ...xTicks()}, title:ax("US$ a year")}, y:{grid:{display:false}, ticks:{color:COL.ink, autoSkip:false, font:{size:small() ? 13 : 14}}}}}});
    $("aW").textContent = `Horizontal bar chart of lost productivity from poor vision at ages 50 to 64, highest first: ${P.slice(0, 4).map(x => `${name(x)} $${fmt(x.productivity_loss_total_musd)} million`).join(", ")}. Countries in view are coloured.`;
  }

  /* ================= six need scores (radar and scorecard) ================= */
  const DIMS = [
    {key:"burden", label:"Burden", desc:"Share of people with distance vision loss", v:x => x.distance_loss_asr_2023, f:v => fmt(v / 1000, 1) + "% of people"},
    {key:"myopia", label:"Refractive error & myopia", desc:"Myopia projected for 2050 (regional)", v:x => x.myopia[2050], f:v => fmt(v) + "% short-sighted by 2050"},
    {key:"causes", label:"Causes", desc:"Share of distance loss that is uncorrected refractive error", v:x => x.refraction_share_of_distance_pct, f:v => fmt(v) + "% uncorrected refractive error"},
    {key:"access", label:"Prescribed glasses", desc:"Over-50s without the correct glasses", v:x => 100 - erecOf(x, 2023), f:v => fmt(v) + "% without the correct glasses"},
    {key:"pop", label:"Population & ageing", desc:"Growth in vision loss to 2050", v:x => x.vision_loss_change_pct, f:v => (v >= 0 ? "+" : "") + fmt(v) + "% by 2050"},
    {key:"life", label:"Lifestyle", desc:"People online (screen time, indoor life)", v:x => x.internet_pct, f:v => fmt(v) + "% online"}];
  const DCOL = ["#0072B2", "#56B4E9", "#009E73", "#E69F00", "#CC79A7", "#7f8c8d"];   /* Okabe–Ito, colour-blind safe */
  /* percentile among all 204 countries: 0 = least need, 100 = most; a missing value counts as the middle (50) */
  const PCT = new Map(ALL.map(x => [x.iso3, {}]));
  DIMS.forEach(d => { const vals = ALL.map(d.v), ok = vals.filter(v => v != null), n = ok.length;
    ALL.forEach((x, i) => { const v = vals[i]; PCT.get(x.iso3)[d.key] = v == null ? null : (ok.filter(o => o < v).length + 0.5 * (ok.filter(o => o === v).length - 1)) / (n - 1) * 100; }); });
  const pct = (x, k) => { const p = PCT.get(x.iso3)[k]; return p == null ? 50 : p; };
  $("dimKey").innerHTML = DIMS.map(d => `<dt>${d.label}</dt><dd>${d.desc}</dd>`).join("");

  /* ================= Milestone 7, step 4: radar comparison ================= */
  const RCOL = ["#c77d18", "#0072B2", "#009E73", "#CC79A7"];
  S.radar = [];
  function drawRadarPick(){
    const set = setCountries(); S.radar = S.radar.filter(i => S.set.includes(i));
    if(S.radar.length < 2) S.radar = [S.focus, ...S.set.filter(i => i !== S.focus)].filter(i => S.set.includes(i)).slice(0, Math.min(3, S.set.length));
    $("radarPick").innerHTML = set.map(x => { const k = S.radar.indexOf(x.iso3); return `<label><input type="checkbox" value="${x.iso3}"${k >= 0 ? " checked" : ""}>${k >= 0 ? `<i style="background:${RCOL[k]}"></i>` : ""}${name(x)}</label>`; }).join("");
  }
  $("radarPick").addEventListener("change", e => { const i = e.target.value;
    if(e.target.checked){ if(S.radar.length >= 4){ e.target.checked = false; $("radarMsg").textContent = "Up to four countries at once."; return; } S.radar.push(i); }
    else { if(S.radar.length <= 2){ e.target.checked = true; $("radarMsg").textContent = "Keep at least two countries to compare."; return; } S.radar = S.radar.filter(x => x !== i); }
    $("radarMsg").textContent = ""; drawRadarPick(); drawRadar(); });
  function drawRadar(){
    const list = S.radar.map(i => byIso.get(i)).filter(Boolean); if(list.length < 1) return;
    const a = list[0], b = list[1];
    const diff = b ? DIMS.map(d => [d, pct(a, d.key) - pct(b, d.key)]).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))[0] : null;
    $("tR").textContent = b ? `Biggest difference: ${diff[0].label}, where ${diff[1] > 0 ? name(a) : name(b)} scores ${fmt(Math.abs(diff[1]))} points higher` : name(a);
    mk("cR", {type:"radar", data:{labels:DIMS.map(d => small() ? d.label.replace(" & myopia", "").replace(" & ageing", "") : d.label), datasets:list.map((x, k) => ({label:name(x), data:DIMS.map(d => +pct(x, d.key).toFixed(0)),
        borderColor:RCOL[k], backgroundColor:RCOL[k] + "26", borderWidth:k === 0 ? 3 : 2, pointBackgroundColor:RCOL[k], pointRadius:k === 0 ? 5 : 4, pointHoverRadius:7}))},
      options:{plugins:{legend:{position:"bottom", labels:{color:COL.ink, boxWidth:12}},
        tooltip:customTip("tipR", p => { const x = list[p.datasetIndex], d = DIMS[p.dataIndex], raw = d.v(x); return {dim:d.label, name:name(x), value:`Need score ${p.raw} of 100`,
          note:`${raw == null ? "No data, counted as the middle (50)." : d.f(raw)}: higher than ${fmt(p.raw)}% of countries.`, src:"GBD 2023; Bourne et al. (2025); Holden et al. (2016); World Bank"}; })},
        scales:{r:{min:0, max:100, beginAtZero:true, ticks:{stepSize:25, backdropColor:"transparent", color:COL.ink2, font:{size:12}}, grid:{color:COL.grid}, angleLines:{color:COL.grid},
          pointLabels:{color:COL.ink, font:{size:small() ? 12.5 : 15, weight:"500"}}}}}});
    $("aR").textContent = `Radar chart of six need scores (0 to 100, percentile among 204 countries) for ${list.map(x => `${name(x)}: ${DIMS.map(d => `${d.label} ${fmt(pct(x, d.key))}`).join(", ")}`).join("; ")}.`;
  }

  /* ================= Milestone 8: Vision Need Scorecard ================= */
  const DEFAULT_W = [5, 5, 5, 5, 5, 5]; S.w = DEFAULT_W.slice(); S.scope = "all";   /* every factor starts equal; visitors change the weights to see what happens */
  /* what each dimension means, in plain words, shown under its slider */
  const MEANING = ["Share of people who can’t see clearly at a distance, age-adjusted, 2023.", "Share of people projected to be short-sighted by 2050. Regional estimate.", "Share of that vision loss which glasses alone would correct.", "Share of over-50s who need glasses but don’t have the correct prescription.", "How much vision loss is projected to grow from 2023 to 2050, as populations grow and age.", "Share of people online. A rough stand-in for screen time and indoor life."];
  $("sliders").innerHTML = DIMS.map((d, i) => `<div class="slider"><label for="w${i}"><i style="background:${DCOL[i]}"></i>${d.label}</label><output id="wo${i}" for="w${i}">${S.w[i]}</output>
    <input type="range" id="w${i}" min="0" max="10" step="1" value="${S.w[i]}" aria-describedby="wd${i}"><small class="whatif" id="wd${i}">${MEANING[i]}</small></div>`).join("");
  DIMS.forEach((d, i) => $("w" + i).addEventListener("input", e => { S.w[i] = +e.target.value; $("wo" + i).textContent = S.w[i]; drawScore(); rankUpdated(i); }));
  $("wReset").addEventListener("click", () => { S.w = DEFAULT_W.slice(); DIMS.forEach((d, i) => { $("w" + i).value = S.w[i]; $("wo" + i).textContent = S.w[i]; }); drawScore(); rankUpdated(-1); });
  document.querySelectorAll('input[name="scope"]').forEach(r => r.addEventListener("change", () => { S.scope = r.value; drawScore(); }));
  /* After a weight changes: say so in words, and flash the top-three cards whose place changed */
  let prevTop = [], lastChanged = [];
  function rankUpdated(i){
    const note = $("rankNote"); if(!note) return;
    const topName = prevTop[0] ? name(byIso.get(prevTop[0])) : "";
    note.textContent = i < 0 ? "Ranking reset to the default weights."
      : `Ranking updated. ${DIMS[i].label} now has ${S.w[i]} of 10 influence.${lastChanged[0] && topName ? ` ${topName} is now first.` : ""}`;
    note.hidden = false;
  }

  function drawScore(){
    const W = d3.sum(S.w), share = S.w.map(w => W ? w / W * 100 : 0);
    $("wbar").innerHTML = share.map((s, i) => s ? `<span style="width:${s}%;background:${DCOL[i]}" title="${DIMS[i].label}: ${fmt(s)}%"></span>` : "").join("");
    $("wlegend").innerHTML = DIMS.map((d, i) => `<span><b>${fmt(share[i])}%</b> ${d.label}</span>`).join("");
    $("wbar").setAttribute("aria-label", "Weights: " + DIMS.map((d, i) => `${d.label} ${fmt(share[i])}%`).join(", "));
    if(!W) return;
    const pool = S.scope === "set" ? setCountries() : ALL;
    const scored = pool.map(x => ({x, parts:DIMS.map((d, i) => S.w[i] * pct(x, d.key) / W)})).map(o => (o.score = d3.sum(o.parts), o)).sort((a, b) => b.score - a.score);
    const H = HLc(), c = byIso.get(S.focus), mine = scored.findIndex(o => o.x === c);
    const top3 = scored.slice(0, 3);
    lastChanged = top3.map((o, k) => prevTop[k] !== o.x.iso3); prevTop = top3.map(o => o.x.iso3);
    const allMode = S.scope !== "set";
    let rows = allMode ? scored : scored.slice(0, 15); const withMine = (!allMode && mine >= 15) ? [...rows, scored[mine]] : rows;
    $("boxS").style.height = (withMine.length * (allMode ? 17 : 26) + 90) + "px";
    const labels = withMine.map(o => `${scored.indexOf(o) + 1}. ${name(o.x)}`);
    $("tS").textContent = `${allMode ? "All 204 countries" : "Countries in view"}, ranked by need score (out of 100)${!allMode && mine >= 15 ? ` (${name(c)} added at the bottom)` : ""}`;
    mk("cS", {type:"bar", data:{labels, datasets:DIMS.map((d, i) => ({label:d.label, data:withMine.map(o => +o.parts[i].toFixed(2)), backgroundColor:withMine.map(o => H && o.x !== H ? DCOL[i] + "b3" : DCOL[i]), borderWidth:0, barThickness:allMode ? 11 : (small() ? 16 : 20)}))},
      options:{indexAxis:"y", layout:{padding:{right:56}}, plugins:{legend:{position:"bottom", labels:{color:COL.ink, boxWidth:12}},
        endLabels:{on:"total"},
        tooltip:customTip("tipS", p => { const o = withMine[p.dataIndex], d = DIMS[p.datasetIndex]; return {dim:d.label + " · contribution", name:labels[p.dataIndex], value:`adds ${fmt(p.raw, 1)} of ${fmt(o.score, 1)} points`,
          note:`Need score ${fmt(pct(o.x, d.key))} × weight ${fmt(share[p.datasetIndex])}%.`, src:"Scoring method: percentiles among 204 countries, weighted average"}; })},
        scales:{x:{stacked:true, min:0, max:100, grid:{color:COL.grid}, ticks:{...xTicks()}, title:ax("Need score (0 to 100)")},
                y:{stacked:true, grid:{display:false}, ticks:{color:COL.ink, autoSkip:false, font:ctx => ({weight: labels[ctx.index] && c && labels[ctx.index].endsWith(name(c)) ? "700" : "400", size:small() ? 12.5 : 14})}}}}});
    $("cS").parentElement.style.height = Math.max(320, 110 + withMine.length * 30) + "px";
    $("aS").textContent = `Stacked bar chart of need scores. Each bar is split into the six dimensions’ contributions, so you can see why a country ranks where it does. ${withMine.slice(0, 5).map((o, k) => `${labels[k]} ${fmt(o.score)}`).join("; ")}.`;
  }

  /* Tooltip evidence: open this page with #evidence and one tooltip stays open on every chart, ready for screenshots. */
  function pinTooltips(){ if(!chartOk) return; setTimeout(() => {
    [["cR", 0, 3], ["cS", 3, 0], ["cW", 0, 0], ["c2", 0, 0], ["c3", 0, 0], ["c4", 0, 5], ["c5", 0, Math.max(0, REG.findIndex(r => r.region === byIso.get(S.focus).gbd_region))], ["c6", 2, 0], ["c7", 0, 0]].forEach(([id, d, i]) => {
      const ch = charts[id]; if(!ch) return; const el = ch.getDatasetMeta(d).data[i]; if(!el) return;
      ch.tooltip.setActiveElements([{datasetIndex:d, index:i}], {x:el.x, y:el.y}); ch.update("none"); }); }, 500); }

  /* ================= Insight Panel: can you read it from here? ================= */
  const ACUITY = [[20, "Normal (20/20)"], [40, "Mild (20/40)"], [60, "Moderate (20/60)"], [200, "Severe (20/200)"]];
  /* A letter is readable while it subtends at least 5 arcminutes × (denominator / 20): d = h / tan(angle) (Snellen, 1862; Peña, 2025). */
  const maxDist = (h, den) => h / Math.tan((5 * den / 20) / 60 * Math.PI / 180);
  function insight(){
    const d = +$("iDist").value, den = +$("iVision").value, opt = $("iSign").selectedOptions[0], h = +opt.value, c = byIso.get($("iCountry").value);
    $("iDistOut").textContent = d + " m"; $("signText").textContent = opt.dataset.text;
    const lim = maxDist(h, den), ratio = d / lim, label = ACUITY.find(a => a[0] === den)[1];
    $("sign").style.filter = ratio <= 1 ? "none" : `blur(${Math.min(10, (ratio - 1) * 4 + 1.5).toFixed(1)}px)`;
    $("verdict").innerHTML = ratio <= 1 ? `At <strong>${d} m</strong>, someone with ${label.toLowerCase()} vision <strong>can</strong> read it. They could step back to about ${fmt(lim)} m.`
      : `At <strong>${d} m</strong>, someone with ${label.toLowerCase()} vision <strong>can’t</strong> read it. They’d need to be within <strong>${fmt(lim)} m</strong>.`;
    const n = den === 60 ? c.moderate_n_2023 : den === 200 ? c.severe_n_2023 : null;
    $("iPeople").innerHTML = n != null ? `In ${name(c)}, about <strong>${people(n)}</strong> people see the world with ${den === 60 ? "moderate" : "severe"} distance vision loss (GBD 2023).`
      : den === 40 ? `GBD doesn’t estimate mild loss, but mild short-sightedness is the kind people most often don’t notice in themselves.` : `This is the standard a vision test checks you against.`;
    /* ruler: how far each kind of vision can read this sign */
    const svg = d3.select("#ruler"), w = $("ruler").clientWidth || 600, m = {l:8, r:16}, x = d3.scaleLinear().domain([0, 70]).range([m.l, w - m.r]);
    svg.selectAll("*").remove();
    svg.append("line").attr("x1", x(0)).attr("x2", x(70)).attr("y1", 118).attr("y2", 118).attr("stroke", COL.ink2);
    [0, 10, 20, 30, 40, 50, 60, 70].forEach(t => { svg.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 114).attr("y2", 122).attr("stroke", COL.ink2);
      svg.append("text").attr("x", x(t)).attr("y", 140).attr("text-anchor", "middle").text(t + " m"); });
    ACUITY.forEach(([dd, l], i) => { const md = Math.min(70, maxDist(h, dd)), y = 16 + i * 24, cur = dd === den;
      svg.append("rect").attr("x", x(0)).attr("y", y - 7).attr("width", x(md) - x(0)).attr("height", 12).attr("rx", 6).attr("fill", cur ? COL.deep : COL.context);
      svg.append("text").attr("class", "lab").attr("x", Math.min(x(md) + 6, w - 160)).attr("y", y + 4).text(`${l}: ${maxDist(h, dd) > 70 ? "over 70" : fmt(maxDist(h, dd))} m`); });
    svg.append("line").attr("x1", x(d)).attr("x2", x(d)).attr("y1", 4).attr("y2", 118).attr("stroke", COL.country).attr("stroke-width", 2.5).attr("stroke-dasharray", "4 3");
    svg.append("text").attr("class", "lab").attr("x", Math.min(x(d) + 4, w - 40)).attr("y", 112).attr("fill", COL.country).text("you");
  }
  ["iDist", "iVision", "iSign", "iCountry"].forEach(id => $(id).addEventListener("input", insight));
  let userFlat = false;   /* once the visitor picks globe or flat map, breakpoints stop overriding it */
  $("flat").addEventListener("click", () => userFlat = true);
  function onBreakpoint(){
    if(chartOk) Chart.defaults.font.size = small() ? 14 : 16;
    if(!userFlat){ S.flat = small(); S.k = 1; }
    fit(); syncButtons(); draw(); drawStory(); drawRadar(); drawScore(); drawWhy(); insight();
  }
  ["(max-width:560px)", "(max-width:900px)", "(max-width:1200px)"].forEach(q => matchMedia(q).addEventListener("change", onBreakpoint));
  /* If the browser is zoomed so far that the page is narrower than any phone, say how to fix it */
  const zoomCheck = () => { $("zoomNote").hidden = window.innerWidth >= 320; };
  let rT = 0; window.addEventListener("resize", () => { clearTimeout(rT); rT = setTimeout(() => { insight(); zoomCheck(); }, 120); }); zoomCheck();

  /* ================= light and dark mode ================= */
  function setTheme(t, save = true){
    document.documentElement.dataset.theme = t;
    if(save){ try{ localStorage.setItem("gvh-theme", t); }catch(e){} }
    COL = buildCOL(); RAMP = buildRAMP();
    if(chartOk){ Chart.defaults.color = COL.ink2; Chart.defaults.borderColor = COL.grid; }
    $("theme").textContent = t === "dark" ? "Light mode" : "Dark mode"; $("theme").setAttribute("aria-pressed", t === "dark");
    fit(); syncButtons(); renderLens(); draw(); drawStory(); drawRadar(); drawScore(); drawWhy(); drawRadarPick(); drawSetBar(); drawCard(); drawFindings(); insight();
  }
  $("theme").addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

  /* ================= start ================= */
  fillCountryList(); renderLens(); select(S.focus);
  setTheme(document.documentElement.dataset.theme || "light", false);
  if(S.flat){ syncButtons(); }
})();
