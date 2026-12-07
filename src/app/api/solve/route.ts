import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { SOLVER_INSTRUCTIONS } from "@/lib/prompts";
import { ExerciseSolutionSchema } from "@/types/exercise";

const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const runtime = "nodejs";
export const maxDuration = 60;

function getProviderStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) return undefined;
  return typeof error.status === "number" ? error.status : undefined;
}

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    subject: { type: Type.STRING },
    topic: { type: Type.STRING },
    recognized_exercise: { type: Type.STRING },
    given_data: { type: Type.ARRAY, items: { type: Type.STRING } },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          explanation: { type: Type.STRING },
          formula: { type: Type.STRING },
          result: { type: Type.STRING },
        },
        required: ["title", "explanation", "formula", "result"],
      },
    },
    final_answer: { type: Type.STRING },
    verification: { type: Type.STRING },
    confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
    needs_clarification: { type: Type.BOOLEAN },
    clarification_message: { type: Type.STRING },
  },
  required: [
    "subject",
    "topic",
    "recognized_exercise",
    "given_data",
    "steps",
    "final_answer",
    "verification",
    "confidence",
    "needs_clarification",
    "clarification_message",
  ],
};

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Falta GEMINI_API_KEY en las variables de entorno del servidor. En Vercel, configúrala para Production y vuelve a desplegar." },
      { status: 503 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_IMAGE_SIZE + 64 * 1024) {
    return NextResponse.json({ error: "La imagen supera el límite de 8 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "No se pudo leer el archivo enviado." }, { status: 400 });
  }

  const image = formData.get("image");
  if (!(image instanceof File)) {
    return NextResponse.json({ error: "Selecciona una imagen para analizar." }, { status: 400 });
  }
  if (!ALLOWED_MIME_TYPES.has(image.type)) {
    return NextResponse.json({ error: "Formato no admitido. Usa JPG, PNG o WebP." }, { status: 415 });
  }
  if (image.size === 0 || image.size > MAX_IMAGE_SIZE) {
    return NextResponse.json({ error: "La imagen debe pesar entre 1 byte y 8 MB." }, { status: 413 });
  }

  try {
    const imageBase64 = Buffer.from(await image.arrayBuffer()).toString("base64");
    const ai = new GoogleGenAI({ apiKey });
    const requestOptions = {
      model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: SOLVER_INSTRUCTIONS },
            { inlineData: { mimeType: image.type, data: imageBase64 } },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0.2,
        maxOutputTokens: 1200,
        thinkingConfig: { thinkingLevel: "minimal" },
      },
    };
    let response: Awaited<ReturnType<typeof ai.models.generateContent>>;
    let attempt = 0;
    while (true) {
      try {
        response = await ai.models.generateContent(requestOptions);
        break;
      } catch (error) {
        const status = getProviderStatus(error);
        if (![429, 500, 503].includes(status ?? 0) || attempt >= 1) throw error;
        attempt += 1;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    if (!response.text) {
      return NextResponse.json({ error: "No se pudo leer la solución. Prueba con otra foto." }, { status: 502 });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(response.text);
    } catch {
      return NextResponse.json({ error: "No se pudo interpretar la respuesta. Inténtalo de nuevo." }, { status: 502 });
    }

    const validated = ExerciseSolutionSchema.safeParse(parsed);
    if (!validated.success) {
      return NextResponse.json({ error: "La respuesta no cumplió el formato esperado. Inténtalo de nuevo." }, { status: 502 });
    }

    return NextResponse.json({ solution: validated.data });
  } catch (error) {
    const status = getProviderStatus(error);
    console.error("Exercise solve request failed with provider status:", status ?? "unknown");
    if (status === 429 || status === 503) {
      return NextResponse.json(
        { error: "El servicio está ocupado ahora mismo. Espera unos segundos y vuelve a intentarlo." },
        { status: 503 },
      );
    }
    if (status === 401 || status === 403) {
      return NextResponse.json(
        { error: "La configuración del servicio necesita revisión. Comprueba las credenciales del servidor." },
        { status: 502 },
      );
    }
    if (status === 404) {
      return NextResponse.json(
        { error: "El servicio de resolución no está disponible. Revisa la configuración del servidor." },
        { status: 502 },
      );
    }
    return NextResponse.json({ error: "No se pudo conectar con el servicio de resolución. Inténtalo de nuevo en un momento." }, { status: 502 });
  }
}