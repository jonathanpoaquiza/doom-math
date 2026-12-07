# DooMath

Tutor académico: sube una foto del ejercicio y recibe una explicación paso a paso.

## Desarrollo local

1. Instala las dependencias con `npm install`.
2. Copia `.env.example` a `.env.local` y configura `GEMINI_API_KEY`. `GEMINI_MODEL` es opcional; por defecto se usa `gemini-3.1-flash-lite`.
3. Ejecuta `npm run dev` y abre `http://localhost:3000`.

La conexión de resolución se usa exclusivamente en el servidor. Se pueden seleccionar imágenes JPG, PNG y WebP de hasta 8 MB; el navegador las optimiza para enviar un archivo de hasta 4 MiB. DooMath no conserva las imágenes. Las sesiones recientes viven solo en memoria del navegador y se pierden al recargar o cerrar la página. No se usa base de datos.

## Despliegue en Vercel

En **Project Settings → Environment Variables**, agrega `GEMINI_API_KEY` con tu clave de Google AI Studio y habilítala para **Production** (y **Preview** si también pruebas previews). Puedes agregar `GEMINI_MODEL` si necesitas elegir otro modelo. Guarda los cambios y crea un nuevo despliegue: las variables no se aplican a despliegues existentes. No publiques la clave en el repositorio ni uses el prefijo `NEXT_PUBLIC_`.

La ruta de resolución permite hasta 15 segundos para responder a Gemini, sin reintentos automáticos. Las imágenes se convierten a un formato compatible y se optimizan en el navegador para mantener la carga por debajo del límite de Vercel.

## Comprobaciones

```bash
npm run lint
npm run build
```