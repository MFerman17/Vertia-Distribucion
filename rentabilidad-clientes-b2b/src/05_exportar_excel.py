"""Paso 5. Excel con fórmulas vivas: el mismo cálculo que Python, rehecho celda a celda.
Los inductores de cada cliente son datos de entrada (azul); todo lo demás son fórmulas (negro)."""
from pathlib import Path
import json
import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.comments import Comment
import config as C

RAIZ = Path(__file__).resolve().parents[1]
df = pd.read_csv(RAIZ / "data/02_clientes_rentabilidad.csv")
R = json.load(open(RAIZ / "data/02_resumen.json"))
N = len(df); U = N + 1   # última fila de datos en la hoja Clientes

F = "Arial"
f_base = Font(name=F, size=10)
f_in = Font(name=F, size=10, color="0000FF")
f_link = Font(name=F, size=10, color="008000")
f_head = Font(name=F, size=10, bold=True, color="FFFFFF")
f_bold = Font(name=F, size=10, bold=True)
f_title = Font(name=F, size=14, bold=True)
f_note = Font(name=F, size=9, italic=True, color="666666")
fill_head = PatternFill("solid", fgColor="1F3A5F")
fill_key = PatternFill("solid", fgColor="FFFF00")
fill_sub = PatternFill("solid", fgColor="EEF2F7")
thin = Side(style="thin", color="C9CED6")
EUR = '#,##0 €;(#,##0 €);"-"'
EUR2 = '#,##0.00 €;(#,##0.00 €);"-"'
PCT = '0.0%;(0.0%);"-"'
NUM = '#,##0;(#,##0);"-"'
NUM1 = '#,##0.0;(#,##0.0);"-"'

wb = Workbook()

def hoja(nombre, titulo, subtitulo):
    ws = wb.create_sheet(nombre)
    ws["A1"] = titulo; ws["A1"].font = f_title
    ws["A2"] = subtitulo; ws["A2"].font = f_note
    ws.sheet_view.showGridLines = False
    return ws

def cabecera(ws, fila, textos, col0=1):
    for j, t in enumerate(textos):
        c = ws.cell(fila, col0 + j, t); c.font = f_head; c.fill = fill_head
        c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
    ws.row_dimensions[fila].height = 42

# ------------------------------------------------------------------ Léeme
ws = wb.active; ws.title = "Léeme"; ws.sheet_view.showGridLines = False
txt = [
    ("Vertia Distribución · Rentabilidad por cliente B2B", f_title),
    ("CASO FICTICIO · DATOS SIMULADOS. La empresa y los clientes no existen.", Font(name=F, size=10, bold=True, color="C00000")),
    ("", f_base),
    ("Qué contiene", f_bold),
    ("Supuestos: parámetros del modelo y cálculo del coste unitario de cada partida (OPEX y amortización del CAPEX).", f_base),
    ("Clientes: 5.000 clientes con sus inductores de actividad y la asignación de costes, todo con fórmulas.", f_base),
    ("Cuenta de resultados: P&L agregado desde la hoja Clientes.", f_base),
    ("Segmentos: rentabilidad por tipo de cliente.", f_base),
    ("Validación: comprobaciones de cuadre y cotejo con los resultados de Python.", f_base),
    ("", f_base),
    ("Convención de colores", f_bold),
    ("Texto azul = dato de entrada o supuesto (se puede cambiar). Texto negro = fórmula. Texto verde = enlace a otra hoja.", f_base),
    ("Relleno amarillo = supuestos clave. Si cambias un supuesto, todo el libro se recalcula.", f_base),
    ("", f_base),
    ("Método: costes por actividad (ABC)", f_bold),
    ("1. Coste unitario = importe anual de la partida ÷ total de su inductor (p. ej., transporte ÷ entregas ponderadas).", f_base),
    ("2. Coste asignado a un cliente = su inductor × coste unitario.", f_base),
    ("3. El CAPEX no se reparte por su inversión, sino por su amortización anual = inversión ÷ vida útil.", f_base),
    ("4. Los gastos de estructura no se reparten: ningún cliente los provoca. Por eso se calcula margen de contribución, no beneficio neto.", f_base),
    ("5. Coste del crédito = ventas netas × días de cobro ÷ 365 × coste de capital.", f_base),
    ("", f_base),
    ("Origen: generado por src/05_exportar_excel.py a partir de data/02_clientes_rentabilidad.csv. Autor: Maikol Ferman · Data Analyst.", f_note),
]
for i, (t, f) in enumerate(txt, 1):
    ws.cell(i, 1, t).font = f
ws.column_dimensions["A"].width = 120

# ------------------------------------------------------------------ Supuestos
ws = hoja("Supuestos", "Supuestos del modelo", "Texto azul = supuesto editable. El coste unitario se recalcula con el total de cada inductor en la hoja Clientes.")
params = [
    ("Margen sobre precio de tarifa", C.MARGEN_TARIFA, PCT, "Margen antes de descuentos comerciales"),
    ("Líneas fijas por pedido", C.LINEAS_FIJAS_POR_PEDIDO, NUM, "Líneas de un pedido aunque sea pequeño"),
    ("Euros de pedido por línea adicional", C.EUROS_POR_LINEA, NUM, "Cada 70 € de pedido añade una línea"),
    ("Peso de un pedido EDI", C.PESO_PEDIDO_EDI, '0.00', "Un pedido electrónico cuesta el 35 % de uno manual"),
    ("Entregas urgentes por pedido (servicio intensivo)", C.ENTREGAS_URGENTES_POR_PEDIDO, '0.00', ""),
    ("Factor de consolidación de cadenas", C.FACTOR_ENTREGAS_CADENA, '0.00', "Entregas por pedido en cadenas regionales"),
    ("Factor entrega rural", C.FACTOR_ENTREGA_RURAL, '0.00', "Una entrega rural cuesta 1,6 urbanas"),
    ("Factor entrega servicio intensivo", C.FACTOR_ENTREGA_INTENSIVO, '0.00', "Urgencias y franjas horarias"),
    ("Pérdida sobre el valor devuelto", C.PERDIDA_DEVOLUCIONES, PCT, "Gestión y merma de devoluciones"),
    ("Coste de capital anual", C.COSTE_CAPITAL, PCT, "Coste de financiar el crédito a clientes"),
    ("Gastos de estructura (no asignados)", C.ESTRUCTURA, EUR, "Dirección, administración, oficinas"),
]
cabecera(ws, 4, ["Parámetro", "Valor", "Comentario"])
P = {}
for i, (n, v, fmt, com) in enumerate(params, 5):
    ws.cell(i, 1, n).font = f_base
    c = ws.cell(i, 2, v); c.font = f_in; c.number_format = fmt; c.fill = fill_key
    ws.cell(i, 3, com).font = f_note
    P[n] = f"Supuestos!$B${i}"
fila0 = 5 + len(params) + 2
ws.cell(fila0 - 1, 1, "Partidas de coste y coste unitario (ABC)").font = f_bold
cabecera(ws, fila0, ["Partida", "Tipo", "Inductor", "Columna en Clientes", "Inversión (€)", "Vida útil (años)",
                     "Importe anual (€)", "Total inductor", "Coste unitario (€)"])
COL_IND = {"pedidos_pond": "L", "lineas": "K", "entregas_pond": "O", "visitas": "P", "incidencias": "Q"}
TAR = {}
fila = fila0 + 1
for partida, (ind, imp) in C.OPEX.items():
    ws.cell(fila, 1, partida); ws.cell(fila, 2, "OPEX"); ws.cell(fila, 3, C.NOMBRES_INDUCTOR[ind]); ws.cell(fila, 4, COL_IND[ind])
    c = ws.cell(fila, 7, imp); c.font = f_in; c.fill = fill_key
    TAR[("OPEX", partida)] = fila; fila += 1
for partida, (ind, inv, vida) in C.CAPEX.items():
    ws.cell(fila, 1, partida); ws.cell(fila, 2, "CAPEX"); ws.cell(fila, 3, C.NOMBRES_INDUCTOR[ind]); ws.cell(fila, 4, COL_IND[ind])
    c = ws.cell(fila, 5, inv); c.font = f_in; c.fill = fill_key
    c = ws.cell(fila, 6, vida); c.font = f_in; c.fill = fill_key
    ws.cell(fila, 7, f"=E{fila}/F{fila}")
    ws.cell(fila, 7).comment = Comment("Amortización lineal: inversión ÷ vida útil", "Maikol Ferman")
    TAR[("CAPEX", partida)] = fila; fila += 1
for r in range(fila0 + 1, fila):
    col = ws.cell(r, 4).value
    ws.cell(r, 8, f"=SUM(Clientes!{col}2:{col}{U})").font = f_link
    ws.cell(r, 9, f"=G{r}/H{r}")
    for j in range(1, 10):
        c = ws.cell(r, j)
        if c.font != f_in and c.font != f_link: c.font = f_base
        c.border = Border(bottom=thin)
    ws.cell(r, 5).number_format = EUR; ws.cell(r, 7).number_format = EUR; ws.cell(r, 8).number_format = NUM
    ws.cell(r, 9).number_format = EUR2; ws.cell(r, 6).number_format = NUM
ws.cell(fila, 1, "Total").font = f_bold
ws.cell(fila, 7, f"=SUM(G{fila0+1}:G{fila-1})").font = f_bold; ws.cell(fila, 7).number_format = EUR
for col, w in zip("ABCDEFGHI", [46, 9, 44, 12, 15, 11, 16, 16, 14]):
    ws.column_dimensions[col].width = w
T = lambda tipo, p: f"Supuestos!$I${TAR[(tipo, p)]}"

# ------------------------------------------------------------------ Clientes
ws = wb.create_sheet("Clientes")
cols = ["Cliente", "Segmento", "Zona", "Servicio intensivo", "Pedido EDI", "Ventas brutas (€)", "Descuento %",
        "Ventas netas (€)", "Coste mercancía (€)", "Pedidos", "Líneas", "Pedidos ponderados", "Entregas urgentes",
        "Entregas", "Entregas ponderadas", "Visitas", "Incidencias", "Devolución %", "Días de cobro",
        "Gestión de pedidos (€)", "Almacén y preparación (€)", "Transporte (€)", "Fuerza comercial (€)",
        "Atención al cliente (€)", "Devoluciones (€)", "Amort. almacén (€)", "Amort. flota (€)", "Amort. sistemas (€)",
        "Margen bruto (€)", "OPEX total (€)", "Amortización total (€)", "Margen de contribución (€)",
        "Coste del crédito (€)", "Margen cliente (€)", "Rentable"]
cabecera(ws, 1, cols)
si = lambda b: "Sí" if b else "No"
for i, r in enumerate(df.itertuples(index=False), 2):
    vals = [r.cliente, r.segmento, r.zona, si(r.servicio_intensivo), si(r.pedido_edi), r.ventas_brutas, r.descuento_pct]
    for j, v in enumerate(vals, 1):
        ws.cell(i, j, v).font = f_in
    ws.cell(i, 8, f"=F{i}*(1-G{i})")
    ws.cell(i, 9, f"=F{i}*(1-{P['Margen sobre precio de tarifa']})")
    ws.cell(i, 10, r.pedidos).font = f_in
    ws.cell(i, 11, f"=J{i}*{P['Líneas fijas por pedido']}+H{i}/{P['Euros de pedido por línea adicional']}")
    ws.cell(i, 12, f'=J{i}*IF(E{i}="Sí",{P["Peso de un pedido EDI"]},1)')
    ws.cell(i, 13, f'=IF(D{i}="Sí",J{i}*{P["Entregas urgentes por pedido (servicio intensivo)"]},0)')
    ws.cell(i, 14, f'=J{i}*IF(B{i}="Cadena regional",{P["Factor de consolidación de cadenas"]},1)+M{i}')
    ws.cell(i, 15, f'=N{i}*IF(C{i}="Rural",{P["Factor entrega rural"]},1)*IF(D{i}="Sí",{P["Factor entrega servicio intensivo"]},1)')
    for j, v in zip([16, 17, 18, 19], [r.visitas, r.incidencias, r.devolucion_pct, r.dias_cobro]):
        ws.cell(i, j, v).font = f_in
    ws.cell(i, 20, f"=L{i}*{T('OPEX','Gestión de pedidos')}")
    ws.cell(i, 21, f"=K{i}*{T('OPEX','Almacén y preparación')}")
    ws.cell(i, 22, f"=O{i}*{T('OPEX','Transporte')}")
    ws.cell(i, 23, f"=P{i}*{T('OPEX','Fuerza comercial')}")
    ws.cell(i, 24, f"=Q{i}*{T('OPEX','Atención al cliente')}")
    ws.cell(i, 25, f"=H{i}*R{i}*{P['Pérdida sobre el valor devuelto']}")
    ws.cell(i, 26, f"=K{i}*{T('CAPEX','Almacén e instalaciones')}")
    ws.cell(i, 27, f"=O{i}*{T('CAPEX','Flota de reparto')}")
    ws.cell(i, 28, f"=L{i}*{T('CAPEX','Sistemas ERP/EDI')}")
    ws.cell(i, 29, f"=H{i}-I{i}")
    ws.cell(i, 30, f"=SUM(T{i}:Y{i})")
    ws.cell(i, 31, f"=SUM(Z{i}:AB{i})")
    ws.cell(i, 32, f"=AC{i}-AD{i}-AE{i}")
    ws.cell(i, 33, f"=H{i}*S{i}/365*{P['Coste de capital anual']}")
    ws.cell(i, 34, f"=AF{i}-AG{i}")
    ws.cell(i, 35, f'=IF(AH{i}>=0,"Sí","No")')
fmts = {6: EUR, 7: PCT, 8: EUR, 9: EUR, 10: NUM, 11: NUM1, 12: NUM1, 13: NUM1, 14: NUM1, 15: NUM1, 16: NUM, 17: NUM, 18: PCT, 19: NUM1}
fmts.update({j: EUR for j in range(20, 35)})
for j, fmt in fmts.items():
    for i in range(2, U + 1):
        ws.cell(i, j).number_format = fmt
for row in ws.iter_rows(min_row=2, max_row=U):
    for c in row:
        if c.font.color is None or c.font.color.rgb not in ("000000FF",):
            c.font = f_base
ws.freeze_panes = "C2"
ws.auto_filter.ref = f"A1:AI{U}"
for j in range(1, 36):
    ws.column_dimensions[get_column_letter(j)].width = 13
ws.column_dimensions["B"].width = 25

# ------------------------------------------------------------------ Cuenta de resultados
ws = hoja("Cuenta de resultados", "Cuenta de resultados agregada", "Cada línea suma la columna correspondiente de la hoja Clientes (texto verde = enlace a otra hoja).")
cabecera(ws, 4, ["Concepto", "€", "% s/ ventas netas"])
rng_ = lambda col: f"Clientes!{col}2:{col}{U}"
pl = [
    ("Ventas brutas (a tarifa)", f"=SUM({rng_('F')})"),
    ("− Descuentos comerciales", "=B7-B5"),
    ("Ventas netas", f"=SUM({rng_('H')})"),
    ("− Coste de la mercancía", f"=-SUM({rng_('I')})"),
    ("Margen bruto", "=B7+B8"),
    ("− Gestión de pedidos", f"=-SUM({rng_('T')})"),
    ("− Almacén y preparación", f"=-SUM({rng_('U')})"),
    ("− Transporte", f"=-SUM({rng_('V')})"),
    ("− Fuerza comercial", f"=-SUM({rng_('W')})"),
    ("− Atención al cliente", f"=-SUM({rng_('X')})"),
    ("− Devoluciones", f"=-SUM({rng_('Y')})"),
    ("− Amortización almacén e instalaciones", f"=-SUM({rng_('Z')})"),
    ("− Amortización flota de reparto", f"=-SUM({rng_('AA')})"),
    ("− Amortización sistemas ERP/EDI", f"=-SUM({rng_('AB')})"),
    ("Margen de contribución", "=B9+SUM(B10:B18)"),
    ("− Gastos de estructura (no asignados)", f"=-{P['Gastos de estructura (no asignados)']}"),
    ("EBIT", "=B19+B20"),
    ("", None),
    ("Pro memoria: coste del crédito a clientes", f"=-SUM({rng_('AG')})"),
    ("Margen de contribución tras coste del crédito", "=B19+B23"),
]
for i, (n, f) in enumerate(pl, 5):
    if not n: continue
    ws.cell(i, 1, n)
    c = ws.cell(i, 2, f); c.number_format = EUR
    ws.cell(i, 3, f"=B{i}/$B$7").number_format = PCT
    bold = not n.startswith("−") and not n.startswith("Pro")
    for j in (1, 2, 3):
        cc = ws.cell(i, j)
        cc.font = f_bold if bold else (f_link if (j == 2 and "Clientes!" in str(f)) else f_base)
        if bold: cc.fill = fill_sub
ws.column_dimensions["A"].width = 46; ws.column_dimensions["B"].width = 16; ws.column_dimensions["C"].width = 18

# ------------------------------------------------------------------ Segmentos
ws = hoja("Segmentos", "Rentabilidad por segmento", "Margen cliente = margen de contribución − coste del crédito.")
cabecera(ws, 4, ["Segmento", "Clientes", "Ventas netas (€)", "% ventas", "Margen cliente (€)", "% margen",
                 "Margen / ventas", "Clientes no rentables", "% no rentables"])
segs = C.SEGMENTOS
for i, s in enumerate(segs, 5):
    ws.cell(i, 1, s)
    ws.cell(i, 2, f"=COUNTIFS({rng_('B')},A{i})")
    ws.cell(i, 3, f"=SUMIFS({rng_('H')},{rng_('B')},A{i})")
    ws.cell(i, 4, f"=C{i}/$C$9")
    ws.cell(i, 5, f"=SUMIFS({rng_('AH')},{rng_('B')},A{i})")
    ws.cell(i, 6, f"=E{i}/$E$9")
    ws.cell(i, 7, f"=IFERROR(E{i}/C{i},0)")
    ws.cell(i, 8, f'=COUNTIFS({rng_("B")},A{i},{rng_("AI")},"No")')
    ws.cell(i, 9, f"=IFERROR(H{i}/B{i},0)")
t = 5 + len(segs)
ws.cell(t, 1, "Total")
for j, col in [(2, "B"), (3, "C"), (5, "E"), (8, "H")]:
    ws.cell(t, j, f"=SUM({col}5:{col}{t-1})")
ws.cell(t, 4, f"=C{t}/$C$9"); ws.cell(t, 6, f"=E{t}/$E$9"); ws.cell(t, 7, f"=E{t}/C{t}"); ws.cell(t, 9, f"=H{t}/B{t}")
for i in range(5, t + 1):
    for j, fmt in zip(range(1, 10), [None, NUM, EUR, PCT, EUR, PCT, PCT, NUM, PCT]):
        c = ws.cell(i, j); c.font = f_bold if i == t else f_base
        if fmt: c.number_format = fmt
        c.border = Border(bottom=thin)
ws.column_dimensions["A"].width = 28
for col in "BCDEFGHI": ws.column_dimensions[col].width = 15

# ------------------------------------------------------------------ Validación
ws = hoja("Validación", "Validación del cálculo", "Cada fila debe mostrar OK. Columna C: valor publicado por Python (data/02_resumen.json), en azul por ser dato externo.")
cabecera(ws, 4, ["Comprobación", "Valor en Excel", "Valor en Python", "Diferencia", "Resultado"])
filas_tar = list(TAR.values())
checks = [
    ("Número de clientes", f"=COUNTA({rng_('A')})", N),
    ("Suma asignada = suma de partidas (OPEX + amortización)", f"=SUM({rng_('T')})+SUM({rng_('U')})+SUM({rng_('V')})+SUM({rng_('W')})+SUM({rng_('X')})+SUM({rng_('Z')})+SUM({rng_('AA')})+SUM({rng_('AB')})",
     None),
    ("Ventas netas", "='Cuenta de resultados'!B7", R["ventas_netas"]),
    ("Margen bruto", "='Cuenta de resultados'!B9", R["margen_bruto"]),
    ("Margen de contribución", "='Cuenta de resultados'!B19", R["margen_contribucion"]),
    ("EBIT", "='Cuenta de resultados'!B21", R["ebit"]),
    ("Margen tras coste del crédito", "='Cuenta de resultados'!B24", R["margen_cliente"]),
    ("Clientes no rentables", f'=COUNTIFS({rng_("AI")},"No")', R["clientes_no_rentables"]),
    ("Total de segmentos = total de la cuenta de resultados", "=Segmentos!E9", None),
]
for i, (n, fx, py) in enumerate(checks, 5):
    ws.cell(i, 1, n)
    ws.cell(i, 2, fx)
    if py is None:
        ref = f"=SUM(Supuestos!G{min(filas_tar)}:G{max(filas_tar)})" if "partidas" in n else "='Cuenta de resultados'!B24"
        ws.cell(i, 3, ref).font = f_link
    else:
        c = ws.cell(i, 3, py); c.font = f_in
    ws.cell(i, 4, f"=B{i}-C{i}")
    ws.cell(i, 5, f'=IF(ABS(D{i})<0.01,"OK","REVISAR")').font = f_bold
    for j in (2, 3, 4):
        ws.cell(i, j).number_format = NUM if ("clientes" in n.lower() and "Número" in n or "no rentables" in n) else EUR2
    for j in range(1, 6): ws.cell(i, j).border = Border(bottom=thin)
last = 5 + len(checks)
ws.cell(last + 1, 1, "Resultado global").font = f_bold
ws.cell(last + 1, 5, f'=IF(COUNTIF(E5:E{last-1},"OK")={len(checks)},"TODO OK","REVISAR")').font = f_bold
ws.column_dimensions["A"].width = 54
for col in "BCD": ws.column_dimensions[col].width = 18
ws.column_dimensions["E"].width = 12

wb.save(RAIZ / "excel/Vertia_rentabilidad_clientes.xlsx")
print("Paso 5 · Excel con fórmulas → excel/Vertia_rentabilidad_clientes.xlsx")
