/* Web interactiva · Rentabilidad por cliente B2B (caso ficticio Vertia Distribución)
   Todos los gráficos se dibujan con SVG, sin librerías. Los datos se recalculan aquí con
   web/model.js (réplica de src/modelo.py) y se cotejan con los resultados de Python. */
(function () {
  "use strict";
  const P = DATOS.params, PY = DATOS.python;
  const B = Modelo.base(DATOS.datos, P);
  const N = B.D.ventas_brutas.length, SEG = P.SEGMENTOS, NS = "http://www.w3.org/2000/svg";
  const $ = s => document.querySelector(s);
  const root = document.querySelector(".viz-root");

  // ---------- formato es-ES ----------
  function fmtN(x, d = 0) {
    const s = Math.abs(x).toFixed(d); let [i, f] = s.split(".");
    i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (x < 0 && Number(s) !== 0 ? "−" : "") + i + (f ? "," + f : "");
  }
  const eur = (x, d = 0) => fmtN(x, d) + " €";
  const eurM = (x, d = 2) => fmtN(x / 1e6, d) + " M€";
  const eurK = x => Math.abs(x) >= 1e6 ? eurM(x) : Math.abs(x) >= 1e4 ? fmtN(x / 1e3, 0) + " mil €" : eur(x);
  const pct = (x, d = 1) => fmtN(x * 100, d) + " %";

  // ---------- SVG y utilidades ----------
  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, parent, text) {
    const e = document.createElement(tag); if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e;
  }
  function svgIn(node, W, H) {
    node.textContent = "";
    return el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img" }, node);
  }
  const widthOf = node => Math.max(280, node.clientWidth || 600);
  const segVar = i => `var(--seg${i})`;
  function hatchDefs(svg, id, fillVar, lineVar) {
    const d = el("defs", {}, svg);
    const p = el("pattern", { id, patternUnits: "userSpaceOnUse", width: 6, height: 6, patternTransform: "rotate(45)" }, d);
    el("rect", { width: 6, height: 6, style: `fill:${fillVar}` }, p);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 6, style: `stroke:${lineVar};stroke-width:2.2` }, p);
  }
  function niceTicks(min, max, n = 5) {
    const span = max - min, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
    const out = []; for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(10)); return out;
  }

  // ---------- tooltip ----------
  const tip = $("#tip");
  function showTip(evt, rows, title) {
    tip.textContent = "";
    if (title) h("div", "tl", tip, title);
    rows.forEach(r => {
      const row = h("div", "row", tip);
      const left = h("span", "", row);
      if (r.color) { const i = h("i", "", left); i.style.background = r.color; }
      h("span", r.strong ? "tv" : "tl", left, r.l);
      if (r.v !== undefined) h("span", "tv", row, r.v);
    });
    tip.hidden = false;
    const x = evt.clientX ?? (evt.target.getBoundingClientRect().left + 10);
    const y = evt.clientY ?? (evt.target.getBoundingClientRect().top);
    const w = tip.offsetWidth, hh = tip.offsetHeight;
    tip.style.left = Math.min(window.innerWidth - w - 8, x + 14) + "px";
    tip.style.top = Math.max(8, Math.min(window.innerHeight - hh - 8, y - hh - 10)) + "px";
  }
  const hideTip = () => (tip.hidden = true);
  function hover(node, fn) {
    node.addEventListener("pointermove", e => fn(e));
    node.addEventListener("pointerleave", hideTip);
    node.addEventListener("focus", e => fn(e));
    node.addEventListener("blur", hideTip);
  }

  // ---------- agregados ----------
  const S = B.S, netas = B.I.ventas_netas, margen = B.R.margen;
  const partidas = B.T.map((t, k) => ({ nombre: t.partida, tipo: t.tipo, costes: B.R.costes[k], t }));
  partidas.splice(5, 0, { nombre: "Devoluciones", tipo: "OPEX", costes: B.R.devoluciones });
  partidas.push({ nombre: "Coste del crédito", tipo: "Crédito", costes: B.R.credito });
  const seg = SEG.map((nombre, s) => {
    const o = { nombre, s, n: 0, netas: 0, margen: 0, mb: 0, noRent: 0, costes: partidas.map(() => 0) };
    return o;
  });
  for (let i = 0; i < N; i++) {
    const g = seg[B.D.segmento[i]];
    g.n++; g.netas += netas[i]; g.margen += margen[i]; g.mb += B.R.margen_bruto[i]; if (margen[i] < 0) g.noRent++;
    partidas.forEach((p, k) => (g.costes[k] += p.costes[i]));
  }
  const ids = Array.from({ length: N }, (_, i) => "C" + String(i + 1).padStart(4, "0"));

  // ======================================================= HERO
  function renderKpis() {
    const box = $("#kpis"); box.textContent = "";
    const k = [
      [pct(S.pct_no_rentables), `de los clientes no son rentables (${fmtN(S.clientes_no_rentables)} de ${fmtN(N)})`, true],
      [pct(S.pct_ventas_top20), "de las ventas se concentra en el 20 % de los clientes"],
      [pct(S.ganancia_rentables / S.margen_cliente, 0), "del margen lo generan los clientes rentables; los demás restan la diferencia"],
      [eurM(S.ebit), `de EBIT, un ${pct(S.ebit / S.ventas_netas)} sobre ${eurM(S.ventas_netas, 1)} de ventas netas`],
    ];
    k.forEach(([v, l, neg]) => { const d = h("div", "kpi", box); h("div", "v" + (neg ? " neg" : ""), d, v); h("div", "l", d, l); });
  }

  // ======================================================= 01 · mezcla de segmentos
  function legendSeg(node) {
    node.textContent = "";
    SEG.forEach((n, s) => { const sp = h("span", "", node); const i = h("i", "", sp); i.style.background = segVar(s); sp.append(n); });
  }
  function renderMix() {
    const node = $("#c-mix"), W = widthOf(node), L = W < 560 ? 92 : 120, H = 132, bh = 38;
    const svg = svgIn(node, W, H), iw = W - L;
    const filas = [["Clientes", seg.map(g => g.n / N), seg.map(g => fmtN(g.n) + " clientes")],
                   ["Ventas netas", seg.map(g => g.netas / S.ventas_netas), seg.map(g => eurM(g.netas))]];
    filas.forEach(([lab, shares, txt], r) => {
      const y = 14 + r * (bh + 30);
      el("text", { x: 0, y: y + bh / 2 + 5, "font-size": 14, "font-weight": 600 }, svg, lab);
      let x = L;
      shares.forEach((sh, s) => {
        const w = sh * iw, gap = s < shares.length - 1 ? 2 : 0;
        const r_ = el("rect", { x, y, width: Math.max(0, w - gap), height: bh, rx: 3, style: `fill:${segVar(s)}`, tabindex: 0, class: "hit" }, svg);
        hover(r_, e => showTip(e, [{ l: SEG[s], color: segVar(s) }, { l: lab, v: pct(sh) }, { l: "", v: txt[s] }]));
        if (w > 48) el("text", { x: x + 8, y: y + bh / 2 + 5, "font-size": 13, "font-weight": 600, style: `fill:var(--on-seg${s})`, class: "tn", "pointer-events": "none" }, svg, pct(sh, 0));
        x += w;
      });
    });
    legendSeg($("#lg-mix"));
    const gas = seg[3];
    $("#t-empresa").textContent = `Las gasolineras son ${fmtN(gas.n / N * 100, 0)} de cada 100 clientes, pero solo el ${fmtN(gas.netas / S.ventas_netas * 100, 0)} % de las ventas`;
  }
  function tablaSeg() {
    const wrap = $("#tb-seg"); wrap.textContent = "";
    const t = h("table", "", h("div", "tabwrap", wrap)), hd = h("tr", "", h("thead", "", t));
    ["Segmento", "Clientes", "Ventas netas", "% ventas", "Margen cliente", "Por cada 100 €", "No rentables"].forEach(x => h("th", "", hd, x));
    const tb = h("tbody", "", t);
    seg.forEach(g => { const r = h("tr", "", tb); [g.nombre, fmtN(g.n), eur(g.netas), pct(g.netas / S.ventas_netas), eur(g.margen), eur(g.margen / g.netas * 100, 2), pct(g.noRent / g.n)].forEach(x => h("td", "", r, x)); });
    const r = h("tr", "tot", tb);
    ["Total", fmtN(N), eur(S.ventas_netas), "100,0 %", eur(S.margen_cliente), eur(S.margen_cliente / S.ventas_netas * 100, 2), pct(S.pct_no_rentables)].forEach(x => h("td", "", r, x));
  }

  // ======================================================= 02 · cascada
  function renderCascada() {
    const node = $("#c-cascada"), W = widthOf(node), H = W < 600 ? 360 : 400;
    const consumo = (S.opex + S.amortizacion) / S.margen_bruto;
    $("#t-cascada").textContent = `Del margen bruto al EBIT: servir a los clientes consume el ${fmtN(consumo * 100, 0)} % del margen`;
    $("#f-cascada").textContent = `Punto de partida: ventas netas ${eurM(S.ventas_netas)} − coste de la mercancía ${eurM(S.coste_mercancia)} = margen bruto ${eurM(S.margen_bruto)} (${pct(S.margen_bruto / S.ventas_netas)} de las ventas). Cifras en millones de euros.`;
    if (W < 640) {
      const f = [{ l: "Margen bruto", v: S.margen_bruto, tot: true }];
      partidas.filter(p => p.tipo !== "Crédito").forEach(p => f.push({ l: p.nombre, v: -Array.from(p.costes).reduce((a, b) => a + b, 0), tipo: p.tipo }));
      f.push({ l: "Margen de contribución", v: S.margen_contribucion, tot: true }, { l: "Estructura", v: -S.estructura, tipo: "Estructura" }, { l: "EBIT", v: S.ebit, tot: true });
      f.forEach(x => (x.fmt = v => fmtN(v / 1e6, 2)));
      return waterfallH(node, f, "hatch-neg");
    }
    const svg = svgIn(node, W, H); hatchDefs(svg, "hatch-neg", "var(--neg-tint)", "var(--neg)");
    const sum = a => a.reduce((x, y) => x + y, 0);
    const pasos = [{ l: "Margen bruto", v: S.margen_bruto, tot: true }];
    partidas.filter(p => p.tipo !== "Crédito").forEach(p => pasos.push({ l: p.nombre, v: -sum(Array.from(p.costes)), tipo: p.tipo }));
    pasos.push({ l: "Margen de contribución", v: S.margen_contribucion, tot: true });
    pasos.push({ l: "Estructura", v: -S.estructura, tipo: "Estructura" });
    pasos.push({ l: "EBIT", v: S.ebit, tot: true });
    const top = 26, bottom = 74, L = 8, ih = H - top - bottom, n = pasos.length, bw = (W - L) / n;
    const y = v => top + ih * (1 - v / S.margen_bruto);
    [0, 0.25, 0.5, 0.75, 1].forEach(f => el("line", { x1: L, x2: W, y1: y(f * S.margen_bruto), y2: y(f * S.margen_bruto), class: "grid" }, svg));
    let run = 0;
    pasos.forEach((p, i) => {
      const x = L + i * bw + bw * 0.14, w = bw * 0.72;
      let y0, y1;
      if (p.tot) { y0 = y(p.v); y1 = y(0); run = p.v; } else { y0 = y(run); y1 = y(run + p.v); run += p.v; }
      const fill = p.tot ? "var(--accent)" : p.tipo === "CAPEX" ? "url(#hatch-neg)" : p.tipo === "Estructura" ? "var(--neutral)" : "var(--neg-tint)";
      const r = el("rect", { x, y: Math.min(y0, y1), width: w, height: Math.max(1, Math.abs(y1 - y0)), rx: 3, style: `fill:${fill}`, tabindex: 0, class: "hit" }, svg);
      if (p.tipo === "CAPEX" || (!p.tot && p.tipo !== "Estructura")) r.style.stroke = p.tipo === "CAPEX" ? "var(--neg)" : "none";
      hover(r, e => showTip(e, [{ l: p.l, v: eur(p.v), strong: true }, { l: "% del margen bruto", v: pct(Math.abs(p.v) / S.margen_bruto) }, ...(p.tipo ? [{ l: "Tipo", v: p.tipo }] : [])]));
      if (i < n - 1) { const yc = y(run); el("line", { x1: x + w, x2: x + bw, y1: yc, y2: yc, class: "axis" }, svg); }
      const lab = Math.abs(p.v) >= 1e6 ? fmtN(p.v / 1e6, 2) : fmtN(p.v / 1e6, 2);
      el("text", { x: x + w / 2, y: Math.min(y0, y1) - 6, "text-anchor": "middle", "font-size": W < 600 ? 9.5 : 11.5, "font-weight": p.tot ? 700 : 500, class: "tn" + (p.tot ? "" : " t2") }, svg, lab);
      const words = p.l.replace("Amortización ", "").split(" "), lines = [];
      words.forEach(wd => { const last = lines[lines.length - 1]; if (last && (last + " " + wd).length <= (W < 600 ? 9 : 13)) lines[lines.length - 1] = last + " " + wd; else lines.push(wd); });
      lines.slice(0, 3).forEach((ln, j) => el("text", { x: x + w / 2, y: H - bottom + 16 + j * 13, "text-anchor": "middle", "font-size": W < 600 ? 9 : 11, class: p.tot ? "" : "t2", "font-weight": p.tot ? 600 : 400 }, svg, ln));
    });
    el("line", { x1: L, x2: W, y1: y(0), y2: y(0), class: "axis" }, svg);
    const grupo = (a, b, txt) => {
      const x1 = L + a * bw + 6, x2 = L + (b + 1) * bw - 6, yy = H - 14;
      el("path", { d: `M${x1},${yy - 6}V${yy}H${x2}V${yy - 6}`, style: "fill:none;stroke:var(--axis)" }, svg);
      el("text", { x: (x1 + x2) / 2, y: yy + 12, "text-anchor": "middle", "font-size": 11, "font-weight": 600, class: "t2" }, svg, txt);
    };
    grupo(1, 6, "OPEX · " + eurM(S.opex)); grupo(7, 9, "CAPEX (amortización) · " + eurM(S.amortizacion));
    el("text", { x: L, y: 12, "font-size": 11, class: "t3" }, svg, "millones de €");
  }
  function tablaPL() {
    const wrap = $("#tb-pl"); wrap.textContent = "";
    const t = h("table", "", h("div", "tabwrap", wrap)), hd = h("tr", "", h("thead", "", t));
    ["Concepto", "€", "% s/ ventas netas"].forEach(x => h("th", "", hd, x));
    const tb = h("tbody", "", t), add = (l, v, tot) => { const r = h("tr", tot ? "tot" : "", tb); [l, eur(v), pct(v / S.ventas_netas)].forEach(x => h("td", "", r, x)); };
    add("Ventas brutas (a tarifa)", S.ventas_brutas); add("− Descuentos comerciales", S.ventas_netas - S.ventas_brutas);
    add("Ventas netas", S.ventas_netas, 1); add("− Coste de la mercancía", -S.coste_mercancia); add("Margen bruto", S.margen_bruto, 1);
    partidas.filter(p => p.tipo !== "Crédito").forEach(p => add(`− ${p.nombre} (${p.tipo})`, -Array.from(p.costes).reduce((a, b) => a + b, 0)));
    add("Margen de contribución", S.margen_contribucion, 1); add("− Gastos de estructura (no asignados)", -S.estructura); add("EBIT", S.ebit, 1);
    add("Pro memoria: coste del crédito a clientes", -S.coste_credito); add("Margen de contribución tras coste del crédito", S.margen_cliente, 1);
  }

  // ======================================================= 03 · CAPEX
  function renderCapex() {
    const box = $("#c-capex"); box.textContent = "";
    B.T.filter(t => t.tipo === "CAPEX").forEach(t => {
      const c = h("div", "card capex-card", box);
      h("h4", "", c, t.partida);
      const eq = h("div", "eq", c, `${eurM(t.inversion, t.inversion % 1e6 ? 2 : 1)} ÷ ${t.vida_util} años`);
      h("div", "eq", c, eur(t.importe_anual)).append(Object.assign(document.createElement("small"), { textContent: " al año" }));
      const W = 300, H = 48, svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${t.vida_util} tramos de amortización` }, c);
      const sw = W / t.vida_util;
      for (let k = 0; k < t.vida_util; k++) el("rect", { x: k * sw, y: 8, width: Math.max(1, sw - 2), height: 18, rx: 2, style: `fill:${k === 0 ? "var(--accent)" : "var(--accent-soft)"}` }, svg);
      el("text", { x: 0, y: 42, "font-size": 11, "font-weight": 600 }, svg, "Año 1");
      el("text", { x: W, y: 42, "font-size": 11, "text-anchor": "end", class: "t2" }, svg, `año ${t.vida_util}`);
      eq.title = "Amortización lineal";
      h("p", "ind", c, `Se reparte por ${P.NOMBRES_INDUCTOR[t.inductor].charAt(0).toLowerCase() + P.NOMBRES_INDUCTOR[t.inductor].slice(1)}: ${eur(t.coste_unitario, 2)} por unidad.`);
    });
  }

  // ======================================================= 04 · Sankey ABC
  function renderSankey() {
    const node = $("#c-sankey"), W = widthOf(node), small = W < 640;
    const H = small ? 440 : 480, LW = small ? 128 : 210, RW = small ? 96 : 205, nw = 12, pad = 7;
    const svg = svgIn(node, W, H); hatchDefs(svg, "hatch-acc", "var(--accent-soft)", "var(--accent)");
    const vals = partidas.map((p, k) => seg.map(g => g.costes[k]));
    const tot = vals.reduce((a, r) => a + r.reduce((x, y) => x + y, 0), 0);
    const kL = (H - pad * (partidas.length - 1)) / tot, kR = (H - 18 * (seg.length - 1)) / tot;
    const x0 = LW, x1 = W - RW;
    let yL = 0; const left = partidas.map((p, k) => { const v = vals[k].reduce((a, b) => a + b, 0), o = { y: yL, h: v * kL, v }; yL += v * kL + pad; return o; });
    let yR = 0; const right = seg.map((g, s) => { const v = vals.reduce((a, r) => a + r[s], 0), o = { y: yR, h: v * kR, v, off: 0 }; yR += v * kR + 18; return o; });
    const linkG = el("g", {}, svg);
    partidas.forEach((p, k) => {
      let off = 0;
      seg.forEach((g, s) => {
        const v = vals[k][s], hl = v * kL, hr = v * kR;
        const ya = left[k].y + off, yb = right[s].y + right[s].off; off += hl; right[s].off += hr;
        const xm = (x0 + nw + x1) / 2;
        const d = `M${x0 + nw},${ya}C${xm},${ya} ${xm},${yb} ${x1},${yb}L${x1},${yb + hr}C${xm},${yb + hr} ${xm},${ya + hl} ${x0 + nw},${ya + hl}Z`;
        const path = el("path", { d, style: `fill:${segVar(s)};opacity:.34`, class: "hit" }, linkG);
        hover(path, e => { path.style.opacity = .72; showTip(e, [{ l: `${p.nombre} → ${g.nombre}`, color: segVar(s) }, { l: "Coste asignado", v: eur(v) }, { l: "% de la partida", v: pct(v / left[k].v) }]); });
        path.addEventListener("pointerleave", () => (path.style.opacity = .34));
      });
    });
    partidas.forEach((p, k) => {
      const fill = p.tipo === "CAPEX" ? "url(#hatch-acc)" : p.tipo === "Crédito" ? "var(--neutral)" : "var(--accent)";
      el("rect", { x: x0, y: left[k].y, width: nw, height: Math.max(1.5, left[k].h), rx: 2, style: `fill:${fill};stroke:${p.tipo === "CAPEX" ? "var(--accent)" : "none"}` }, svg);
      const yc = left[k].y + left[k].h / 2 + 4;
      const t = el("text", { x: x0 - 8, y: yc, "text-anchor": "end", "font-size": small ? 10.5 : 12 }, svg);
      el("tspan", { "font-weight": 500 }, t, small ? p.nombre.replace("Almacén y preparación", "Almacén").replace("Gestión de pedidos", "Pedidos").replace("Atención al cliente", "Atención").replace("Almacén e instalaciones", "Amort. almacén").replace("Flota de reparto", "Amort. flota").replace("Sistemas ERP/EDI", "Amort. sistemas").replace("Coste del crédito", "Crédito").replace("Fuerza comercial", "Comercial") : (p.tipo === "CAPEX" ? "Amort. " + p.nombre.charAt(0).toLowerCase() + p.nombre.slice(1) : p.nombre));
      el("tspan", { class: "t2 tn", dx: 6 }, t, fmtN(left[k].v / 1e6, 2));
    });
    seg.forEach((g, s) => {
      el("rect", { x: x1, y: right[s].y, width: nw, height: right[s].h, rx: 2, style: `fill:${segVar(s)}` }, svg);
      const yc = right[s].y + right[s].h / 2;
      el("text", { x: x1 + nw + 8, y: yc - 3, "font-size": small ? 11 : 13, "font-weight": 600 }, svg, small ? g.nombre.split(" ")[0] : g.nombre);
      el("text", { x: x1 + nw + 8, y: yc + 13, "font-size": small ? 10.5 : 12, class: "t2 tn" }, svg, `${eurM(right[s].v)} · ${pct(right[s].v / tot, 0)}`);
    });
    el("text", { x: x0 - 8, y: H + 0, "text-anchor": "end", "font-size": 10.5, class: "t3" }, svg, "");
    const subt = document.querySelector("#abc .sub");
    subt.textContent = `Flujo del coste de servir (${eurM(S.opex + S.amortizacion)} de OPEX y amortización, más ${eurM(S.coste_credito)} de coste del crédito) desde cada partida hasta cada segmento. Cifras de las partidas en millones de euros.`;
  }
  function tablaTarifas() {
    const wrap = $("#tb-tarifas"); wrap.textContent = "";
    const t = h("table", "", h("div", "tabwrap", wrap)), hd = h("tr", "", h("thead", "", t));
    ["Partida", "Tipo", "Inductor", "Importe anual", "Total inductor", "Coste unitario"].forEach(x => h("th", "", hd, x));
    const tb = h("tbody", "", t);
    B.T.forEach(x => { const r = h("tr", "", tb); [x.partida, x.tipo, P.NOMBRES_INDUCTOR[x.inductor], eur(x.importe_anual), fmtN(x.total_inductor), eur(x.coste_unitario, 2)].forEach(v => h("td", "", r, v)); });
    const r1 = h("tr", "", tb); ["Devoluciones", "OPEX", "Valor devuelto", `${pct(P.PERDIDA_DEVOLUCIONES, 0)} del valor`, "—", "—"].forEach(v => h("td", "", r1, v));
    const r2 = h("tr", "", tb); ["Coste del crédito", "Financiero", "Ventas × días de cobro ÷ 365", `${pct(P.COSTE_CAPITAL, 0)} anual`, "—", "—"].forEach(v => h("td", "", r2, v));
  }

  // ======================================================= 04b · mapa de calor
  function renderHeat() {
    const node = $("#c-heat"); node.textContent = "";
    const grupos = [["Pedidos", [0]], ["Almacén", [1]], ["Transporte", [2]], ["Comercial", [3]], ["Atención y devoluc.", [4, 5]], ["Amortiz. CAPEX", [6, 7, 8]], ["Crédito", [9]]];
    const cell = (g, idx) => idx.reduce((a, k) => a + g.costes[k], 0) / g.netas * 100;
    const M = seg.map(g => grupos.map(([, idx]) => cell(g, idx)));
    const tot = seg.map(g => g.costes.reduce((a, b) => a + b, 0) / g.netas * 100);
    const max = Math.max(...M.flat()), maxT = Math.max(...tot);
    const t = h("table", "", h("div", "tabwrap", node)), hd = h("tr", "", h("thead", "", t));
    ["€ por cada 100 € de ventas", ...grupos.map(g => g[0]), "Coste de servir", "Margen bruto", "Margen cliente"].forEach(x => h("th", "", hd, x));
    const tb = h("tbody", "", t);
    const paint = (td, v, m) => {
      const f = Math.sqrt(v / m), p = Math.round(f * 100);
      td.style.background = `color-mix(in oklab, var(--heat1) ${p}%, var(--heat0))`;
      td.style.color = p > 52 ? "var(--heat-on)" : "var(--ink)"; td.style.borderBottom = "2px solid var(--card)"; td.style.fontWeight = 600;
    };
    seg.forEach((g, s) => {
      const r = h("tr", "", tb), th = h("td", "", r); const sw = h("i", "", th);
      Object.assign(sw.style, { display: "inline-block", width: "10px", height: "10px", borderRadius: "3px", background: segVar(s), marginRight: "8px" });
      th.append(g.nombre);
      M[s].forEach((v, j) => { const td = h("td", "", r, fmtN(v, 2)); paint(td, v, max); hover(td, e => showTip(e, [{ l: `${g.nombre} · ${grupos[j][0]}`, v: eur(v, 2) + " por cada 100 €" }])); });
      const tt = h("td", "", r, fmtN(tot[s], 2)); paint(tt, tot[s], maxT); tt.style.borderLeft = "6px solid var(--card)";
      h("td", "", r, fmtN(g.mb / g.netas * 100, 2));
      const mc = h("td", "", r, fmtN(g.margen / g.netas * 100, 2)); mc.style.fontWeight = 700; if (g.margen < 0) mc.style.color = "var(--neg)";
    });
    const lg = $("#lg-heat"); lg.textContent = ""; h("span", "", lg, "Menor coste"); h("span", "bar", lg); h("span", "", lg, "Mayor coste");
    h("span", "", lg, "· La columna «Coste de servir» usa su propia escala.");
    const ratio = tot[3] / tot[0];
    $("#t-heat").textContent = `Por cada 100 € vendidos, servir a una gasolinera cuesta ${fmtN(tot[3], 1)} €; a una cadena regional, ${fmtN(tot[0], 1)} € (${fmtN(ratio, 1)} veces menos)`;
  }

  // ======================================================= 05 · Pareto y ballena
  function curva(node, ys, opts) {
    const W = widthOf(node), H = Math.round(Math.min(340, W * 0.72)), m = { t: 18, r: 14, b: 40, l: 46 };
    const svg = svgIn(node, W, H), iw = W - m.l - m.r, ih = H - m.t - m.b, n = ys.length;
    const ymin = opts.ymin ?? 0, ymax = opts.ymax;
    const X = f => m.l + f * iw, Y = v => m.t + ih * (1 - (v - ymin) / (ymax - ymin));
    niceTicks(ymin, ymax, 5).forEach(v => { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "grid" }, svg); el("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end", "font-size": 11, class: "t2 tn" }, svg, fmtN(v * 100, 0) + " %"); });
    [0, .2, .4, .6, .8, 1].forEach(f => el("text", { x: X(f), y: H - m.b + 18, "text-anchor": "middle", "font-size": 11, class: "t2 tn" }, svg, fmtN(f * 100, 0) + " %"));
    el("text", { x: m.l + iw / 2, y: H - 4, "text-anchor": "middle", "font-size": 11, class: "t3" }, svg, opts.xlab);
    el("line", { x1: m.l, x2: W - m.r, y1: Y(Math.max(0, ymin)), y2: Y(Math.max(0, ymin)), class: "axis" }, svg);
    if (opts.under) opts.under(svg, X, Y, ih, m);
    const step = Math.max(1, Math.floor(n / 600));
    let d = `M${X(0)},${Y(0)}`; for (let i = 0; i < n; i += step) d += `L${X((i + 1) / n)},${Y(ys[i])}`; d += `L${X(1)},${Y(ys[n - 1])}`;
    el("path", { d: d + `L${X(1)},${Y(Math.max(0, ymin))}L${X(0)},${Y(Math.max(0, ymin))}Z`, style: "fill:var(--accent-soft);opacity:.7" }, svg);
    (opts.series || []).forEach(sr => { let d2 = `M${X(0)},${Y(0)}`; for (let i = 0; i < sr.ys.length; i += step) d2 += `L${X((i + 1) / sr.ys.length)},${Y(sr.ys[i])}`; el("path", { d: d2, style: `fill:none;stroke:${sr.color};stroke-width:2;stroke-linejoin:round` }, svg); });
    el("path", { d, style: "fill:none;stroke:var(--accent);stroke-width:2.2;stroke-linejoin:round" }, svg);
    if (opts.over) opts.over(svg, X, Y);
    const cx = el("line", { y1: m.t, y2: m.t + ih, class: "axis", style: "display:none" }, svg);
    const dot = el("circle", { r: 4.5, style: "fill:var(--accent);stroke:var(--card);stroke-width:2;display:none" }, svg);
    const hitR = el("rect", { x: m.l, y: m.t, width: iw, height: ih, style: "fill:transparent" }, svg);
    hitR.addEventListener("pointermove", e => {
      const b = svg.getBoundingClientRect(), fx = ((e.clientX - b.left) * W / b.width - m.l) / iw, i = Math.max(0, Math.min(n - 1, Math.round(fx * n) - 1));
      const xx = X((i + 1) / n); cx.setAttribute("x1", xx); cx.setAttribute("x2", xx); cx.style.display = ""; dot.setAttribute("cx", xx); dot.setAttribute("cy", Y(ys[i])); dot.style.display = "";
      showTip(e, opts.tip(i), opts.tipTitle(i));
    });
    hitR.addEventListener("pointerleave", () => { cx.style.display = dot.style.display = "none"; hideTip(); });
    return svg;
  }
  function acumulado(vals, desc = true) {
    const o = Array.from(vals).sort((a, b) => desc ? b - a : a - b), t = o.reduce((a, b) => a + b, 0), out = new Float64Array(o.length);
    let c = 0; o.forEach((v, i) => { c += v; out[i] = c / t; }); return out;
  }
  function renderConcentracion() {
    const par = acumulado(netas), top = Math.round(N * 0.2) - 1;
    curva($("#c-pareto"), par, {
      ymax: 1, xlab: "% de clientes, de mayor a menor venta",
      under: (svg, X, Y) => el("line", { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), style: "stroke:var(--axis);stroke-width:1" }, svg),
      over: (svg, X, Y) => {
        el("line", { x1: X(.2), x2: X(.2), y1: Y(0), y2: Y(par[top]), style: "stroke:var(--accent);stroke-width:1" }, svg);
        el("circle", { cx: X(.2), cy: Y(par[top]), r: 5, style: "fill:var(--accent);stroke:var(--card);stroke-width:2" }, svg);
        el("text", { x: X(.2) + 10, y: Y(par[top]) + 18, "font-size": 12, "font-weight": 600 }, svg, X(1) - X(.2) > 290 ? `20 % de clientes → ${pct(par[top])} de las ventas` : `20 % → ${pct(par[top])}`);
        el("text", { x: X(.62), y: Y(.5) + 18, "font-size": 11, class: "t3" }, svg, "reparto igualitario");
      },
      tip: i => [{ l: "Ventas acumuladas", v: pct(par[i]), strong: true }], tipTitle: i => `Primer ${pct((i + 1) / N)} de clientes (${fmtN(i + 1)})`,
    });
    const ball = acumulado(margen), k = N - S.clientes_no_rentables - 1, peak = ball[k];
    curva($("#c-ballena"), ball, {
      ymax: Math.ceil(peak * 10 + 0.5) / 10, xlab: "% de clientes, del más al menos rentable",
      under: (svg, X, Y, ih, m) => {
        el("rect", { x: X((k + 1) / N), y: m.t, width: X(1) - X((k + 1) / N), height: ih, style: "fill:var(--neg);opacity:.08" }, svg);
        el("line", { x1: m.l, x2: X(1), y1: Y(1), y2: Y(1), style: "stroke:var(--ink-3);stroke-width:1" }, svg);
        if (X(1) - m.l > 420) el("text", { x: m.l + 6, y: Y(1) - 6, "font-size": 11, class: "t2" }, svg, "100 % = margen total");
      },
      over: (svg, X, Y) => {
        const ym = Y(peak * 0.38);
        el("text", { x: X(1) - 8, y: ym, "text-anchor": "end", "font-size": 11.5, "font-weight": 600, style: "fill:var(--neg)" }, svg, `${fmtN(S.clientes_no_rentables)} no rentables`);
        el("text", { x: X(1) - 8, y: ym + 15, "text-anchor": "end", "font-size": 11, class: "t2" }, svg, `restan ${fmtN(-S.perdida_no_rentables / S.margen_cliente * 100, 0)} puntos`);
        el("circle", { cx: X((k + 1) / N), cy: Y(peak), r: 5, style: "fill:var(--accent);stroke:var(--card);stroke-width:2" }, svg);
        el("text", { x: X((k + 1) / N) - 10, y: Y(peak) - 10, "text-anchor": "end", "font-size": 12, "font-weight": 600 }, svg, `Pico: ${pct(peak, 0)} con ${fmtN(k + 1)} clientes`);
      },
      tip: i => [{ l: "Margen acumulado", v: pct(ball[i]), strong: true }], tipTitle: i => `Los ${fmtN(i + 1)} clientes más rentables (${pct((i + 1) / N)})`,
    });
    let c50 = 0; while (ball[c50] < 0.5) c50++;
    $("#f-conc").textContent = `Basta el ${pct((c50 + 1) / N)} de los clientes (${fmtN(c50 + 1)}) para reunir la mitad del margen. Los clientes rentables generan el ${pct(peak, 0)} del margen total y los no rentables restan ${eur(-S.perdida_no_rentables)}.`;
  }

  // ======================================================= 06 · mapa (small multiples)
  let mapaPuntos = [];
  function renderMapa() {
    const box = $("#c-mapa"); box.textContent = "";
    const lg = $("#lg-mapa"); lg.textContent = "";
    [["var(--pos)", "Rentable"], ["var(--neg)", "No rentable"]].forEach(([c, t]) => { const sp = h("span", "", lg); const i = h("i", "dot", sp); i.style.background = c; sp.append(t); });
    const lx = Array.from(netas).map(v => Math.log10(v));
    const xmin = Math.floor(Math.min(...lx)), xmax = Math.ceil(Math.max(...lx)), ymin = -40, ymax = 20;
    let fuera = 0; mapaPuntos = [];
    seg.forEach((g, s) => {
      const cell = h("div", "", box), W = widthOf(cell), H = Math.round(W * 0.62) + 16, m = { t: 50, r: 10, b: 30, l: 40 };
      const svg = svgIn(cell, W, H), iw = W - m.l - m.r, ih = H - m.t - m.b;
      const X = v => m.l + (Math.log10(v) - xmin) / (xmax - xmin) * iw, Y = v => m.t + ih * (1 - (v - ymin) / (ymax - ymin));
      el("rect", { x: 0, y: 4, width: 10, height: 10, rx: 3, style: `fill:${segVar(s)}` }, svg);
      const tt = el("text", { x: 16, y: 13.5, "font-size": 13, "font-weight": 600 }, svg, g.nombre);
      el("text", { x: 16, y: 31, "font-size": 12.5, class: "t2" }, svg, `${pct(g.noRent / g.n, 0)} no rentables · ${fmtN(g.n)} clientes`);
      [-40, -20, 0, 20].forEach(v => { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: v === 0 ? "axis" : "grid" }, svg); el("text", { x: m.l - 6, y: Y(v) + 4, "text-anchor": "end", "font-size": 10.5, class: "t2 tn" }, svg, fmtN(v, 0)); });
      for (let e = xmin; e <= xmax; e++) el("text", { x: m.l + (e - xmin) / (xmax - xmin) * iw, y: H - m.b + 20, "text-anchor": "middle", "font-size": 10.5, class: "t2 tn" }, svg, e >= 6 ? fmtN(10 ** (e - 6), 0) + " M€" : e >= 3 ? fmtN(10 ** (e - 3), 0) + " mil €" : fmtN(10 ** e, 0) + " €");
      const pts = [], gp = el("g", {}, svg);
      for (let i = 0; i < N; i++) if (B.D.segmento[i] === s) {
        let r = margen[i] / netas[i] * 100; if (r < ymin || r > ymax) fuera++;
        r = Math.max(ymin, Math.min(ymax, r));
        const px = X(netas[i]), py = Y(r);
        pts.push({ i, px, py });
        el("circle", { cx: px.toFixed(1), cy: py.toFixed(1), r: 2.6, style: `fill:var(--${margen[i] < 0 ? "neg" : "pos"});opacity:.62` }, gp);
      }
      const ring = el("circle", { r: 6, style: "fill:none;stroke:var(--ink);stroke-width:1.5;display:none" }, svg);
      const hit = el("rect", { x: m.l, y: m.t, width: iw, height: ih, style: "fill:transparent;cursor:pointer" }, svg);
      const near = e => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width, y = (e.clientY - b.top) * H / b.height; let best = null, bd = 18 * 18; pts.forEach(p => { const d = (p.px - x) ** 2 + (p.py - y) ** 2; if (d < bd) { bd = d; best = p; } }); return best; };
      hit.addEventListener("pointermove", e => {
        const p = near(e); if (!p) { ring.style.display = "none"; hideTip(); return; }
        ring.setAttribute("cx", p.px); ring.setAttribute("cy", p.py); ring.style.display = "";
        showTip(e, [{ l: "Margen cliente", v: eur(margen[p.i]), strong: true }, { l: "Ventas netas", v: eur(netas[p.i]) }, { l: "Por cada 100 €", v: eur(margen[p.i] / netas[p.i] * 100, 2) }, { l: "Pulsa para ver su ficha" }], ids[p.i]);
      });
      hit.addEventListener("pointerleave", () => { ring.style.display = "none"; hideTip(); });
      hit.addEventListener("click", e => { const p = near(e); if (p) { mostrarCliente(p.i); document.getElementById("explorador").scrollIntoView(); } });
    });
    $("#f-mapa").textContent = `Eje vertical: margen cliente por cada 100 € de ventas netas. ${fmtN(fuera)} clientes con valores fuera del rango −40 € / +20 € se dibujan en el borde del gráfico.`;
  }

  // ======================================================= 06b · servicio intensivo
  function renderIntens() {
    const node = $("#c-intens"), W = widthOf(node), L = W < 560 ? 110 : 200, bh = 22, H = 2 * (2 * bh + 34) + 10;
    const svg = svgIn(node, W, H);
    const lg = $("#lg-intens"); lg.textContent = "";
    [["var(--neutral)", "Servicio estándar"], ["var(--accent)", "Servicio intensivo"]].forEach(([c, t]) => { const sp = h("span", "", lg); const i = h("i", "", sp); i.style.background = c; sp.append(t); });
    const stats = [0, 1].map(s => [false, true].map(it => { let n = 0, neg = 0; for (let i = 0; i < N; i++) if (B.D.segmento[i] === s && !!B.D.servicio_intensivo[i] === it) { n++; if (margen[i] < 0) neg++; } return { n, neg, p: n ? neg / n : 0 }; }));
    const max = Math.max(...stats.flat().map(x => x.p)), iw = W - L - (W < 560 ? 128 : 160);
    stats.forEach((par, r) => {
      const y0 = 8 + r * (2 * bh + 34);
      el("text", { x: 0, y: y0 + bh + 4, "font-size": 13, "font-weight": 600 }, svg, W < 560 ? SEG[r].split(" ")[0] : SEG[r]);
      par.forEach((st, j) => {
        const y = y0 + j * (bh + 4), w = Math.max(2, st.p / max * iw);
        const rc = el("rect", { x: L, y, width: w, height: bh, rx: 3, style: `fill:${j ? "var(--accent)" : "var(--neutral)"}`, tabindex: 0, class: "hit" }, svg);
        hover(rc, e => showTip(e, [{ l: "No rentables", v: pct(st.p), strong: true }, { l: "Clientes", v: `${fmtN(st.neg)} de ${fmtN(st.n)}` }], `${SEG[r]} · ${j ? "servicio intensivo" : "servicio estándar"}`));
        el("text", { x: L + w + 8, y: y + bh / 2 + 4.5, "font-size": 12.5, "font-weight": j ? 700 : 500, class: "tn" + (j ? "" : " t2") }, svg, `${pct(st.p)} · ${fmtN(st.neg)} de ${fmtN(st.n)}`);
      });
    });
    const sup = stats[1];
    $("#t-intens").textContent = `Entre los supermercados con servicio intensivo, el ${pct(sup[1].p, 0)} no es rentable, frente al ${pct(sup[0].p)} del resto`;
  }

  // ======================================================= 07 · explorador
  let actual = 0;
  const corto = n => ({ "Gestión de pedidos": "Pedidos", "Almacén y preparación": "Almacén", "Fuerza comercial": "Comercial", "Atención al cliente": "Atención",
    "Almacén e instalaciones": "Amort. almacén", "Flota de reparto": "Amort. flota", "Sistemas ERP/EDI": "Amort. sistemas", "Coste del crédito": "Crédito",
    "Margen de contribución": "Contribución" })[n] || n;
  function etiqueta(f, small) { if (small) return (f.tot ? "" : "− ") + corto(f.l); return (f.tot ? "" : "− ") + (f.tipo === "CAPEX" ? "Amort. " + f.l.charAt(0).toLowerCase() + f.l.slice(1) : f.l); }
  function waterfallH(node, filas, hid) {
    const W = widthOf(node), small = W < 560, L = small ? 104 : 210, R = small ? 70 : 92, rh = small ? 20 : 22, gap = 6;
    const H = filas.length * (rh + gap) + 10, svg = svgIn(node, W, H); hatchDefs(svg, hid, "var(--neg-tint)", "var(--neg)");
    let run = 0, mn = 0, mx = 0;
    filas.forEach(f => { if (f.tot) run = f.v; else run += f.v; mn = Math.min(mn, run); mx = Math.max(mx, run, f.v); });
    const iw = W - L - R, X = v => L + (v - mn) / (mx - mn || 1) * iw;
    el("line", { x1: X(0), x2: X(0), y1: 0, y2: H - 4, class: "axis" }, svg);
    run = 0;
    filas.forEach((f, k) => {
      const y = 4 + k * (rh + gap); let a, b;
      if (f.tot) { a = 0; b = f.v; run = f.v; } else { a = run; b = run + f.v; run = b; }
      const fill = f.tot ? (f.v < 0 ? "var(--neg)" : "var(--accent)") : f.tipo === "CAPEX" ? `url(#${hid})` : (f.tipo === "Crédito" || f.tipo === "Estructura") ? "var(--neutral)" : "var(--neg-tint)";
      const r = el("rect", { x: X(Math.min(a, b)), y, width: Math.max(1.5, Math.abs(X(b) - X(a))), height: rh, rx: 3, style: `fill:${fill};stroke:${f.tipo === "CAPEX" ? "var(--neg)" : "none"}`, tabindex: 0, class: "hit" }, svg);
      hover(r, e => showTip(e, [{ l: f.l, v: eur(f.v), strong: true }, ...(f.tipo ? [{ l: "Tipo", v: f.tipo }] : [])]));
      el("text", { x: L - 10, y: y + rh / 2 + 4.5, "text-anchor": "end", "font-size": small ? 11 : 12.5, "font-weight": f.tot ? 700 : 400, class: f.tot ? "" : "t2" }, svg, etiqueta(f, small));
      el("text", { x: W, y: y + rh / 2 + 4.5, "text-anchor": "end", "font-size": small ? 11 : 12.5, "font-weight": f.tot ? 700 : 500, class: "tn", style: f.tot && f.v < 0 ? "fill:var(--neg)" : "" }, svg, f.fmt ? f.fmt(f.v) : eur(f.v));
    });
  }
  function cascadaCliente(i) {
    const filas = [{ l: "Margen bruto", v: B.R.margen_bruto[i], tot: true }];
    partidas.forEach(p => filas.push({ l: p.nombre, v: -p.costes[i], tipo: p.tipo }));
    filas.push({ l: "Margen cliente", v: margen[i], tot: true });
    waterfallH($("#c-cliente"), filas, "hatch-neg2");
    $("#f-cliente").textContent = `Ventas netas ${eur(netas[i])} − coste de la mercancía ${eur(B.I.coste_mercancia[i])} = margen bruto ${eur(B.R.margen_bruto[i])}. Barras rayadas: amortización del CAPEX.`;
  }
  function mostrarCliente(i) {
    actual = i; $("#ex-id").value = ids[i];
    const f = $("#ex-ficha"); f.textContent = "";
    h("div", "id", f, ids[i]);
    const sg = h("div", "seg", f); const sw = h("i", "", sg); sw.style.background = segVar(B.D.segmento[i]); sg.append(SEG[B.D.segmento[i]]);
    const dl = h("dl", "", f), add = (t, v) => { h("dt", "", dl, t); h("dd", "", dl, v); };
    add("Zona", B.D.rural[i] ? "Rural" : "Urbana"); add("Servicio intensivo", B.D.servicio_intensivo[i] ? "Sí" : "No"); add("Pedido electrónico (EDI)", B.D.pedido_edi[i] ? "Sí" : "No");
    add("Ventas netas", eur(netas[i])); add("Descuento", pct(B.D.descuento_pct[i])); add("Pedidos al año", fmtN(B.D.pedidos[i]));
    add("Ticket medio", eur(netas[i] / B.D.pedidos[i])); add("Entregas al año", fmtN(B.I.entregas[i], 1)); add("Visitas al año", fmtN(B.D.visitas[i]) + (B.D.visitas_en_exceso[i] ? " (en exceso)" : ""));
    add("Incidencias", fmtN(B.D.incidencias[i])); add("Días de cobro", fmtN(B.D.dias_cobro[i], 0));
    const res = h("div", "res", f); h("div", "tl muted", res, "Margen cliente");
    const v = h("div", "v", res, eur(margen[i])); if (margen[i] < 0) v.style.color = "var(--neg)";
    h("span", "pill " + (margen[i] < 0 ? "neg" : "pos"), res, margen[i] < 0 ? "No rentable" : "Rentable");
    const g = B.D.segmento[i], rs = []; for (let j = 0; j < N; j++) if (B.D.segmento[j] === g) rs.push(margen[j] / netas[j] * 100);
    rs.sort((a, b) => a - b);
    h("p", "foot", res, `${eur(margen[i] / netas[i] * 100, 2)} por cada 100 € vendidos. Mediana de su segmento: ${eur(rs[Math.floor(rs.length / 2)], 2)}.`);
    cascadaCliente(i);
  }
  function initExplorer() {
    const sel = $("#ex-seg"); SEG.forEach((s, k) => { const o = h("option", "", sel, s); o.value = k; });
    const fillList = () => { const dl = $("#ex-lista"); dl.textContent = ""; const s = +sel.value; for (let i = 0; i < N; i++) if (s < 0 || B.D.segmento[i] === s) { const o = document.createElement("option"); o.value = ids[i]; dl.appendChild(o); } };
    fillList(); sel.addEventListener("change", () => { fillList(); azar(true); });
    $("#ex-id").addEventListener("change", e => { const k = ids.indexOf(e.target.value.trim().toUpperCase()); if (k >= 0) mostrarCliente(k); });
    const azar = neg => { const s = +sel.value, pool = []; for (let i = 0; i < N; i++) if ((s < 0 || B.D.segmento[i] === s) && (margen[i] < 0) === neg) pool.push(i); if (pool.length) mostrarCliente(pool[Math.floor(Math.random() * pool.length)]); };
    $("#ex-rand-neg").addEventListener("click", () => azar(true)); $("#ex-rand-pos").addEventListener("click", () => azar(false));
    let ejemplo = 0; for (let i = 0; i < N; i++) if (B.D.segmento[i] === 1 && B.D.servicio_intensivo[i] && margen[i] < 0) { ejemplo = i; break; }
    mostrarCliente(ejemplo);
  }

  // ======================================================= 08 · simulador
  const presetNombres = { base: "Caso base", pedido_minimo_150: "Pedido mínimo 150 €", ajustar_visitas: "Ajustar visitas", recargo_urgencia_15: "Recargo 15 €", combinado: "Combinado" };
  function palancas() { return { pedido_minimo: +$("#p-min").value, ajustar_visitas: $("#p-vis").checked, recargo_urgencia: +$("#p-rec").value }; }
  let simPend = false;
  function simular() {
    if (simPend) return; simPend = true;
    requestAnimationFrame(() => {
      simPend = false;
      const pal = palancas(), E = Modelo.escenario(B, P, pal), s0 = S, s1 = E.S;
      $("#v-min").textContent = pal.pedido_minimo ? eur(pal.pedido_minimo) : "sin mínimo";
      $("#v-rec").textContent = eur(pal.recargo_urgencia);
      const box = $("#sim-kpis"); box.textContent = "";
      const cts = x => x.opex + x.amortizacion + x.coste_credito;
      [["Margen cliente", s0.margen_cliente, s1.margen_cliente, "eur", 1], ["EBIT", s0.ebit, s1.ebit, "eur", 1],
       ["Clientes no rentables", s0.pct_no_rentables, s1.pct_no_rentables, "pct", -1], ["Coste de servir", cts(s0), cts(s1), "eur", -1]].forEach(([l, a, b, t, good]) => {
        const d = h("div", "sk", box); h("div", "l", d, l); h("div", "v", d, t === "eur" ? eurM(b) : pct(b));
        const dv = b - a, cls = Math.abs(dv) < 1e-9 ? "eq" : (dv * good > 0 ? "up" : "down");
        h("div", "d " + cls, d, Math.abs(dv) < 1e-9 ? "igual que el caso base" : (dv > 0 ? "+" : "−") + (t === "eur" ? eur(Math.abs(dv)) : fmtN(Math.abs(dv) * 100, 1) + " puntos"));
      });
      const lg = $("#lg-sim"); lg.textContent = "";
      [["var(--ink-3)", "Caso base"], ["var(--accent)", "Escenario"]].forEach(([c, t]) => { const sp = h("span", "", lg); const i = h("i", "line", sp); i.style.background = c; sp.append(t); });
      const b0 = acumulado(margen), b1 = acumulado(E.R.margen);
      const tot0 = S.margen_cliente, tot1 = s1.margen_cliente, sc = tot1 / tot0;
      const ys1 = b1.map(v => v * sc), ymax = Math.ceil(Math.max(...b0, ...ys1) * 10 + .5) / 10;
      curva($("#c-sim"), ys1, {
        ymax, xlab: widthOf($("#c-sim")) < 560 ? "% de clientes · eje: % del margen base" : "% de clientes, del más al menos rentable · eje: % del margen del caso base",
        series: [{ ys: b0, color: "var(--ink-3)" }],
        under: (svg, X, Y, ih, m) => el("line", { x1: m.l, x2: X(1), y1: Y(1), y2: Y(1), style: "stroke:var(--ink-3);stroke-width:1" }, svg),
        tip: i => [{ l: "Escenario", v: pct(ys1[i]), color: "var(--accent)", strong: true }, { l: "Caso base", v: pct(b0[i]), color: "var(--ink-3)" }],
        tipTitle: i => `Los ${fmtN(i + 1)} clientes más rentables`,
      });
      const match = Object.entries(PY.escenarios).find(([, v]) => (v.palancas.pedido_minimo || 0) === pal.pedido_minimo && !!v.palancas.ajustar_visitas === pal.ajustar_visitas && (v.palancas.recargo_urgencia || 0) === pal.recargo_urgencia);
      $("#sim-check").textContent = match
        ? `Escenario «${presetNombres[match[0]]}» verificado: Python ${eur(match[1].margen_cliente, 2)} · navegador ${eur(s1.margen_cliente, 2)} · diferencia ${eur(Math.abs(match[1].margen_cliente - s1.margen_cliente), 2)}.`
        : "Escenario libre: se calcula con el mismo modelo que ya coincide con Python en los cinco escenarios de referencia.";
    });
  }
  function initSim() {
    ["#p-min", "#p-rec"].forEach(s => $(s).addEventListener("input", simular)); $("#p-vis").addEventListener("change", simular);
    let nv = 0; for (let i = 0; i < N; i++) nv += B.D.visitas_en_exceso[i];
    $("#h-vis").textContent = `Afecta a ${fmtN(nv)} clientes pequeños que reciben ${fmtN(P.FACTOR_VISITAS_EXCESO, 1)} veces las visitas habituales.`;
    const box = $("#presets");
    Object.entries(PY.escenarios).forEach(([k, v]) => {
      const b = h("button", "ghost", box, presetNombres[k] || k); b.type = "button";
      b.addEventListener("click", () => { $("#p-min").value = v.palancas.pedido_minimo || 0; $("#p-vis").checked = !!v.palancas.ajustar_visitas; $("#p-rec").value = v.palancas.recargo_urgencia || 0; simular(); });
    });
    simular();
  }

  // ======================================================= 09 · validaciones
  function renderValid() {
    const box = $("#validaciones"); box.textContent = "";
    const ul = h("ul", "checks", box), add = (ok, t, d) => { const li = h("li", "", ul); h("span", ok ? "ok" : "ko", li, ok ? "✓" : "✕"); const s = h("span", "", li, t); h("small", "", s, d); };
    const py = PY.resumen;
    const dif = Math.abs(py.margen_cliente - S.margen_cliente), difN = py.clientes_no_rentables - S.clientes_no_rentables;
    add(dif < 0.01, "Web = Python · margen cliente", `navegador ${eur(S.margen_cliente, 2)} · Python ${eur(py.margen_cliente, 2)}`);
    add(difN === 0, "Web = Python · clientes no rentables", `${fmtN(S.clientes_no_rentables)} en ambos cálculos`);
    const comb = PY.escenarios.combinado, ec = Modelo.escenario(B, P, comb.palancas).S;
    add(Math.abs(ec.margen_cliente - comb.margen_cliente) < 0.01, "Web = Python · escenario combinado", `diferencia ${eur(Math.abs(ec.margen_cliente - comb.margen_cliente), 2)}`);
    PY.validaciones.forEach(v => add(v.ok, "Python · " + v.comprobacion, v.detalle));
    h("p", "foot", box, `${PY.validaciones.length} comprobaciones de src/03_validar.py y 3 cotejos calculados ahora en tu navegador. El Excel incluye su propia hoja «Validación».`);
  }

  // ======================================================= arranque
  function renderAll() {
    renderKpis(); renderMix(); tablaSeg(); renderCascada(); tablaPL(); renderCapex(); renderSankey(); tablaTarifas(); renderHeat();
    renderConcentracion(); renderMapa(); renderIntens(); cascadaCliente(actual); renderValid();
  }
  renderAll(); initExplorer(); initSim();
  let lastW = window.innerWidth, tmr;
  window.addEventListener("resize", () => { clearTimeout(tmr); tmr = setTimeout(() => { if (Math.abs(window.innerWidth - lastW) > 30) { lastW = window.innerWidth; renderAll(); simular(); } }, 150); });
  $("#tema").addEventListener("click", () => {
    const d = document.documentElement, dark = d.getAttribute("data-theme") ? d.getAttribute("data-theme") === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    d.setAttribute("data-theme", dark ? "light" : "dark");
  });
})();
