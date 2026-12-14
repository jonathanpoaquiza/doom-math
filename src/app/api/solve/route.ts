import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { SOLVER_INSTRUCTIONS } from "@/lib/prompts";
import { ExerciseSolutionSchema } from "@/types/exercise";

const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const maxDuration = 90;

function getProviderStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) return undefined;
  return typeof error.status === "number" ? error.status : undefined;
}

function getSafeProviderError(error: unknown, apiKey: string): string {
  const message = error instanceof Error ? error.message : "Unknown provider error";
  return message
    .replaceAll(apiKey, "[REDACTED]")
    .replace(/[A-Za-z0-9+/]{300,}={0,2}/g, "[REDACTED_DATA]")
    .slice(0, 1000);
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
    graph: {
      type: Type.OBJECT,
      properties: {
        should_graph: { type: Type.BOOLEAN },
        description: { type: Type.STRING },
        variable: { type: Type.STRING },
        x_min: { type: Type.NUMBER },
        x_max: { type: Type.NUMBER },
        points: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } },
            required: ["x", "y"],
          },
        },
      },
      required: ["should_graph", "description", "variable", "x_min", "x_max", "points"],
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
    "graph",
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
  const isTextRequest = request.headers.get("content-type")?.includes("application/json") ?? false;
  let image: File | null = null;
  let exerciseText = "";

  if (isTextRequest) {
    if (contentLength > 16 * 1024) {
      return NextResponse.json({ error: "El enunciado supera el límite permitido." }, { status: 413 });
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json({ error: "No se pudo leer el enunciado enviado." }, { status: 400 });
    }
    if (typeof payload !== "object" || payload === null || !("exercise" in payload) || typeof payload.exercise !== "string") {
      return NextResponse.json({ error: "Escribe el enunciado que quieres resolver." }, { status: 400 });
    }
    exerciseText = payload.exercise.trim();
    if (!exerciseText) {
      return NextResponse.json({ error: "Escribe el enunciado que quieres resolver." }, { status: 400 });
    }
    if (exerciseText.length > 4000) {
      return NextResponse.json({ error: "El enunciado no puede superar los 4000 caracteres." }, { status: 413 });
    }
  } else {
    if (contentLength > MAX_IMAGE_SIZE + 64 * 1024) {
      return NextResponse.json({ error: "La imagen supera el límite de 8 MB." }, { status: 413 });
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "No se pudo leer el archivo enviado." }, { status: 400 });
    }

    const formImage = formData.get("image");
    if (!(formImage instanceof File)) {
      return NextResponse.json({ error: "Selecciona una imagen para analizar." }, { status: 400 });
    }
    if (!ALLOWED_MIME_TYPES.has(formImage.type)) {
      return NextResponse.json({ error: "Formato no admitido. Usa JPG, PNG o WebP." }, { status: 415 });
    }
    if (formImage.size === 0 || formImage.size > MAX_IMAGE_SIZE) {
      return NextResponse.json({ error: "La imagen debe pesar entre 1 byte y 8 MB." }, { status: 413 });
    }
    image = formImage;
  }

  try {
    const parts = image
      ? [
          { text: SOLVER_INSTRUCTIONS },
          { inlineData: { mimeType: image.type, data: Buffer.from(await image.arrayBuffer()).toString("base64") } },
        ]
      : [{ text: `${SOLVER_INSTRUCTIONS}\n\nEnunciado del estudiante:\n${exerciseText}` }];
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 80_000,
        retryOptions: { attempts: 1 },
      },
    });
    const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
    const usesGemini3 = model.startsWith("gemini-3");
    const usesGemini25 = model.startsWith("gemini-2.5");
    const requestOptions = {
      model,
      contents: [
        {
          role: "user",
          parts,
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema,
        maxOutputTokens: 1800,
        ...(usesGemini3
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : usesGemini25
            ? { temperature: 0.2, thinkingConfig: { thinkingBudget: 0 } }
            : { temperature: 0.2 }),
      },
    };
    const response = await ai.models.generateContent(requestOptions);

    if (!response.text) {
      return NextResponse.json({ error: "No se pudo leer la solución. Prueba con otra foto o revisa el enunciado." }, { status: 502 });
    }
    if (response.candidates?.[0]?.finishReason === "MAX_TOKENS") {
      return NextResponse.json({ error: "La explicación excedió el límite de respuesta. Inténtalo de nuevo con un enunciado más específico o una foto más clara." }, { status: 502 });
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
    console.error("Exercise solve request failed:", {
      status: status ?? "unknown",
      providerError: getSafeProviderError(error, apiKey),
    });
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
    if (status === 400) {
      return NextResponse.json(
        { error: "Gemini rechazó la solicitud. Revisa que GEMINI_MODEL esté disponible y admita imágenes." },
        { status: 502 },
      );
    }
    if (status === 504) {
      return NextResponse.json(
        { error: "Gemini tardó demasiado en responder. Inténtalo de nuevo en unos segundos." },
        { status: 504 },
      );
    }
    return NextResponse.json({ error: "No se pudo conectar con el servicio de resolución. Inténtalo de nuevo en un momento." }, { status: 502 });
  }
}