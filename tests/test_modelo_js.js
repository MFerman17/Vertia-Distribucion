// Comprueba que el modelo JavaScript de la web da los mismos resultados que Python.
// Uso: node tests/test_modelo_js.js   (después de python src/ejecutar_todo.py)
const fs = require("fs"), path = require("path");
const M = require("../web/model.js");
const P = JSON.parse(fs.readFileSync(path.join(__dirname, "../docs/datos.json"), "utf8"));
const B = M.base(P.datos, P.params);
const campos = ["ventas_netas", "margen_bruto", "opex", "amortizacion", "margen_contribucion", "ebit", "coste_credito", "margen_cliente", "clientes_no_rentables", "pct_ventas_top20"];
let fallos = 0;
for (const [nombre, py] of Object.entries(P.python.escenarios)) {
  const js = nombre === "base" ? B.S : M.escenario(B, P.params, py.palancas).S;
  for (const c of campos) {
    const d = Math.abs(js[c] - py[c]);
    if (d > 0.01) { fallos++; console.log(`ERROR ${nombre}.${c}: JS ${js[c]} vs Python ${py[c]}`); }
  }
  console.log(`${fallos ? "…" : "OK"} ${nombre.padEnd(22)} margen cliente JS ${js.margen_cliente.toFixed(2)} | Python ${py.margen_cliente.toFixed(2)}`);
}
if (fallos) { console.log(`${fallos} diferencias`); process.exit(1); } else console.log("Modelo JS = Python en todos los escenarios");
