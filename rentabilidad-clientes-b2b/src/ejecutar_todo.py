"""Ejecuta el proceso completo en orden: python src/ejecutar_todo.py"""
import runpy, sys
from pathlib import Path
SRC = Path(__file__).resolve().parent
sys.path.insert(0, str(SRC))
for paso in ["01_simular_clientes", "02_asignar_costes", "03_validar", "04_escenarios", "05_exportar_excel", "06_construir_web"]:
    if (SRC / f"{paso}.py").exists():
        runpy.run_path(str(SRC / f"{paso}.py"), run_name="__main__")
