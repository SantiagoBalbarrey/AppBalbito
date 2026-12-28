# Las 2 N · Rotaciones y rendimientos

Tablero web de seguimiento agronómico del campo **Las 2 N**. Muestra el historial de cultivos, rendimientos, superficies y eventos climáticos por lote y por campaña, con filtros y gráficos.

Los datos viven en una planilla de Google Sheets. La app los lee directamente de esa planilla, así que cada cambio que se carga en la planilla aparece en el tablero sin tocar el código.

## Qué muestra

- **Indicadores generales:** cantidad de lotes, hectáreas, rendimiento promedio y eventos registrados, según los filtros activos.
- **Rendimiento por campaña:** evolución del rendimiento promedio de los cultivos principales a lo largo de las campañas.
- **Rendimiento por lote:** comparación entre lotes para el cultivo y la campaña seleccionados.
- **Eventos climáticos:** cantidad de eventos por tipo (granizo, seca, ramularia, helada y viento) y su relación con el rendimiento.
- **Mapa de calor:** rendimiento de cada lote a lo largo de las campañas, para un cultivo elegido.
- **Impacto de eventos:** rendimiento promedio con y sin cada evento, por cultivo.
- **Tabla por cultivo:** resumen de registros, hectáreas y rendimiento promedio de cada cultivo.
- **Detalle de registros:** tabla completa con búsqueda libre.

## Filtros

- **Campaña:** una campaña o todas.
- **Cultivo:** agrupado por cultivo principal (Soja, Maíz, Avena, Cebada, Trigo, Vicia, Ryegrass, Sorgo forrajero, Girasol, Remolacha forrajera, Pastura, etc.).
- **Tipo de cultivo:** aparece cuando el cultivo principal tiene variedades (por ejemplo, Avena con barbecho, Avena cosecha directa, Avena voleada sobre maíz). Permite ver una variedad dentro del cultivo principal.
- **Lote:** un lote o todos.

El botón **Limpiar filtros** vuelve todo a su estado inicial.

## Fuente de datos

La app lee la pestaña **Tabla** de la planilla de Google Sheets del campo, publicada como CSV. Cada fila es un registro con las siguientes columnas:

| Columna | Contenido |
|---|---|
| Lote | Número o código del lote (por ejemplo `1a`, `19`, `7aa`) |
| Campaña | Período en formato `AAAA-AAAA` |
| Cultivo | Nombre del cultivo o variedad |
| Rendimiento (kg/ha) | Rendimiento de la campaña. Vacío cuando no corresponde (por ejemplo, pasturas) |
| Hectáreas (ha) | Superficie del lote en esa campaña |
| Eventos | Eventos climáticos de la campaña, separados por coma |

Si la planilla no está disponible, la app usa una copia local (`data.csv`) con la última versión exportada.

## Criterios de cálculo

- **Hectáreas:** se cuenta una vez cada combinación de lote, campaña y superficie. Cuando un lote tiene subsectores con superficies distintas en la misma campaña, se suman.
- **Rendimiento promedio:** promedio ponderado por hectárea, usando solo los registros con rendimiento cargado.
- **Eventos:** se cuenta cada evento registrado en la fila correspondiente.

## Estructura del proyecto

```
index.html   Estructura de la página
style.css    Estilos
app.js       Lectura de datos, cálculos, filtros y gráficos
config.js    Enlace a la planilla y título del tablero
data.csv     Copia local de respaldo
README.md    Este documento
```

No requiere instalación ni compilación. Son archivos estáticos que se ejecutan en el navegador.

## Tecnologías

- HTML, CSS y JavaScript sin frameworks.
- [Chart.js](https://www.chartjs.org/) 4.4.1 para los gráficos.
- [PapaParse](https://www.papaparse.com/) 5.4.1 para leer el CSV.
- Publicado con GitHub Pages.

## Limitaciones conocidas

- Los sectores del lote 19 y el registro del lote 7aa (campaña 2026-2027) están pendientes de confirmar con el responsable del campo.
- La planilla está publicada en la web: cualquiera con el enlace puede ver los datos.
- Los cambios en la planilla pueden tardar unos minutos en verse en el tablero.

## Licencia

Uso privado del campo Las 2 N.
