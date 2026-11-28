"""Paso 1. Genera los 5.000 clientes ficticios y sus inductores de actividad."""
from pathlib import Path
import modelo
RAIZ = Path(__file__).resolve().parents[1]
df = modelo.simular_clientes()
df.to_csv(RAIZ / "data/01_clientes_inductores.csv", index=False, encoding="utf-8")
print(f"Paso 1 · {len(df)} clientes simulados → data/01_clientes_inductores.csv")
