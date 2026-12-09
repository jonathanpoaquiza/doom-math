# DooMath

DooMath es una aplicación web que recibe una foto de un ejercicio académico y devuelve una explicación en español: materia, tema, datos, procedimiento, respuesta y, cuando se puede, una comprobación.

## 1. Tecnologías

- Next.js 16 con App Router y TypeScript.
- React 19 y Tailwind CSS 4.
- Google Gemini mediante el SDK oficial `@google/genai`.
- Zod para validar la respuesta generada por el modelo.
- Lucide React para los iconos de la interfaz.
- Vercel para compilar y alojar la aplicación.

La aplicación no usa base de datos. El historial de ejercicios existe únicamente en memoria del navegador y se borra al recargar la página o cerrar la pestaña.

## 2. Creación y estructura

Para reproducir el scaffold inicial se puede crear una aplicación Next.js con TypeScript, ESLint, Tailwind CSS, App Router y el directorio `src`:

```bash
npx create-next-app@16.4.6
```

En el asistente, selecciona las opciones anteriores y configura el alias de importación como `@/*`. Después, instala las dependencias de la aplicación:

```bash
npm install @google/genai lucide-react zod
```

La lógica principal está organizada así:

```text
src/
  app/
    api/solve/route.ts   # Endpoint que valida la imagen y llama a Gemini
    globals.css          # Estilos globales y diseño adaptable
    layout.tsx           # Layout raíz, fuentes y metadatos
    page.tsx             # Interfaz, carga de imagen, estado y resultado
  lib/
    prompts.ts           # Instrucciones que se envían al modelo
  types/
    exercise.ts          # Esquema Zod y tipo de respuesta
```

## 3. Cómo funciona la resolución

1. La persona elige una imagen o toma una foto.
2. El navegador acepta imágenes de hasta 20 MB cuyo formato pueda abrir. Redimensiona las imágenes grandes a un máximo aproximado de 1600 px y las prepara para enviarlas en un formato compatible (JPEG, PNG o WebP), procurando que el archivo resultante no supere 2 MiB.
3. El navegador envía la imagen como `multipart/form-data` a `POST /api/solve`. La clave de Gemini nunca se envía al navegador.
4. El endpoint comprueba que la solicitud incluya una imagen válida, en un formato admitido y dentro del límite del servidor.
5. El servidor envía la imagen y las instrucciones de [prompts.ts](./src/lib/prompts.ts) a Gemini. El modelo predeterminado es `gemini-3.1-flash-lite`; `GEMINI_MODEL` permite configurar otro modelo compatible.
6. La respuesta se solicita en JSON y se valida con [exercise.ts](./src/types/exercise.ts). Si falta un campo o la respuesta no cumple el esquema, la API devuelve un error en lugar de mostrar una solución incompleta.
7. El navegador muestra el procedimiento y guarda hasta seis ejercicios en un historial temporal de la sesión.

La foto no se guarda en una base de datos ni en el historial; solo se conserva en memoria mientras se procesa y se muestra la vista previa.

## 4. Requisitos

- Node.js compatible con Next.js 16 (Node.js 20.9 o posterior).
- npm.
- Una clave de Google AI Studio con acceso a un modelo Gemini que acepte imágenes.
- Una cuenta de Vercel para el despliegue.

## 5. Configurar y ejecutar localmente

1. Clona el repositorio y entra al directorio:

   ```bash
   git clone https://github.com/jonathanpoaquiza/doom-math.git
   cd doom-math
   ```

2. Instala las dependencias según el lockfile:

   ```bash
   npm ci
   ```

3. Crea `.env.local` a partir de `.env.example`.

   En PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   En macOS o Linux:

   ```bash
   cp .env.example .env.local
   ```

4. Edita `.env.local` y asigna la clave de AI Studio:

   ```dotenv
   GEMINI_API_KEY=tu_clave_de_google_ai_studio
   GEMINI_MODEL=gemini-3.1-flash-lite
   ```

   `GEMINI_MODEL` es opcional; si se omite, el servidor usa `gemini-3.1-flash-lite`. Mantén las variables en el servidor: no uses el prefijo `NEXT_PUBLIC_` ni subas `.env.local` al repositorio.

5. Inicia el servidor de desarrollo:

   ```bash
   npm run dev
   ```

6. Abre <http://localhost:3000>.

Para detener el servidor, usa `Ctrl+C`.

## 6. Configuración de la API de Gemini

El endpoint está en [route.ts](./src/app/api/solve/route.ts). Lee `GEMINI_API_KEY` del entorno del servidor y no requiere ninguna clave en el cliente.

Configuración actual del servicio:

- Modelo predeterminado: `gemini-3.1-flash-lite`.
- Salida estructurada en JSON, validada de nuevo en el servidor con Zod.
- Máximo de 800 tokens de salida.
- Un solo intento por solicitud (sin reintentos automáticos largos).
- Timeout de la llamada a Gemini: 80 segundos.
- Duración máxima declarada para la función: 90 segundos.
- El navegador cancela la espera después de 85 segundos.

Los límites ayudan a evitar esperas indefinidas, pero no pueden garantizar que Gemini responda si el proveedor está saturado o devuelve `DEADLINE_EXCEEDED`. En ese caso revisa los registros del despliegue y confirma que `GEMINI_MODEL` sea válido y esté habilitado para la clave configurada.

## 7. Imágenes aceptadas

El selector usa `image/*` y permite elegir formatos de imagen que el navegador pueda decodificar. Los formatos que no sean JPEG, PNG o WebP se convierten en el navegador antes de enviarse a la API. Las imágenes de más de 20 MB se rechazan.

La API recibe JPEG, PNG o WebP de hasta 8 MiB. La interfaz prepara normalmente un archivo de hasta 2 MiB, por debajo de ese límite. La compatibilidad con formatos poco comunes depende de que el navegador pueda abrirlos; HEIC/HEIF, por ejemplo, puede no estar disponible en todos los navegadores.

## 8. Despliegue en Vercel

### Conectar el repositorio

1. Sube el código a GitHub.
2. En Vercel, selecciona **Add New → Project** e importa `jonathanpoaquiza/doom-math`.
3. Deja que Vercel detecte Next.js. Usa la raíz del repositorio como **Root Directory** y conserva los comandos predeterminados.
4. Antes del primer despliegue, agrega las variables de entorno indicadas abajo.
5. Pulsa **Deploy**. Vercel instalará las dependencias y ejecutará el build de producción.

### Variables de entorno

En **Project Settings → Environment Variables**, agrega:

| Variable | Requerida | Descripción |
| --- | --- | --- |
| `GEMINI_API_KEY` | Sí | Clave de Google AI Studio. |
| `GEMINI_MODEL` | No | Modelo Gemini compatible con entrada de imagen. Por defecto: `gemini-3.1-flash-lite`. |

Selecciona **Production** y, si usas despliegues de prueba, también **Preview**. Guarda los cambios y crea un despliegue nuevo: modificar una variable no actualiza los despliegues ya creados.

No escribas la clave en el código, en el navegador, en `README.md` ni en GitHub. Si una clave se expone accidentalmente, revócala y genera una nueva en Google AI Studio.

### Publicar cambios posteriores

Los despliegues conectados a GitHub se actualizan cuando se publica un commit en la rama de producción. Para aplicar cambios de código o de variables:

1. Confirma los cambios y súbelos a la rama configurada como **Production Branch**.
2. Espera a que termine el despliegue en Vercel.
3. Comprueba que el estado sea **Ready** y prueba la carga y resolución de una imagen.

## 9. Diagnóstico de despliegue y errores

### Revisar compilación y registros

En el panel de Vercel, abre **Deployments**, selecciona el despliegue y revisa **Build Logs**. Para consultar los logs desde la CLI:

```bash
npx vercel inspect <deployment-id> --logs
```

Los errores durante la ejecución de `/api/solve` aparecen en los logs de runtime:

```bash
npx vercel logs <deployment-url> --json
```

El endpoint registra el estado y un mensaje del proveedor con la clave y cadenas Base64 redactadas.

### Errores habituales

- **Falta `GEMINI_API_KEY` / HTTP 503:** confirma que la variable existe para el entorno correcto y vuelve a desplegar.
- **HTTP 401 o 403:** revisa que la clave sea válida y tenga acceso al servicio.
- **HTTP 404:** comprueba el nombre configurado en `GEMINI_MODEL`.
- **HTTP 400:** revisa el modelo y los parámetros que admite. La aplicación elige la configuración de razonamiento según la familia del modelo.
- **HTTP 429 o 503 del proveedor:** puede indicar cuota o saturación temporal.
- **HTTP 504 / `DEADLINE_EXCEEDED`:** Gemini no terminó antes de su propio límite. Revisa el mensaje seguro del proveedor en los logs y verifica modelo, cuota y estado del servicio.
- **Error al abrir una imagen:** el navegador no puede decodificar ese formato; conviértela a JPEG o PNG.
- **Despliegue en estado Error:** abre el build log y corrige el primer error de compilación o tipos antes de intentar otro despliegue.

## 10. Comprobaciones antes de publicar

```bash
npm run lint
npm run build
```

`npm run build` ejecuta la compilación optimizada y la comprobación de TypeScript.

## 11. Comandos disponibles

| Comando | Uso |
| --- | --- |
| `npm run dev` | Servidor de desarrollo. |
| `npm run lint` | Ejecuta ESLint. |
| `npm run build` | Compila para producción y comprueba TypeScript. |
| `npm run start` | Ejecuta la versión compilada localmente. |
