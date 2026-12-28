// Configuración del tablero.
// 1) En Google Sheets: Archivo > Compartir > Publicar en la web.
// 2) En "Vínculo", elegí la pestaña "Tabla" y el formato "Valores separados por comas (.csv)".
// 3) Copiá el enlace y pegalo abajo, entre comillas.
const CONFIG = {
  sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSxLyfRSqa-pDPpmJT-Bx1o3z7OiVv4gQvLSdAR4rbXWDlf64h6B0Y0b9CnYOdgngN5zaeQgaPIWkgv/pub?gid=1419479729&single=true&output=csv",
  // Pestaña "Lluvias" de la misma planilla (milímetros por mes). También tiene que estar publicada en la web.
  lluviasCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSxLyfRSqa-pDPpmJT-Bx1o3z7OiVv4gQvLSdAR4rbXWDlf64h6B0Y0b9CnYOdgngN5zaeQgaPIWkgv/pub?gid=20262027&single=true&output=csv",
  // Punto aproximado para estimar la lluvia (entre Azul y Tandil)
  latitud: -37.05,
  longitud: -59.5,
  fallbackCsv: "data.csv",
  titulo: "Rotaciones y Rendimientos"
};
