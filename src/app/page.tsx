"use client";

import {
  BookOpen, Camera, Check, ChevronRight, CircleHelp, Clock3, FileImage,
  ImagePlus, LoaderCircle, Sparkles, X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { MathContent } from "@/components/math-content";
import type { ExerciseSolution } from "@/types/exercise";

type RecentSolution = { id: string; subject: string; title: string; createdAt: string; solution: ExerciseSolution };
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_REQUEST_IMAGE_SIZE = 2 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_DIMENSION = 1600;

async function optimizeImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("No se pudo abrir esta imagen en el navegador. Prueba a convertirla a JPG o PNG.");
  }

  try {
    const longestSide = Math.max(bitmap.width, bitmap.height);
    const outputType = SUPPORTED_IMAGE_TYPES.has(file.type) ? file.type : "image/jpeg";
    const canKeepOriginal = outputType === file.type;
    if (canKeepOriginal && file.size <= MAX_REQUEST_IMAGE_SIZE && longestSide <= MAX_IMAGE_DIMENSION) {
      return file;
    }

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      if (canKeepOriginal && file.size <= MAX_REQUEST_IMAGE_SIZE) return file;
      throw new Error("No se pudo preparar la imagen. Inténtalo con otra foto.");
    }

    let scale = Math.min(1, MAX_IMAGE_DIMENSION / longestSide);
    for (let resizeAttempt = 0; resizeAttempt < 5; resizeAttempt += 1) {
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outputType, 0.88));
      if (!blob) {
        if (canKeepOriginal && file.size <= MAX_REQUEST_IMAGE_SIZE) return file;
        throw new Error("No se pudo preparar la imagen. Inténtalo con otra foto.");
      }
      if (blob.size <= MAX_REQUEST_IMAGE_SIZE) {
        if (canKeepOriginal && blob.size >= file.size && file.size <= MAX_REQUEST_IMAGE_SIZE) return file;
        const name = outputType === file.type ? file.name : `${file.name.replace(/\.[^.]+$/, "")}.jpg`;
        return new File([blob], name, { type: outputType });
      }

      scale *= Math.min(0.85, Math.sqrt(MAX_REQUEST_IMAGE_SIZE / blob.size) * 0.9);
    }

    if (canKeepOriginal && file.size <= MAX_REQUEST_IMAGE_SIZE) return file;
    throw new Error("No se pudo reducir la imagen lo suficiente. Prueba con una foto más pequeña.");
  } finally {
    bitmap.close();
  }
}

export default function Home() {
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [solution, setSolution] = useState<ExerciseSolution | null>(null);
  const [recent, setRecent] = useState<RecentSolution[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeView, setActiveView] = useState<"solve" | "history">("solve");
  const uploadInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function chooseImage(file?: File) {
    if (!file) return;
    setError("");
    setSolution(null);
    if (!file.type.startsWith("image/") && !/\.(avif|bmp|gif|heic|heif|jpe?g|png|svg|tiff?|webp)$/i.test(file.name)) {
      setImage(null);
      setPreviewUrl("");
      setError("Selecciona un archivo de imagen.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setImage(null);
      setPreviewUrl("");
      setError("La imagen supera el límite de 8 MB.");
      return;
    }
    setImage(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function solveExercise() {
    if (!image) return;
    setIsLoading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("image", await optimizeImage(image));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 85_000);
      let response: Response;
      try {
        response = await fetch("/api/solve", { method: "POST", body, signal: controller.signal });
      } finally {
        clearTimeout(timeoutId);
      }
      const payload = await response.json().catch(() => null) as { error?: string; solution?: ExerciseSolution } | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? `El servidor respondió con HTTP ${response.status}. Revisa los registros de Vercel.`);
      }
      if (!payload?.solution) throw new Error("El servidor no devolvió una solución válida. Inténtalo de nuevo.");
      const nextSolution = payload.solution;
      setSolution(nextSolution);
      setRecent((items) => [{
        id: crypto.randomUUID(),
        subject: nextSolution.subject,
        title: nextSolution.recognized_exercise,
        solution: nextSolution,
        createdAt: new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(new Date()),
      }, ...items].slice(0, 6));
    } catch (caught) {
      setError(
        caught instanceof DOMException && caught.name === "AbortError"
          ? "La resolución tardó más de lo esperado y se canceló. Inténtalo de nuevo."
          : caught instanceof Error ? caught.message : "Ocurrió un error inesperado. Inténtalo de nuevo.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function startOver() {
    setImage(null);
    setPreviewUrl("");
    setSolution(null);
    setError("");
    if (uploadInput.current) uploadInput.current.value = "";
    if (cameraInput.current) cameraInput.current.value = "";
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <a className="brand" href="#inicio">DooMath<span>.</span></a>
        {recent.length > 0 && (
          <button className="history-toggle" onClick={() => setActiveView(activeView === "solve" ? "history" : "solve")}>
            {activeView === "solve" ? "Historial" : "Volver al ejercicio"}
          </button>
        )}
      </header>

      <main className="main-area" id="inicio">
        {activeView === "history" ? (
          <section className="content-wrap history-view">
            <div className="page-heading">
              <h1>Historial</h1>
              <p>Ejercicios resueltos durante esta visita.</p>
            </div>
            <div className="history-list">
              {recent.map((item) => (
                <button
                  className="history-row"
                  key={item.id}
                  onClick={() => {
                    setSolution(item.solution);
                    setImage(null);
                    setPreviewUrl("");
                    setError("");
                    setActiveView("solve");
                  }}
                >
                  <BookOpen size={18} />
                  <span className="history-copy">
                    <strong>{item.title || "Ejercicio sin título"}</strong>
                    <span>{item.subject}</span>
                  </span>
                  <span className="history-time"><Clock3 size={14} />{item.createdAt}</span>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section className="content-wrap">
            <section className="solver-column" aria-label="Resolver ejercicio">
              <div className="section-title-row">
                <div>
                  <h2>{image ? "Imagen del ejercicio" : "Añade tu ejercicio"}</h2>
                  {!image && <p>Elige una foto desde tu dispositivo o toma una ahora.</p>}
                </div>
                {image && <button className="text-button" onClick={startOver}><X size={15} />Quitar imagen</button>}
              </div>
              <div className={`upload-panel ${image ? "has-image" : ""}`}>
                <input
                  ref={uploadInput}
                  className="visually-hidden"
                  type="file"
                  accept="image/*"
                  onChange={(event) => chooseImage(event.target.files?.[0])}
                  aria-hidden="true"
                  tabIndex={-1}
                />
                <input
                  ref={cameraInput}
                  className="visually-hidden"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(event) => chooseImage(event.target.files?.[0])}
                  aria-hidden="true"
                  tabIndex={-1}
                />
                {previewUrl ? (
                  <div className="preview-wrap">
                    <Image className="image-preview" src={previewUrl} alt="Vista previa del ejercicio" width={1000} height={700} unoptimized />
                    <div className="preview-caption">
                      <FileImage size={16} />
                      <span>{image?.name}</span>
                      <span className="preview-size">{((image?.size ?? 0) / (1024 * 1024)).toFixed(1)} MB</span>
                    </div>
                  </div>
                ) : (
                  <div className="upload-empty">
                    <div className="upload-actions">
                      <button className="image-action" onClick={() => cameraInput.current?.click()}>
                        <Camera size={19} />
                        <span>Tomar foto</span>
                      </button>
                      <button className="image-action" onClick={() => uploadInput.current?.click()}>
                        <ImagePlus size={19} />
                        <span>Elegir imagen</span>
                      </button>
                    </div>
                    <p className="file-note">Cualquier formato de imagen · máximo 20 MB</p>
                  </div>
                )}
                {isLoading && (
                  <div className="loading-overlay">
                    <LoaderCircle className="spin" size={28} />
                    <span>Analizando ejercicio…</span>
                  </div>
                )}
              </div>
              {error && <div className="error-message" role="alert"><CircleHelp size={17} /><span>{error}</span></div>}
              {image && !solution && (
                <button className="solve-button" onClick={solveExercise} disabled={isLoading}>
                  {isLoading ? <LoaderCircle className="spin" size={17} /> : <Sparkles size={17} />}
                  {isLoading ? "Analizando tu ejercicio…" : "Explicar ejercicio"}
                  {!isLoading && <ChevronRight size={17} />}
                </button>
              )}
              {solution && (
                <div className="solution-panel">
                  <div className="solution-header">
                    <div>
                      <p className="eyebrow">EJERCICIO IDENTIFICADO</p>
                      <h2><MathContent text={solution.subject.replace(/^#{1,6}\s*/, "")} /><span className="subject-separator">/</span><MathContent text={solution.topic.replace(/^#{1,6}\s*/, "")} /></h2>
                    </div>
                    <span className={`confidence-badge confidence-${solution.confidence}`}>
                      {solution.confidence === "high" ? "Alta confianza" : solution.confidence === "medium" ? "Confianza media" : "Revisar imagen"}
                    </span>
                  </div>
                  <div className="recognized-box"><span className="mini-label">ENUNCIADO</span><div className="recognized-content"><MathContent text={solution.recognized_exercise} /></div></div>
                  {solution.given_data.length > 0 && (
                    <div className="given-data">
                      <span className="mini-label">DATOS</span>
                      <div>{solution.given_data.map((datum, index) => <span className="data-chip" key={`${datum}-${index}`}><MathContent text={datum} /></span>)}</div>
                    </div>
                  )}
                  <div className="steps-heading"><span className="mini-label">PROCEDIMIENTO</span><span>{solution.steps.length} pasos</span></div>
                  <ol className="steps-list">
                    {solution.steps.map((step, index) => (
                      <li className="step-row" key={`${step.title}-${index}`}>
                        <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
                        <div className="step-content">
                          <h3><MathContent text={step.title} /></h3>
                          <div className="step-explanation"><MathContent text={step.explanation} /></div>
                          {step.formula && <div className="formula-line"><MathContent text={step.formula} display /></div>}
                          {step.result && <div className="step-result"><MathContent text={step.result} /></div>}
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="answer-box">
                    <div className="answer-title"><span className="answer-check"><Check size={16} /></span><span>RESPUESTA</span></div>
                    <div className="answer-content"><MathContent text={solution.final_answer} /></div>
                    {solution.verification && <div className="verification-line"><strong>Comprobación</strong><div><MathContent text={solution.verification} /></div></div>}
                  </div>
                  {solution.needs_clarification && (
                    <div className="clarification-box">
                      <CircleHelp size={18} />
                      <div><strong>Necesitamos aclarar algo</strong><div className="clarification-content"><MathContent text={solution.clarification_message || "Algunos detalles de la imagen no se distinguen con seguridad. Prueba con una foto más nítida."} /></div></div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </section>
        )}
      </main>
      <footer className="page-footer">© 2026 DooMath · Autor: Patín · Todos los derechos reservados.</footer>
    </div>
  );
}