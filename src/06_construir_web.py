"""Paso 6. Construye la web (docs/index.html, lista para GitHub Pages).
Inserta en una sola página los datos de los clientes, los supuestos de config.py y los
resultados de Python, para que la web recalcule y muestre el cotejo con Python."""
from pathlib import Path
import json
import pandas as pd
import config as C

RAIZ = Path(__file__).resolve().parents[1]
df = pd.read_csv(RAIZ / "data/01_clientes_inductores.csv")
seg_idx = {s: i for i, s in enumerate(C.SEGMENTOS)}
datos = {
    "segmento": [seg_idx[s] for s in df.segmento],
    "rural": (df.zona == "Rural").astype(int).tolist(),
    "servicio_intensivo": df.servicio_intensivo.astype(int).tolist(),
    "visitas_en_exceso": df.visitas_en_exceso.astype(int).tolist(),
    "pedido_edi": df.pedido_edi.astype(int).tolist(),
    **{c: df[c].tolist() for c in ["ventas_brutas", "descuento_pct", "pedidos", "visitas", "incidencias", "devolucion_pct", "dias_cobro"]},
}
partidas = [dict(tipo="OPEX", partida=p, inductor=ind, importe_anual=imp) for p, (ind, imp) in C.OPEX.items()]
partidas += [dict(tipo="CAPEX", partida=p, inductor=ind, inversion=inv, vida_util=vida, importe_anual=inv / vida)
             for p, (ind, inv, vida) in C.CAPEX.items()]
params = {k: getattr(C, k) for k in dir(C) if k.isupper() and k not in ("OPEX", "CAPEX")}
params["PARTIDAS"] = partidas
payload = dict(datos=datos, params=params,
               python=dict(resumen=json.load(open(RAIZ / "data/02_resumen.json")),
                           validaciones=json.load(open(RAIZ / "data/03_validaciones.json")),
                           escenarios=json.load(open(RAIZ / "data/04_escenarios.json"))))
json.dump(payload, open(RAIZ / "docs/datos.json", "w"), ensure_ascii=False, separators=(",", ":"))

web = RAIZ / "web"
html = (web / "plantilla.html").read_text(encoding="utf-8")
html = html.replace("/*__CSS__*/", (web / "estilos.css").read_text(encoding="utf-8"))
html = html.replace("/*__MODELO__*/", (web / "model.js").read_text(encoding="utf-8"))
html = html.replace("/*__APP__*/", (web / "app.js").read_text(encoding="utf-8"))
html = html.replace("/*__DATOS__*/", "window.DATOS=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";")
(RAIZ / "docs/index.html").write_text(html, encoding="utf-8")
print(f"Paso 6 · web → docs/index.html ({len(html)/1024:,.0f} KB)")
