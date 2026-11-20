# DooMath

Tutor académico: sube una foto del ejercicio y recibe una explicación paso a paso.

## Desarrollo local

1. Instala las dependencias con `npm install`.
2. Copia `.env.example` a `.env.local` y configura `GEMINI_API_KEY`. `GEMINI_MODEL` es opcional; por defecto se usa `gemini-3.8-flash`.
3. Ejecuta `npm run dev` y abre `http://localhost:3000`.

La conexión de resolución se usa exclusivamente en el servidor. La API acepta imágenes JPG, PNG y WebP de hasta 8 MB; DooMath no conserva las imágenes. Las sesiones recientes viven solo en memoria del navegador y se pierden al recargar o cerrar la página. No se usa base de datos.

## Comprobaciones

```bash
npm run lint
npm run build
```