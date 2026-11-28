"""Paso 2. Calcula los costes unitarios (ABC) y la cuenta de resultados de cada cliente."""
from pathlib import Path
import json, pandas as pd
import modelo
RAIZ = Path(__file__).resolve().parents[1]
df = pd.read_csv(RAIZ / "data/01_clientes_inductores.csv")
tarifas = modelo.calcular_tarifas(df)
res = modelo.asignar_costes(df, tarifas)
tarifas.to_csv(RAIZ / "data/02_tarifas_abc.csv", index=False, encoding="utf-8")
res.to_csv(RAIZ / "data/02_clientes_rentabilidad.csv", index=False, encoding="utf-8")
json.dump(modelo.resumen(res), open(RAIZ / "data/02_resumen.json", "w"), ensure_ascii=False, indent=1)
print("Paso 2 · tarifas y margen por cliente → data/02_*.csv, data/02_resumen.json")
