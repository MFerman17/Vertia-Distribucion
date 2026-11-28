"""Paso 4. Escenarios de referencia. La web recalcula los mismos escenarios en el navegador;
estos resultados sirven para comprobar que ambos cálculos coinciden."""
from pathlib import Path
import json, pandas as pd
import modelo
RAIZ = Path(__file__).resolve().parents[1]
df = pd.read_csv(RAIZ / "data/02_clientes_rentabilidad.csv")
tar = pd.read_csv(RAIZ / "data/02_tarifas_abc.csv")
casos = {
    "base": {},
    "pedido_minimo_150": dict(pedido_minimo=150),
    "ajustar_visitas": dict(ajustar_visitas=True),
    "recargo_urgencia_15": dict(recargo_urgencia=15),
    "combinado": dict(pedido_minimo=150, ajustar_visitas=True, recargo_urgencia=15),
}
out = {k: dict(palancas=v, **modelo.resumen(modelo.escenario(df, tar, **v))) for k, v in casos.items()}
json.dump(out, open(RAIZ / "data/04_escenarios.json", "w"), ensure_ascii=False, indent=1)
for k, v in out.items():
    print(f"Paso 4 · {k:22s} margen cliente {v['margen_cliente']:>12,.0f} €  no rentables {v['pct_no_rentables']:.1%}")
