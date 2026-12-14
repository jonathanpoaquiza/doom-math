"use client";

import {
  BookOpen, Calculator, Camera, Check, ChevronLeft, ChevronRight, CircleHelp, Clock3, Delete, FileImage,
  ImagePlus, LoaderCircle, Sparkles, X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { MathContent } from "@/components/math-content";
import { GraphPlot } from "@/components/graph-plot";
import { MathEditor, type MathEditorHandle } from "@/components/math-editor";
import type { ExerciseSolution } from "@/types/exercise";

type RecentSolution = { id: string; subject: string; title: string; createdAt: string; solution: ExerciseSolution };
type KeypadCategory = "basic" | "functions" | "calculus" | "symbols";
type KeypadKey = { label: string; value: string };
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_REQUEST_IMAGE_SIZE = 2 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_DIMENSION = 1600;
const KEYPAD_CATEGORIES: { id: KeypadCategory; label: string; description: string }[] = [
  { id: "basic", label: "Básico", description: "Números y operaciones" },
  { id: "functions", label: "Funciones", description: "Trigonometría, logaritmos y más" },
  { id: "calculus", label: "Cálculo", description: "Derivadas, integrales y límites" },
  { id: "symbols", label: "Símbolos", description: "Constantes y notación matemática" },
];
const KEYPAD_KEYS: Record<KeypadCategory, KeypadKey[]> = {
  basic: [
    { label: "7", value: "7" }, { label: "8", value: "8" }, { label: "9", value: "9" }, { label: "÷", value: "\\div" },
    { label: "4", value: "4" }, { label: "5", value: "5" }, { label: "6", value: "6" }, { label: "×", value: "\\times" },
    { label: "1", value: "1" }, { label: "2", value: "2" }, { label: "3", value: "3" }, { label: "−", value: "-" },
    { label: "0", value: "0" }, { label: ".", value: "." }, { label: "=", value: "=" }, { label: "+", value: "+" },
    { label: "(", value: "(" }, { label: ")", value: ")" }, { label: "x", value: "x" }, { label: "y", value: "y" },
    { label: "x²", value: "^{2}" }, { label: "xⁿ", value: "^{\\placeholder{}}" }, { label: "√", value: "\\sqrt{\\placeholder{}}" }, { label: "a/b", value: "\\frac{\\placeholder{}}{\\placeholder{}}" },
  ],
  functions: [
    { label: "sin", value: "\\sin\\left(\\placeholder{}\\right)" }, { label: "cos", value: "\\cos\\left(\\placeholder{}\\right)" }, { label: "tan", value: "\\tan\\left(\\placeholder{}\\right)" },
    { label: "arcsin", value: "\\arcsin\\left(\\placeholder{}\\right)" }, { label: "arccos", value: "\\arccos\\left(\\placeholder{}\\right)" }, { label: "arctan", value: "\\arctan\\left(\\placeholder{}\\right)" },
    { label: "cot", value: "\\cot\\left(\\placeholder{}\\right)" }, { label: "sec", value: "\\sec\\left(\\placeholder{}\\right)" }, { label: "csc", value: "\\csc\\left(\\placeholder{}\\right)" },
    { label: "sinh", value: "\\sinh\\left(\\placeholder{}\\right)" }, { label: "cosh", value: "\\cosh\\left(\\placeholder{}\\right)" }, { label: "tanh", value: "\\tanh\\left(\\placeholder{}\\right)" },
    { label: "ln", value: "\\ln\\left(\\placeholder{}\\right)" }, { label: "log", value: "\\log\\left(\\placeholder{}\\right)" }, { label: "log base", value: "\\log_{\\placeholder{}}\\left(\\placeholder{}\\right)" },
    { label: "exp", value: "e^{\\placeholder{}}" }, { label: "abs", value: "\\left|\\placeholder{}\\right|" }, { label: "floor", value: "\\left\\lfloor\\placeholder{}\\right\\rfloor" },
    { label: "ceil", value: "\\left\\lceil\\placeholder{}\\right\\rceil" }, { label: "ⁿ√", value: "\\sqrt[\\placeholder{}]{\\placeholder{}}" },
  ],
  calculus: [
    { label: "d/dx", value: "\\frac{d}{dx}\\left(\\placeholder{}\\right)" }, { label: "d²/dx²", value: "\\frac{d^2}{dx^2}\\left(\\placeholder{}\\right)" },
    { label: "∂/∂x", value: "\\frac{\\partial}{\\partial x}\\left(\\placeholder{}\\right)" }, { label: "∫", value: "\\int\\placeholder{}\\,dx" },
    { label: "∫ límites", value: "\\int_{\\placeholder{}}^{\\placeholder{}}\\placeholder{}\\,dx" }, { label: "lim", value: "\\lim_{x\\to\\placeholder{}}\\placeholder{}" },
    { label: "Σ sumatoria", value: "\\sum_{i=1}^{n}\\placeholder{}" }, { label: "dy/dx", value: "\\frac{dy}{dx}" },
  ],
  symbols: [
    { label: "+", value: "+" }, { label: "−", value: "-" }, { label: "×", value: "\\times" }, { label: "÷", value: "\\div" }, { label: "=", value: "=" }, { label: "≈", value: "\\approx" },
    { label: "≡", value: "\\equiv" }, { label: "∝", value: "\\propto" }, { label: "±", value: "\\pm" }, { label: "≤", value: "\\le" }, { label: "≥", value: "\\ge" }, { label: "≠", value: "\\ne" },
    { label: "<", value: "<" }, { label: ">", value: ">" }, { label: "%", value: "\\%" }, { label: "°", value: "^{\\circ}" }, { label: "!", value: "!" }, { label: "∞", value: "\\infty" },
    { label: "π", value: "\\pi" }, { label: "e", value: "e" }, { label: "i", value: "i" }, { label: "θ", value: "\\theta" }, { label: "Δ", value: "\\Delta" }, { label: "∇", value: "\\nabla" },
    { label: "α", value: "\\alpha" }, { label: "β", value: "\\beta" }, { label: "γ", value: "\\gamma" }, { label: "λ", value: "\\lambda" }, { label: "μ", value: "\\mu" }, { label: "σ", value: "\\sigma" },
    { label: "ω", value: "\\omega" }, { label: "Ω", value: "\\Omega" }, { label: "→", value: "\\to" }, { label: "←", value: "\\leftarrow" }, { label: "↔", value: "\\leftrightarrow" }, { label: "∂", value: "\\partial" },
    { label: "∈", value: "\\in" }, { label: "∉", value: "\\notin" }, { label: "⊂", value: "\\subset" }, { label: "⊆", value: "\\subseteq" }, { label: "∪", value: "\\cup" }, { label: "∩", value: "\\cap" },
    { label: "∅", value: "\\emptyset" }, { label: "∀", value: "\\forall" }, { label: "∃", value: "\\exists" }, { label: "∑", value: "\\sum" }, { label: "∏", value: "\\prod" }, { label: "∴", value: "\\therefore" },
    { label: "( )", value: "\\left(\\placeholder{}\\right)" }, { label: "[ ]", value: "\\left[\\placeholder{}\\right]" }, { label: "{ }", value: "\\left\\{\\placeholder{}\\right\\}" }, { label: "| |", value: "\\left|\\placeholder{}\\right|" }, { label: "⟨ ⟩", value: "\\left\\langle\\placeholder{}\\right\\rangle" }, { label: ",", value: ", " },
  ],
};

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
  const [inputMode, setInputMode] = useState<"image" | "text">("image");
  const [exerciseText, setExerciseText] = useState("");
  const [keypadCategory, setKeypadCategory] = useState<KeypadCategory>("basic");
  const [mathEditorReady, setMathEditorReady] = useState(false);
  const uploadInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const exerciseInput = useRef<MathEditorHandle>(null);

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
    if (inputMode === "image" && !image) return;
    if (inputMode === "text" && !exerciseText.trim()) {
      setError("Escribe el ejercicio antes de continuar.");
      return;
    }
    if (inputMode === "text" && exerciseText.length > 4000) {
      setError("El ejercicio no puede superar los 4000 caracteres.");
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      const body = inputMode === "image"
        ? new FormData()
        : JSON.stringify({ exercise: exerciseText.trim() });
      if (body instanceof FormData && image) body.append("image", await optimizeImage(image));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 85_000);
      let response: Response;
      try {
        response = await fetch("/api/solve", {
          method: "POST",
          body,
          signal: controller.signal,
          ...(typeof body === "string" ? { headers: { "Content-Type": "application/json" } } : {}),
        });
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
    setExerciseText("");
    setSolution(null);
    setError("");
    if (uploadInput.current) uploadInput.current.value = "";
    if (cameraInput.current) cameraInput.current.value = "";
  }

  function updateExerciseText(value: string) {
    setExerciseText(value);
    setSolution(null);
    setError(value.length > 4000 ? "El ejercicio no puede superar los 4000 caracteres." : "");
  }

  function insertAtCursor(value: string) {
    exerciseInput.current?.insert(value);
  }

  function deleteAtCursor() {
    exerciseInput.current?.deleteBackward();
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <a className="brand" href="#inicio">
          <Image className="brand-logo" src="/ESPE.png" alt="" width={700} height={350} sizes="(max-width: 460px) 176px, 224px" />
          <span className="brand-name">DooMath<span>.</span></span>
        </a>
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
            <div className="page-heading">
              <span className="page-kicker">SOLUCIONADOR MATEMÁTICO</span>
            </div>
            <section className="solver-column" aria-label="Resolver ejercicio">
              <div className="input-mode-tabs" role="tablist" aria-label="Forma de ingresar el ejercicio">
                <button
                  id="photo-tab"
                  className={`input-mode-tab ${inputMode === "image" ? "is-active" : ""}`}
                  role="tab"
                  aria-selected={inputMode === "image"}
                  aria-controls="exercise-input-panel"
                  onClick={() => { setInputMode("image"); setMathEditorReady(false); setSolution(null); setError(""); }}
                >
                  <Camera size={17} /> Subir una foto
                </button>
                <button
                  id="text-tab"
                  className={`input-mode-tab ${inputMode === "text" ? "is-active" : ""}`}
                  role="tab"
                  aria-selected={inputMode === "text"}
                  aria-controls="exercise-input-panel"
                  onClick={() => { setInputMode("text"); setMathEditorReady(false); setSolution(null); setError(""); }}
                >
                  <Calculator size={17} /> Escribir ejercicio
                </button>
              </div>
              <div className="section-title-row">
                <div>
                </div>
                {inputMode === "image" && image && <button className="text-button" onClick={startOver}><X size={15} />Quitar imagen</button>}
              </div>
              <div id="exercise-input-panel" role="tabpanel" aria-labelledby={inputMode === "image" ? "photo-tab" : "text-tab"}>
              {inputMode === "image" ? <div className={`upload-panel ${image ? "has-image" : ""}`}>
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
              </div> : (
                <div className="manual-entry">
                  <label className="manual-input-label" htmlFor="exercise-text">Enunciado matemático</label>
                  <MathEditor
                    ref={exerciseInput}
                    initialValue={exerciseText}
                    onChange={updateExerciseText}
                    onReady={setMathEditorReady}
                  />
                  <div className="manual-input-meta">
                    <span>Escribe o usa los botones para agregar símbolos.</span>
                    <span>{exerciseText.length}/4000</span>
                  </div>
                  <div className="keypad-panel" aria-label="Teclado matemático">
                    <div className="keypad-categories" role="tablist" aria-label="Categorías del teclado">
                      {KEYPAD_CATEGORIES.map((category) => (
                        <button
                          className={`keypad-category ${keypadCategory === category.id ? "is-active" : ""}`}
                          id={`keypad-tab-${category.id}`}
                          key={category.id}
                          type="button"
                          role="tab"
                          aria-selected={keypadCategory === category.id}
                          aria-controls="keypad-panel"
                          onClick={() => setKeypadCategory(category.id)}
                        >
                          {category.label}
                        </button>
                      ))}
                    </div>
                    <div className="keypad-toolbar">
                      <span>{KEYPAD_CATEGORIES.find((category) => category.id === keypadCategory)?.description}</span>
                      <div>
                        <button className="keypad-tool-button" type="button" onClick={() => exerciseInput.current?.moveLeft()} aria-label="Mover cursor a la izquierda" title="Mover cursor a la izquierda" disabled={!mathEditorReady}><ChevronLeft size={16} /></button>
                        <button className="keypad-tool-button" type="button" onClick={() => exerciseInput.current?.moveRight()} aria-label="Mover cursor a la derecha" title="Mover cursor a la derecha" disabled={!mathEditorReady}><ChevronRight size={16} /></button>
                        <button className="keypad-tool-button" type="button" onClick={deleteAtCursor} aria-label="Borrar carácter" disabled={!mathEditorReady}><Delete size={16} />Borrar</button>
                        <button className="keypad-tool-button" type="button" onClick={() => exerciseInput.current?.clear()} disabled={!mathEditorReady}>Limpiar</button>
                      </div>
                    </div>
                    <div className={`keypad ${keypadCategory === "basic" ? "keypad-basic" : ""}`} id="keypad-panel" role="tabpanel" aria-labelledby={`keypad-tab-${keypadCategory}`}>
                      {KEYPAD_KEYS[keypadCategory].map((key) => (
                        <button
                          className="keypad-key"
                          key={`${key.label}-${key.value}`}
                          type="button"
                          title={`Insertar ${key.value}`}
                          onClick={() => insertAtCursor(key.value)}
                          disabled={!mathEditorReady}
                        >
                          {key.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              </div>
              {error && <div className="error-message" role="alert"><CircleHelp size={17} /><span>{error}</span></div>}
              {((inputMode === "image" && image) || (inputMode === "text" && exerciseText.trim())) && !solution && (
                <button className="solve-button" onClick={solveExercise} disabled={isLoading || (inputMode === "text" && exerciseText.length > 4000)}>
                  {isLoading ? <LoaderCircle className="spin" size={17} /> : <Sparkles size={17} />}
                  {isLoading ? "Analizando tu ejercicio…" : "Resolver ejercicio"}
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
                  {solution.graph.should_graph && <GraphPlot graph={solution.graph} />}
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
      <footer className="page-footer">
        <div className="footer-content">
          <a className="footer-brand" href="#inicio">DooMath<span>.</span></a>
          <p className="footer-credit">Autor: <strong>PATIN REA JOEL DARIO</strong></p>
          <p className="footer-copyright">© 2026 DooMath. Todos los derechos reservados.</p>
        </div>
      </footer>
    </div>
  );
}