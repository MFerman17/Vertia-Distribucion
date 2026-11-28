"""Supuestos del caso Vertia Distribución (empresa y datos ficticios).

Todos los parámetros del modelo viven aquí, para que cualquier cifra del proyecto
pueda rastrearse hasta su supuesto de origen.
"""

SEMILLA = 42          # semilla aleatoria: con ella la simulación es reproducible
N_CLIENTES = 5000

# --- Segmentos de cliente -----------------------------------------------------
SEGMENTOS = ["Cadena regional", "Supermercado independiente", "Tienda de proximidad", "Gasolinera / quiosco"]
PESO_SEGMENTO = [0.03, 0.17, 0.55, 0.25]
VENTAS_MEDIANA = [100_000, 19_000, 4_300, 2_300]     # € de ventas a precio de tarifa (mediana)
VENTAS_DISPERSION = [0.6, 0.6, 0.7, 0.6]             # sigma de la distribución lognormal
TICKET_MEDIO = [2_600, 700, 320, 230]                # € por pedido
PEDIDOS_MINIMOS = 6                                  # pedidos al año como mínimo
PROB_SERVICIO_INTENSIVO = [0.35, 0.15, 0.0, 0.0]     # exige entregas urgentes y visitas extra
ENTREGAS_URGENTES_POR_PEDIDO = 0.6
PROB_EDI = [1.0, 0.15, 0.0, 0.0]                     # pedido electrónico (EDI)
PROB_RURAL = [0.10, 0.25, 0.35, 0.50]
VISITAS_ESTANDAR = [12, 6, 3, 2]                     # visitas comerciales al año
PROB_VISITAS_EXCESO = [0.0, 0.0, 0.12, 0.12]         # clientes pequeños visitados en exceso
FACTOR_VISITAS_EXCESO = 2.5
FACTOR_VISITAS_INTENSIVO = 2.0       # los clientes de servicio intensivo reciben el doble de visitas
INCIDENCIAS_POR_PEDIDO = [0.02, 0.03, 0.04, 0.05]
DEVOLUCION_MEDIA = [0.035, 0.02, 0.015, 0.012]       # % de las ventas netas
DIAS_COBRO = [75, 45, 25, 15]                        # DSO medio

# --- Política comercial y margen ------------------------------------------------
MARGEN_TARIFA = 0.26                 # margen sobre precio de tarifa antes de descuentos
DESCUENTO_BASE = [0.07, 0.03, 0.01, 0.0]
DESCUENTO_POR_TAMANO = 0.075         # descuento adicional máximo para el cliente más grande
RAPPEL_CADENA_INTENSIVA = 0.03

# --- Ponderaciones de los inductores ---------------------------------------------
PESO_PEDIDO_EDI = 0.35               # un pedido EDI consume el 35 % del trabajo de uno manual
LINEAS_FIJAS_POR_PEDIDO = 4
EUROS_POR_LINEA = 70                 # cada 70 € de pedido añaden una línea
FACTOR_ENTREGA_RURAL = 1.6
FACTOR_ENTREGA_INTENSIVO = 1.4        # entregas de clientes de servicio intensivo (urgentes, franjas horarias)
FACTOR_ENTREGAS_CADENA = 0.85        # las cadenas consolidan pedidos en menos entregas

# --- OPEX: partidas de la cuenta de resultados (€/año) y su inductor -------------
OPEX = {
    "Gestión de pedidos":    ("pedidos_pond",  380_000),
    "Almacén y preparación": ("lineas",      1_500_000),
    "Transporte":            ("entregas_pond", 2_050_000),
    "Fuerza comercial":      ("visitas",     1_150_000),
    "Atención al cliente":   ("incidencias",   180_000),
}
PERDIDA_DEVOLUCIONES = 0.25          # % del valor devuelto que se pierde en gestión y merma

# --- CAPEX: inversiones, vida útil (años) e inductor de su amortización ----------
CAPEX = {
    "Almacén e instalaciones": ("lineas",        10_400_000, 20),
    "Flota de reparto":        ("entregas_pond",  2_640_000,  8),
    "Sistemas ERP/EDI":        ("pedidos_pond",   1_300_000,  5),
}

ESTRUCTURA = 1_400_000               # gastos generales no atribuibles a clientes
COSTE_CAPITAL = 0.06                 # coste anual de financiar el crédito a clientes

NOMBRES_INDUCTOR = {
    "pedidos_pond": "Pedidos ponderados (EDI = 0,35)",
    "lineas": "Líneas de pedido",
    "entregas_pond": "Entregas ponderadas (rural ×1,6; servicio intensivo ×1,4)",
    "visitas": "Visitas comerciales",
    "incidencias": "Incidencias",
}
