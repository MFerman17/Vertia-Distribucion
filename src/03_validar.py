"""Paso 3. Validaciones: si alguna falla, el proceso se detiene y no se publica nada."""
from pathlib import Path
import json, numpy as np, pandas as pd
import config as C, modelo
RAIZ = Path(__file__).resolve().parents[1]
df = pd.read_csv(RAIZ / "data/02_clientes_rentabilidad.csv")
tar = pd.read_csv(RAIZ / "data/02_tarifas_abc.csv")
R = json.load(open(RAIZ / "data/02_resumen.json"))
checks = []
def es(x, d=2):
    """Formato español: 1.234.567,89"""
    return f"{x:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", ".")

def check(nombre, ok, detalle):
    checks.append((nombre, bool(ok), detalle))

check("Número de clientes", len(df) == C.N_CLIENTES, f"{es(len(df), 0)} filas")
check("Identificadores únicos", df.cliente.is_unique, "sin duplicados")
check("Sin valores vacíos", not df.isna().any().any(), "0 celdas vacías")
check("Sin inductores negativos", (df[["pedidos","lineas","entregas_pond","visitas","incidencias"]] >= 0).all().all(), "pedidos, líneas, entregas, visitas, incidencias ≥ 0")
for _, t in tar.iterrows():
    col = ("opex_" if t.tipo == "OPEX" else "amort_") + t.partida
    check(f"Cuadre {t.tipo} · {t.partida}", abs(df[col].sum() - t.importe_anual) < 0.01,
          f"asignado {es(df[col].sum())} € = partida {es(t.importe_anual)} €")
for p, (_, inv, vida) in C.CAPEX.items():
    a = tar.loc[tar.partida == p, "importe_anual"].iloc[0]
    check(f"Amortización {p}", abs(a - inv / vida) < 0.01, f"{es(inv, 0)} € / {vida} años = {es(a)} €/año")
check("Ventas netas = brutas − descuentos", abs(R["ventas_netas"] - (R["ventas_brutas"] - R["descuentos"])) < 0.01, f"{es(R['ventas_netas'])} €")
check("Margen de contribución = MB − OPEX − amortización",
      abs(R["margen_contribucion"] - (R["margen_bruto"] - R["opex"] - R["amortizacion"])) < 0.01, f"{es(R['margen_contribucion'])} €")
check("Margen cliente = contribución − crédito",
      abs(R["margen_cliente"] - (R["margen_contribucion"] - R["coste_credito"])) < 0.01, f"{es(R['margen_cliente'])} €")
check("Rentables + no rentables = margen total",
      abs(R["ganancia_rentables"] + R["perdida_no_rentables"] - R["margen_cliente"]) < 0.01, "suma de las dos partes")
check("Descuentos entre 0 % y 19 %", df.descuento_pct.between(0, 0.19).all(), f"máx. {es(df.descuento_pct.max()*100, 1)} %")
check("Escenario neutro reproduce el caso base",
      abs(modelo.resumen(modelo.escenario(df, tar))["margen_cliente"] - R["margen_cliente"]) < 0.01, "palancas a cero")

ok = all(c[1] for c in checks)
lineas = ["# Informe de validación", "", f"Resultado: **{'TODAS LAS COMPROBACIONES SUPERADAS' if ok else 'HAY ERRORES'}** ({sum(c[1] for c in checks)}/{len(checks)})", "",
          "| Comprobación | Resultado | Detalle |", "|---|---|---|"]
lineas += [f"| {n} | {'OK' if o else 'ERROR'} | {d} |" for n, o, d in checks]
(RAIZ / "reports/validacion.md").write_text("\n".join(lineas), encoding="utf-8")
json.dump([dict(comprobacion=n, ok=o, detalle=d) for n, o, d in checks], open(RAIZ / "data/03_validaciones.json", "w"), ensure_ascii=False, indent=1)
print(f"Paso 3 · {sum(c[1] for c in checks)}/{len(checks)} validaciones superadas → reports/validacion.md")
if not ok:
    raise SystemExit("Validación fallida: revisa reports/validacion.md")
