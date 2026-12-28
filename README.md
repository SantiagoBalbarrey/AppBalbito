# Las 2 N · Tablero de rotaciones y rendimientos

Tablero web que lee la pestaña **Tabla** de la planilla de Las 2 N y muestra rendimientos por lote, campaña y cultivo, además de eventos e impacto en el rendimiento.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Estructura de la página |
| `style.css` | Diseño |
| `app.js` | Lectura de datos, cálculos y gráficos |
| `config.js` | Enlace de la planilla publicada (lo completás vos) |
| `data.csv` | Copia de respaldo de los datos, por si el enlace no responde |
| `README.md` | Estas instrucciones |

## Paso 1: publicar la pestaña "Tabla" de la planilla

1. Abrí la planilla en Google Sheets.
2. Menú **Archivo > Compartir > Publicar en la web**.
3. En el primer desplegable elegí la pestaña **Tabla** (no "Documento completo").
4. En el segundo desplegable elegí **Valores separados por comas (.csv)**.
5. Hacé clic en **Publicar** y confirmá.
6. Copiá el enlace que aparece.

Cada vez que cambies la planilla, el tablero toma los cambios al recargar la página o al tocar **Actualizar**.

## Paso 2: pegar el enlace en `config.js`

Abrí `config.js` y reemplazá `PEGAR_ENLACE_CSV_AQUI` por el enlace copiado, entre comillas. Debería quedar algo así:

```js
sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/XXXX/pub?gid=1419479729&single=true&output=csv",
```

## Paso 3: subir los archivos a GitHub

1. Entrá a github.com y creá un repositorio nuevo, por ejemplo `las2n-tablero`. Puede ser público.
2. En la página del repositorio, hacé clic en **Add file > Upload files**.
3. Arrastrá los seis archivos: `index.html`, `style.css`, `app.js`, `config.js`, `data.csv` y `README.md`.
4. Hacé clic en **Commit changes**.

## Paso 4: activar GitHub Pages

1. En el repositorio, entrá a **Settings > Pages**.
2. En **Build and deployment > Source**, elegí **Deploy from a branch**.
3. En **Branch**, elegí `main` y la carpeta `/ (root)`. Confirmá con **Save**.
4. Esperá uno o dos minutos y recargá la página. Va a aparecer la dirección del tablero, con este formato:
   `https://TU-USUARIO.github.io/las2n-tablero/`

## Probarlo en tu computadora

Si abrís `index.html` con doble clic, el navegador puede bloquear la lectura de los datos. Para probarlo localmente:

1. Abrí una terminal en la carpeta del tablero.
2. Ejecutá `python3 -m http.server 8000` (o `python -m http.server 8000` en Windows).
3. Abrí en el navegador `http://localhost:8000`.

## Cómo leer el tablero

- **Filtros** arriba: campaña, cultivo y lote. Se aplican a todo el tablero, salvo el mapa de calor, que tiene su propio selector de cultivo.
- **Rendimiento promedio** se calcula ponderado por hectárea: los lotes más grandes pesan más.
- **Hectáreas** suma cada lote por campaña una sola vez. Si un lote tiene dos subsectores con superficies distintas en la misma campaña, ambos cuentan.
- **Impacto de eventos** compara, por cultivo, el promedio de los registros con evento contra los que no tuvieron evento. Es un promedio simple por registro y no tiene en cuenta el lote ni la campaña, así que es una pista, no una conclusión.
- **Pastura** y otros usos sin cosecha aparecen en el detalle, pero no tienen rendimiento.

## Si algo no carga

- **"Copia local (data.csv)" aparece arriba:** el enlace de `config.js` no respondió. Revisá que la planilla siga publicada con la pestaña Tabla y el formato CSV.
- **"No se pudieron cargar los datos":** falta `data.csv` o la página se abrió sin servidor (ver "Probarlo en tu computadora").
