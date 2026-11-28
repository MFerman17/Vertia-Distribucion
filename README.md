# ¿Qué clientes ganan dinero de verdad? · Rentabilidad por cliente B2B

> **Caso ficticio · datos simulados.** Vertia Distribución y sus 5.000 clientes no existen. El proyecto muestra un método de análisis, no describe a ninguna empresa real.

Un distribuidor mayorista abastece a 5.000 comercios minoristas (cadenas regionales, supermercados independientes, tiendas de proximidad y gasolineras). El análisis asigna a cada cliente el coste que provoca con el método de **costes por actividad (ABC)**, separa el **OPEX** de la amortización del **CAPEX** y añade el **coste del crédito comercial**, para medir quién genera el margen y quién lo consume.

**Web interactiva:** `docs/index.html` (publicable con GitHub Pages).

## Resultados principales

| Indicador | Valor |
|---|---|
| Clientes no rentables | 1.670 de 5.000 (33,4 %) |
| Ventas que concentra el 20 % de los clientes | 66,7 % |
| Margen que generan los clientes rentables | 112 % del total (los no rentables restan 303.894 €) |
| Margen bruto | 9,55 M€ (19,0 % de las ventas netas) |
| Coste de servir (OPEX + amortización) | 6,65 M€, el 70 % del margen bruto |
| EBIT | 1,50 M€ (3,0 % de las ventas netas) |
| Gasolineras no rentables | 64 % |
| Supermercados con servicio intensivo no rentables | 31 %, frente al 0,3 % del resto |

## Método

1. **Coste unitario** de cada partida = importe anual ÷ total de su inductor (p. ej., transporte ÷ entregas ponderadas).
2. **Coste de un cliente** = su inductor × coste unitario.
3. **CAPEX**: no se reparte la inversión, sino su **amortización anual** = inversión ÷ vida útil.
4. **Gastos de estructura** (1,4 M€): no se reparten, porque ningún cliente los provoca. Por eso se calcula *margen de contribución* por cliente y no beneficio neto.
5. **Coste del crédito** = ventas netas × días de cobro ÷ 365 × 6 %.

| Partida | Tipo | Inductor | Importe anual |
|---|---|---|---|
| Gestión de pedidos | OPEX | Pedidos ponderados (EDI = 0,35) | 380.000 € |
| Almacén y preparación | OPEX | Líneas de pedido | 1.500.000 € |
| Transporte | OPEX | Entregas ponderadas | 2.050.000 € |
| Fuerza comercial | OPEX | Visitas | 1.150.000 € |
| Atención al cliente | OPEX | Incidencias | 180.000 € |
| Almacén e instalaciones | CAPEX | Líneas de pedido | 10,4 M€ ÷ 20 años = 520.000 € |
| Flota de reparto | CAPEX | Entregas ponderadas | 2,64 M€ ÷ 8 años = 330.000 € |
| Sistemas ERP/EDI | CAPEX | Pedidos ponderados | 1,3 M€ ÷ 5 años = 260.000 € |

Todos los supuestos están en `src/config.py`.

## Estructura

```
src/
  config.py               supuestos del modelo
  modelo.py               funciones: simulación, tarifas ABC, asignación, escenarios
  01_simular_clientes.py  5.000 clientes y sus inductores
  02_asignar_costes.py    costes unitarios y margen por cliente
  03_validar.py           21 comprobaciones; si alguna falla, el proceso se detiene
  04_escenarios.py        escenarios de referencia para cotejar el simulador web
  05_exportar_excel.py    Excel con el mismo cálculo en fórmulas vivas
  06_construir_web.py     genera docs/index.html
  ejecutar_todo.py        ejecuta los pasos en orden
web/                      plantilla, estilos, modelo JS (réplica de modelo.py) y gráficos
tests/test_modelo_js.js   comprueba que el modelo JS da lo mismo que Python
data/                     resultados intermedios (CSV y JSON)
excel/                    Vertia_rentabilidad_clientes.xlsx
reports/validacion.md     informe de validación
docs/index.html           la web
```

## Reproducir

```bash
pip install -r requirements.txt
python src/ejecutar_todo.py
node tests/test_modelo_js.js
```

La simulación usa una semilla fija (`SEMILLA = 42`), así que el resultado es idéntico en cada ejecución.

## Verificación en tres capas

- **Python**: `03_validar.py` comprueba que lo asignado a los clientes suma exactamente cada partida de la cuenta de resultados, que las amortizaciones son inversión ÷ vida útil y que el margen cuadra en todos sus niveles.
- **Excel**: la hoja *Validación* recalcula con fórmulas y compara con los valores de Python (diferencia 0,00 €).
- **Web**: recalcula los 5.000 clientes en el navegador y muestra el cotejo con Python, también en los cinco escenarios de referencia del simulador.

## Limitaciones

- Los resultados dependen de los supuestos: el caso enseña el método.
- El ABC supone que cada partida es proporcional a su inductor. A corto plazo parte del coste es fijo; por eso el simulador trata la amortización del CAPEX como fija y solo el OPEX como variable.
- El simulador supone que las ventas no cambian con las nuevas condiciones.
- Un cliente no rentable no se elimina sin más: si se va, sus costes fijos se reparten entre el resto.

## Publicar en GitHub Pages

*Settings → Pages → Branch: `main`, carpeta `/docs`*.

---
Análisis, modelo y diseño: **Maikol Ferman** · Data Analyst
