"""Modelo de rentabilidad por cliente: simulación, costes por actividad (ABC) y escenarios.

Cada función hace un único paso y devuelve un DataFrame o un diccionario, para poder
auditar el cálculo paso a paso (los scripts 01-06 llaman a estas funciones en orden).
"""
import numpy as np
import pandas as pd
import config as C


def simular_clientes() -> pd.DataFrame:
    """Genera los inductores de actividad de cada cliente (datos ficticios)."""
    rng = np.random.default_rng(C.SEMILLA)
    N = C.N_CLIENTES
    a = lambda lista: np.array(lista)
    seg = rng.choice(4, N, p=C.PESO_SEGMENTO)

    # Ventas a precio de tarifa: distribución lognormal (pocos clientes grandes, muchos pequeños)
    ventas_brutas = np.exp(np.log(a(C.VENTAS_MEDIANA)[seg]) + a(C.VENTAS_DISPERSION)[seg] * rng.standard_normal(N))
    intensivo = rng.random(N) < a(C.PROB_SERVICIO_INTENSIVO)[seg]

    # Descuento: base del segmento + extra creciente con el tamaño del cliente
    percentil = pd.Series(ventas_brutas).rank(pct=True).values
    descuento = np.clip(a(C.DESCUENTO_BASE)[seg] + C.DESCUENTO_POR_TAMANO * percentil**3 + rng.normal(0, 0.006, N), 0, 0.16)
    descuento = np.where(intensivo & (seg == 0), descuento + C.RAPPEL_CADENA_INTENSIVA, descuento)
    ventas_netas = ventas_brutas * (1 - descuento)

    pedidos = np.maximum(np.round(ventas_netas / (a(C.TICKET_MEDIO)[seg] * np.exp(rng.normal(0, 0.25, N)))), C.PEDIDOS_MINIMOS)
    edi = rng.random(N) < a(C.PROB_EDI)[seg]
    rural = rng.random(N) < a(C.PROB_RURAL)[seg]

    visitas = a(C.VISITAS_ESTANDAR)[seg] * np.exp(rng.normal(0, 0.35, N))
    exceso = rng.random(N) < a(C.PROB_VISITAS_EXCESO)[seg]
    visitas = np.where(exceso, visitas * C.FACTOR_VISITAS_EXCESO, visitas)
    visitas = np.round(np.where(intensivo, visitas * C.FACTOR_VISITAS_INTENSIVO, visitas))

    incidencias = rng.poisson(pedidos * a(C.INCIDENCIAS_POR_PEDIDO)[seg])
    devolucion = np.clip(a(C.DEVOLUCION_MEDIA)[seg] + rng.normal(0, 0.008, N), 0, 0.08)
    dias_cobro = np.clip(a(C.DIAS_COBRO)[seg] + rng.normal(0, 8, N), 0, None)

    df = pd.DataFrame({
        "cliente": [f"C{i+1:04d}" for i in range(N)],
        "segmento": [C.SEGMENTOS[s] for s in seg],
        "zona": np.where(rural, "Rural", "Urbana"),
        "servicio_intensivo": intensivo,
        "visitas_en_exceso": exceso,
        "pedido_edi": edi,
        "ventas_brutas": ventas_brutas,
        "descuento_pct": descuento,
        "pedidos": pedidos,
        "visitas": visitas,
        "incidencias": incidencias.astype(float),
        "devolucion_pct": devolucion,
        "dias_cobro": dias_cobro,
    })
    return calcular_inductores(df)


def calcular_inductores(df: pd.DataFrame, recargo_urgencia: float = 0.0) -> pd.DataFrame:
    """Deriva los inductores ponderados a partir de pedidos y ventas.
    Se separa de la simulación para que los escenarios recalculen con las mismas reglas."""
    df = df.copy()
    cadena = df.segmento == C.SEGMENTOS[0]
    df["ventas_netas"] = df.ventas_brutas * (1 - df.descuento_pct)
    df["coste_mercancia"] = df.ventas_brutas * (1 - C.MARGEN_TARIFA)
    df["entregas_urgentes"] = np.where(df.servicio_intensivo, df.pedidos * C.ENTREGAS_URGENTES_POR_PEDIDO, 0.0)
    df["ingreso_recargo"] = df.entregas_urgentes * recargo_urgencia
    df["lineas"] = df.pedidos * C.LINEAS_FIJAS_POR_PEDIDO + df.ventas_netas / C.EUROS_POR_LINEA
    df["pedidos_pond"] = df.pedidos * np.where(df.pedido_edi, C.PESO_PEDIDO_EDI, 1.0)
    df["entregas"] = df.pedidos * np.where(cadena, C.FACTOR_ENTREGAS_CADENA, 1.0) + df.entregas_urgentes
    df["entregas_pond"] = (df.entregas * np.where(df.zona == "Rural", C.FACTOR_ENTREGA_RURAL, 1.0)
                           * np.where(df.servicio_intensivo, C.FACTOR_ENTREGA_INTENSIVO, 1.0))
    return df


def calcular_tarifas(df: pd.DataFrame) -> pd.DataFrame:
    """Coste unitario de cada partida = importe anual / total de su inductor."""
    filas = []
    for partida, (ind, importe) in C.OPEX.items():
        filas.append(dict(tipo="OPEX", partida=partida, inductor=ind, inversion=np.nan, vida_util=np.nan,
                          importe_anual=importe, total_inductor=df[ind].sum()))
    for partida, (ind, inversion, vida) in C.CAPEX.items():
        filas.append(dict(tipo="CAPEX", partida=partida, inductor=ind, inversion=inversion, vida_util=vida,
                          importe_anual=inversion / vida, total_inductor=df[ind].sum()))
    t = pd.DataFrame(filas)
    t["coste_unitario"] = t.importe_anual / t.total_inductor
    return t


def asignar_costes(df: pd.DataFrame, tarifas: pd.DataFrame) -> pd.DataFrame:
    """Reparte OPEX y amortizaciones con tarifas FIJAS y calcula el margen de cada cliente."""
    df = df.copy()
    for _, t in tarifas.iterrows():
        pref = "opex_" if t.tipo == "OPEX" else "amort_"
        df[pref + t.partida] = df[t.inductor] * t.coste_unitario
    df["opex_Devoluciones"] = df.ventas_netas * df.devolucion_pct * C.PERDIDA_DEVOLUCIONES
    opex_cols = [c for c in df.columns if c.startswith("opex_")]
    amort_cols = [c for c in df.columns if c.startswith("amort_")]
    df["margen_bruto"] = df.ventas_netas - df.coste_mercancia + df.ingreso_recargo
    df["opex_total"] = df[opex_cols].sum(axis=1)
    df["amort_total"] = df[amort_cols].sum(axis=1)
    df["margen_contribucion"] = df.margen_bruto - df.opex_total - df.amort_total
    df["coste_credito"] = df.ventas_netas * df.dias_cobro / 365 * C.COSTE_CAPITAL
    df["margen_cliente"] = df.margen_contribucion - df.coste_credito
    df["rentable"] = df.margen_cliente >= 0
    return df


def escenario(base: pd.DataFrame, tarifas: pd.DataFrame, pedido_minimo: float = 0.0,
              ajustar_visitas: bool = False, recargo_urgencia: float = 0.0) -> pd.DataFrame:
    """Simula tres palancas comerciales manteniendo las ventas y los costes unitarios del caso base.

    - pedido_minimo (€): los clientes con ticket inferior agrupan sus compras en menos pedidos.
    - ajustar_visitas: los clientes visitados en exceso vuelven a la frecuencia de su segmento.
    - recargo_urgencia (€): ingreso cobrado por cada entrega urgente.
    Supuestos clave: el OPEX es variable (se mantiene su coste unitario, así que baja si baja la
    actividad); la amortización del CAPEX es fija a corto plazo (el total no cambia: solo se
    reparte de nuevo según los inductores resultantes)."""
    d = base[["cliente", "segmento", "zona", "servicio_intensivo", "visitas_en_exceso", "pedido_edi", "ventas_brutas",
              "descuento_pct", "pedidos", "visitas", "incidencias", "devolucion_pct", "dias_cobro"]].copy()
    if pedido_minimo > 0:
        netas = d.ventas_brutas * (1 - d.descuento_pct)
        nuevos = np.minimum(d.pedidos, np.maximum(1, np.round(netas / pedido_minimo)))
        d["incidencias"] = d.incidencias * nuevos / d.pedidos      # incidencias proporcionales a los pedidos
        d["pedidos"] = nuevos
    if ajustar_visitas:
        d["visitas"] = np.where(d.visitas_en_exceso, np.round(d.visitas / C.FACTOR_VISITAS_EXCESO), d.visitas)
    d = calcular_inductores(d, recargo_urgencia)
    t = tarifas.copy()
    capex = t.tipo == "CAPEX"
    t.loc[capex, "total_inductor"] = [d[i].sum() for i in t.loc[capex, "inductor"]]
    t.loc[capex, "coste_unitario"] = t.loc[capex, "importe_anual"] / t.loc[capex, "total_inductor"]
    return asignar_costes(d, t)


def resumen(df: pd.DataFrame) -> dict:
    """Cuenta de resultados agregada y KPI principales."""
    T = lambda c: float(df[c].sum())
    contrib = T("margen_contribucion")
    orden_ventas = df.sort_values("ventas_netas", ascending=False)
    top20 = int(round(len(df) * 0.2))
    return dict(
        clientes=len(df), ventas_brutas=T("ventas_brutas"), descuentos=T("ventas_brutas") - T("ventas_netas"),
        ventas_netas=T("ventas_netas"), coste_mercancia=T("coste_mercancia"), ingreso_recargo=T("ingreso_recargo"),
        margen_bruto=T("margen_bruto"), opex=T("opex_total"), amortizacion=T("amort_total"),
        margen_contribucion=contrib, estructura=C.ESTRUCTURA, ebit=contrib - C.ESTRUCTURA,
        coste_credito=T("coste_credito"), margen_cliente=T("margen_cliente"),
        clientes_no_rentables=int((~df.rentable).sum()),
        pct_no_rentables=float((~df.rentable).mean()),
        perdida_no_rentables=float(df.loc[~df.rentable, "margen_cliente"].sum()),
        ganancia_rentables=float(df.loc[df.rentable, "margen_cliente"].sum()),
        pct_ventas_top20=float(orden_ventas.ventas_netas.iloc[:top20].sum() / T("ventas_netas")),
    )
