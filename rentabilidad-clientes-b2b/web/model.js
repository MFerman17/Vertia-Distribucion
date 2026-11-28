/* Modelo de rentabilidad por cliente — réplica en JavaScript de src/modelo.py.
   Se usa en la web (simulador y explorador) y se contrasta con los resultados de Python
   en tests/test_modelo_js.js. Mismas fórmulas, mismos supuestos (vienen de config.py). */
(function (root) {
  "use strict";

  // Redondeo «al par» (banker's rounding), igual que numpy.round
  function roundHalfEven(x) {
    const r = Math.round(x);
    return Math.abs(x % 1) === 0.5 ? 2 * Math.round(x / 2) : r;
  }

  function inductores(D, P, recargo) {
    const n = D.ventas_brutas.length, o = {};
    ["ventas_netas", "coste_mercancia", "entregas_urgentes", "ingreso_recargo", "lineas", "pedidos_pond", "entregas", "entregas_pond"]
      .forEach(k => (o[k] = new Float64Array(n)));
    for (let i = 0; i < n; i++) {
      const vb = D.ventas_brutas[i], ped = D.pedidos[i], intens = D.servicio_intensivo[i];
      const netas = vb * (1 - D.descuento_pct[i]);
      const urg = intens ? ped * P.ENTREGAS_URGENTES_POR_PEDIDO : 0;
      const ent = ped * (D.segmento[i] === 0 ? P.FACTOR_ENTREGAS_CADENA : 1) + urg;
      o.ventas_netas[i] = netas;
      o.coste_mercancia[i] = vb * (1 - P.MARGEN_TARIFA);
      o.entregas_urgentes[i] = urg;
      o.ingreso_recargo[i] = urg * (recargo || 0);
      o.lineas[i] = ped * P.LINEAS_FIJAS_POR_PEDIDO + netas / P.EUROS_POR_LINEA;
      o.pedidos_pond[i] = ped * (D.pedido_edi[i] ? P.PESO_PEDIDO_EDI : 1);
      o.entregas[i] = ent;
      o.entregas_pond[i] = ent * (D.rural[i] ? P.FACTOR_ENTREGA_RURAL : 1) * (intens ? P.FACTOR_ENTREGA_INTENSIVO : 1);
    }
    return o;
  }

  function driver(D, I, nombre) { return nombre === "visitas" || nombre === "incidencias" ? D[nombre] : I[nombre]; }
  function suma(a) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; }

  // Coste unitario = importe anual / total del inductor
  function tarifas(D, I, P) {
    return P.PARTIDAS.map(p => {
      const total = suma(driver(D, I, p.inductor));
      return Object.assign({}, p, { total_inductor: total, coste_unitario: p.importe_anual / total });
    });
  }

  function asignar(D, I, T, P) {
    const n = D.ventas_brutas.length;
    const costes = T.map(t => { const d = driver(D, I, t.inductor), a = new Float64Array(n); for (let i = 0; i < n; i++) a[i] = d[i] * t.coste_unitario; return a; });
    const R = { costes, devoluciones: new Float64Array(n), margen_bruto: new Float64Array(n), opex: new Float64Array(n), amort: new Float64Array(n),
      contribucion: new Float64Array(n), credito: new Float64Array(n), margen: new Float64Array(n) };
    for (let i = 0; i < n; i++) {
      const netas = I.ventas_netas[i];
      const dev = netas * D.devolucion_pct[i] * P.PERDIDA_DEVOLUCIONES;
      let opex = dev, amort = 0;
      T.forEach((t, k) => { if (t.tipo === "OPEX") opex += costes[k][i]; else amort += costes[k][i]; });
      const mb = netas - I.coste_mercancia[i] + I.ingreso_recargo[i];
      const contrib = mb - opex - amort;
      const cred = netas * D.dias_cobro[i] / 365 * P.COSTE_CAPITAL;
      R.devoluciones[i] = dev; R.margen_bruto[i] = mb; R.opex[i] = opex; R.amort[i] = amort;
      R.contribucion[i] = contrib; R.credito[i] = cred; R.margen[i] = contrib - cred;
    }
    return R;
  }

  function resumen(D, I, R, P) {
    const n = D.ventas_brutas.length;
    const vn = suma(I.ventas_netas), contrib = suma(R.contribucion);
    let noRent = 0, perdida = 0;
    for (let i = 0; i < n; i++) if (R.margen[i] < 0) { noRent++; perdida += R.margen[i]; }
    const orden = Array.from(I.ventas_netas).sort((a, b) => b - a);
    const top = Math.round(n * 0.2);
    let st = 0; for (let i = 0; i < top; i++) st += orden[i];
    return {
      clientes: n, ventas_brutas: suma(D.ventas_brutas), ventas_netas: vn, coste_mercancia: suma(I.coste_mercancia),
      ingreso_recargo: suma(I.ingreso_recargo), margen_bruto: suma(R.margen_bruto), opex: suma(R.opex), amortizacion: suma(R.amort),
      margen_contribucion: contrib, estructura: P.ESTRUCTURA, ebit: contrib - P.ESTRUCTURA, coste_credito: suma(R.credito),
      margen_cliente: suma(R.margen), clientes_no_rentables: noRent, pct_no_rentables: noRent / n,
      perdida_no_rentables: perdida, ganancia_rentables: suma(R.margen) - perdida, pct_ventas_top20: st / vn,
    };
  }

  function base(D, P) {
    const I = inductores(D, P, 0), T = tarifas(D, I, P), R = asignar(D, I, T, P);
    return { D, I, T, R, S: resumen(D, I, R, P) };
  }

  // Escenario: OPEX con coste unitario fijo (variable); amortización total fija, repartida de nuevo
  function escenario(B, P, pal) {
    pal = pal || {};
    const D0 = B.D, n = D0.ventas_brutas.length;
    const D = Object.assign({}, D0, { pedidos: Float64Array.from(D0.pedidos), incidencias: Float64Array.from(D0.incidencias), visitas: Float64Array.from(D0.visitas) });
    const min = pal.pedido_minimo || 0;
    if (min > 0) for (let i = 0; i < n; i++) {
      const netas = D0.ventas_brutas[i] * (1 - D0.descuento_pct[i]);
      const nuevo = Math.min(D0.pedidos[i], Math.max(1, roundHalfEven(netas / min)));
      D.incidencias[i] = D0.incidencias[i] * nuevo / D0.pedidos[i];
      D.pedidos[i] = nuevo;
    }
    if (pal.ajustar_visitas) for (let i = 0; i < n; i++) if (D0.visitas_en_exceso[i]) D.visitas[i] = roundHalfEven(D0.visitas[i] / P.FACTOR_VISITAS_EXCESO);
    const I = inductores(D, P, pal.recargo_urgencia || 0);
    const T = B.T.map(t => {
      if (t.tipo === "OPEX") return t;
      const total = suma(driver(D, I, t.inductor));
      return Object.assign({}, t, { total_inductor: total, coste_unitario: t.importe_anual / total });
    });
    const R = asignar(D, I, T, P);
    return { D, I, T, R, S: resumen(D, I, R, P) };
  }

  const api = { base, escenario, resumen, roundHalfEven };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Modelo = api;
})(this);
