# Rotaciones y Rendimientos

Tablero para ver la historia productiva de un campo: qué se sembró en cada lote, en qué campaña, cuánto rindió y qué eventos climáticos hubo. Se actualiza solo a partir de una planilla de Google Sheets, así que quien carga los datos no necesita tocar esta app.

Se publica como sitio estático con GitHub Pages. No tiene servidor, base de datos ni inicio de sesión.

## Qué muestra

- **Resumen:** cuatro cifras (lotes, hectáreas, rendimiento promedio y eventos), el mapa del campo con el rendimiento de cada lote en cada campaña, el gráfico de rendimiento por campaña y el ranking de lotes.
- **Por lote:** rendimiento por cultivo y campañas frente al promedio histórico del cultivo.
- **Rotación:** historial de cada lote, con alerta cuando un cultivo se repite en campañas seguidas, y el efecto del cultivo anterior sobre el rendimiento.
- **Pastura:** campañas en pastura por lote, qué se sembró después y el rendimiento de las avenas pastoreadas con el cultivo que siguió.
- **Eventos:** eventos climáticos por campaña (granizo, seca, ramularia, helada, viento) y el impacto medido frente a campañas sin evento.
- **Detalle:** todos los registros de la planilla, con buscador.

## Cómo se usa

Los filtros de la izquierda (campaña, cultivo, tipo de cultivo y lote) cambian todo el tablero a la vez. Los filtros activos aparecen arriba como pastillas que se quitan con un toque.

Se puede interactuar directamente con los gráficos y el mapa:

- Tocar una **barra** del ranking filtra ese lote.
- Tocar un **punto** del gráfico de campañas filtra esa campaña.
- Tocar el **nombre de un lote** en el mapa filtra ese lote.
- Tocar una **celda** del mapa abre su ficha con los cultivos de ese lote en esa campaña y sus rendimientos.

Cuando hay un cultivo elegido, la cifra de rendimiento promedio muestra cuánto se aleja del promedio histórico de ese cultivo.

## Fuente de datos

La fuente es una pestaña de Google Sheets publicada como CSV. Cada vez que se abre la app o se toca **Actualizar**, se lee la versión más reciente de la planilla.

Si la planilla no se puede leer, la app usa `data.csv`, una copia local que se actualiza a mano. En la barra lateral se indica cuál de las dos fuentes está en uso.

### Cómo cargar datos en la planilla

Cada fila es un cultivo de un lote en una campaña, con estas columnas:

| Columna | Qué poner |
|---|---|
| Lote | Número o número con letra (`1a`, `4b`, `19`). Los sublotes van con su letra. |
| Campaña | Formato `AAAA-AAAA`, por ejemplo `2024-2025`. |
| Cultivo | Nombre del cultivo, como en el resto de la planilla. |
| Rendimiento (kg/ha) | Número con coma decimal. Dejar vacío si no hubo cosecha. Poner `0` si el cultivo se perdió. |
| Hectáreas (ha) | Superficie del sector. |
| Eventos | Eventos separados por coma: `Granizo, Seca, Ramularia, Helada, Viento`. |

Reglas que la app supone:

- **Pastura** no es un cultivo: no lleva rendimiento.
- **Campo natural** y **Sin cultivo** tampoco cuentan como cultivo.
- Una avena pastoreada se carga sin rendimiento, con el nombre que indica que fue pastoreada.
- La planilla usa coma como separador decimal. Un punto se interpreta como separador de miles.

## Cómo se calculan las cifras

- **Rendimiento promedio:** ponderado por hectárea. Un lote de 100 ha pesa más que uno de 10 ha.
- **Hectáreas:** cada sector de un lote se suma una sola vez por campaña, aunque se hayan sembrado varios cultivos en ese mismo sector.
- **Sin rendimiento:** los registros con rendimiento vacío no entran en los promedios. Los registros con `0` sí entran, porque cuentan como cultivo perdido.
- **Doble cultivo:** cuando en una campaña un lote tiene dos cultivos (por ejemplo cebada cosechada y soja de segunda), la ficha los muestra por separado. Nunca se promedian entre sí.
- **Cultivos agrupados:** los nombres con detalle entre paréntesis, como `Avena (con barbecho)`, se agrupan bajo su cultivo principal para los filtros. El segundo filtro, **Tipo de cultivo**, aparece cuando un cultivo tiene más de una variante.

## Estructura del proyecto

```
index.html   Estructura de la página: barra lateral, pestañas y paneles.
style.css    Estilos y diseño responsive.
app.js       Lectura de datos, filtros, gráficos, tablas e interacción.
config.js    Enlace a la planilla publicada y título.
data.csv     Copia local de respaldo de la planilla.
```

## Publicar o modificar

1. En la planilla, publicar la pestaña "Tabla" como CSV (Archivo › Compartir › Publicar en la web) y pegar el enlace en `config.js`, en `sheetCsvUrl`.
2. Para ver la app en local, abrir `index.html` con un servidor de archivos estáticos (por ejemplo `python3 -m http.server`).
3. Para publicar, subir el repositorio a GitHub y activar GitHub Pages desde la rama `main`, carpeta raíz.

Cuando se cambian los archivos `app.js` o `style.css`, conviene subir el número de versión en `index.html` (`?v=7`, `?v=8`, etc.) para que el navegador no use la versión anterior guardada.

## Tecnologías

HTML, CSS y JavaScript sin frameworks. [Chart.js](https://www.chartjs.org/) para los gráficos y [PapaParse](https://www.papaparse.com/) para leer el CSV. Tipografías Instrument Serif y Hanken Grotesk.
