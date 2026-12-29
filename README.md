# Rotaciones y Rendimientos

Tablero para ver la historia productiva de un campo: qué se sembró en cada lote, en qué campaña, cuánto rindió y qué eventos climáticos hubo. Se actualiza solo a partir de una planilla de Google Sheets, así que quien carga los datos no necesita tocar esta app.

Se publica como sitio estático con GitHub Pages. No tiene servidor, base de datos ni inicio de sesión.

## Qué muestra

- **Campo:** la lectura de una campaña (hectáreas y rinde de cada cultivo contra su promedio histórico, lotes que repiten cultivo y eventos) junto al mapa de rotación: cada fila es un lote, cada columna una campaña y cada color un cultivo. El botón **Rindes** muestra en el mismo mapa cuánto se alejó cada cosecha del promedio histórico de su cultivo, en %; al tocar un cultivo se ven sus kg/ha.
- **Rindes:** todas las cosechas de un cultivo campaña por campaña y los lotes ordenados según cuánto rinden frente al promedio del campo.
- **Rotación:** rinde según lo que hubo justo antes en el lote, después de pastura y después de avena pastoreada.
- **Clima:** lluvia mes a mes de cada campaña, granizo, seca, ramularia, helada y viento por campaña, y cuánto rinde quitó cada uno.
- **Planilla:** todos los registros, con buscador, filtros y descarga para Excel.

Al tocar un lote en cualquier parte se abre su **ficha**: cómo rinde cada cultivo frente al campo y su historia completa.

## Cómo se usa

- Tocar un cultivo en la lista o en la leyenda deja solo ese cultivo encendido en el mapa.
- Las flechas de la campaña, o el encabezado de cada columna, cambian la campaña que se está leyendo.
- La dirección de la página guarda la vista: se puede copiar y mandar por mensaje.
- En el celular se puede agregar a la pantalla de inicio y se abre como una app.

## Fuente de datos

La fuente es una pestaña de Google Sheets publicada como CSV. Cada vez que se abre la app o se toca **Actualizar**, se lee la versión más reciente de la planilla.

Si la planilla no se puede leer, la app usa `data.csv`, una copia local que se actualiza a mano. En la barra superior se indica cuál de las dos fuentes está en uso.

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

Si encuentra un dato dudoso (un rinde en toneladas, una campaña mal escrita, un cultivo que no reconoce), la app muestra un aviso con el número de fila. No lo corrige ni lo descarta por su cuenta.

Reglas que la app supone:

- **Pastura** no es un cultivo: no lleva rendimiento.
- **Campo natural** y **Sin cultivo** tampoco cuentan como cultivo.
- Una avena pastoreada se carga sin rendimiento, con el nombre que indica que fue pastoreada.
- La planilla usa coma como separador decimal. Un punto se interpreta como separador de miles.

### Lluvias

La lluvia mensual se estima con [Open-Meteo](https://open-meteo.com/) (CC BY 4.0) para el punto definido en `config.js`, y se actualiza sola cada día. En la planilla, cada lluvia se anota en la pestaña **Lluvia diaria** (fecha y milímetros). La pestaña **Lluvias** las suma sola por mes y por campaña, de julio a junio, y es la que lee la app: cada mes con datos reemplaza a la estimación. La pestaña **Lluvias** tiene que estar publicada en la web.

La API gratuita de Open-Meteo es para uso no comercial.

## Cómo se calculan las cifras

- **Promedios:** ponderados por hectárea y siempre dentro de un mismo cultivo. Nunca se promedian cultivos distintos.
- **Soja de 2ª:** se compara solo con otras sojas de segunda.
- **Porcentaje en Campo y en el mapa de rindes:** contra el promedio histórico del cultivo en el campo.
- **Porcentaje en la ficha y en el orden de lotes:** contra el promedio del campo en la misma campaña, para no premiar a un lote por haber tenido un buen año.
- **Hectáreas:** cada sector de un lote se suma una vez por campaña, aunque haya tenido dos cultivos.
- **Rinde vacío:** no entra en los promedios. **Rinde 0:** entra, porque es un cultivo perdido.
- **Lo que hubo antes:** lo último que tuvo el lote justo antes de sembrar. Puede ser un cultivo de la misma campaña (la avena antes del maíz, la cebada antes de la soja de 2ª) o el último de la campaña anterior.
- **Repite:** mismo cultivo principal que en la campaña anterior del lote, sin contar pasturas ni verdeos sin cosecha.
- **Eventos en una fila sin cultivo:** se asignan al cultivo cosechado en ese lote y campaña.
- **Efecto del clima:** cada cultivo afectado se compara con los no afectados del mismo cultivo y campaña.
- **Menos de 3 cosechas:** se muestra atenuado o plegado.

## Estructura del proyecto

```
index.html            Estructura de la página.
style.css             Estilos, para computadora y celular.
app.js                Lectura de datos, cálculos, mapa, gráficos y ficha de lote.
config.js             Enlace a la planilla publicada y título.
data.csv              Copia de respaldo de la planilla.
manifest.webmanifest  Datos para instalarla en el celular.
tests/                Pruebas de los cálculos.
recursos/             Tipografía, íconos y lector de CSV.
```

## Publicar o modificar

1. En la planilla, publicar la pestaña "Tabla" como CSV (Archivo › Compartir › Publicar en la web) y pegar el enlace en `config.js`, en `sheetCsvUrl`.
2. Para ver la app en local, abrir `index.html` con un servidor de archivos estáticos (por ejemplo `python3 -m http.server`).
3. Para publicar, subir el repositorio a GitHub y activar GitHub Pages desde la rama `main`, carpeta raíz.

Cuando se cambian los archivos `app.js` o `style.css`, conviene subir el número de versión en `index.html` (`?v=8`, `?v=9`, etc.) para que el navegador no use la versión anterior guardada.

## Pruebas

Los cálculos tienen pruebas automáticas, que GitHub ejecuta en cada cambio. Para correrlas en la computadora, con Node 22:

```
node --test tests/*.test.js
```

## Tecnologías

HTML, CSS y JavaScript sin frameworks ni servicios externos. [PapaParse](https://www.papaparse.com/) para leer el CSV y la tipografía [Archivo](https://github.com/Omnibus-Type/Archivo), de Omnibus-Type, ambos incluidos en el repositorio.
