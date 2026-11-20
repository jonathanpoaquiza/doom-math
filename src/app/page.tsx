"use client";

import {
  ArrowUpRight, BookOpen, Camera, Check, ChevronRight, CircleHelp,
  Clock3, FileImage, GraduationCap, History, ImagePlus, LoaderCircle,
  Sparkles, X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type DragEvent } from "react";
import type { ExerciseSolution } from "@/types/exercise";

type RecentSolution = { id: string; subject: string; title: string; createdAt: string; solution: ExerciseSolution };
const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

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
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setImage(null);
      setPreviewUrl("");
      setError("Usa una imagen JPG, PNG o WebP.");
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

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    chooseImage(event.dataTransfer.files[0]);
  }

  async function solveExercise() {
    if (!image) return;
    setIsLoading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("image", image);
      const response = await fetch("/api/solve", { method: "POST", body });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No se pudo analizar la imagen.");
      const nextSolution = payload.solution as ExerciseSolution;
      setSolution(nextSolution);
      setRecent((items) => [{
        id: crypto.randomUUID(),
        subject: nextSolution.subject,
        title: nextSolution.recognized_exercise,
        solution: nextSolution,
        createdAt: new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(new Date()),
      }, ...items].slice(0, 6));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado. Inténtalo de nuevo.");
    } finally {
      setIsLoading(false);
    }
  }

  function startOver() {
    setImage(null);
    setPreviewUrl("");
    setSolution(null);
    setError("");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#inicio" aria-label="DooMath, inicio">
          <span className="brand-mark"><GraduationCap size={21} strokeWidth={2.2} /></span>
          <span>DooMath<span className="brand-period">.</span></span>
        </a>
        <div className="sidebar-label">TU ESPACIO</div>
        <nav className="primary-nav" aria-label="Navegación principal">
          <button className={`nav-item ${activeView === "solve" ? "is-active" : ""}`} onClick={() => setActiveView("solve")}>
            <Sparkles size={18} /><span>Resolver</span><ChevronRight className="nav-chevron" size={15} />
          </button>
          <button className={`nav-item ${activeView === "history" ? "is-active" : ""}`} onClick={() => setActiveView("history")}>
            <History size={18} /><span>Sesiones recientes</span>
          </button>
        </nav>
        <div className="sidebar-rule" />
        <div className="sidebar-label">ENFOQUE</div>
        <div className="focus-list">
          <div className="focus-item"><span className="focus-dot dot-math" />Matemáticas</div>
          <div className="focus-item"><span className="focus-dot dot-science" />Ciencias</div>
          <div className="focus-item"><span className="focus-dot dot-language" />Lenguaje</div>
          <div className="focus-item"><span className="focus-dot dot-code" />Informática</div>
        </div>
        <div className="sidebar-bottom">
          <div className="help-box"><span className="help-icon"><CircleHelp size={17} /></span><div><strong>¿Un ejercicio difícil?</strong><span>Sube una foto y lo vemos.</span></div></div>
          <div className="profile-row"><div className="profile-avatar">N</div><div className="profile-copy"><strong>Tu espacio</strong><span>Modo de estudio</span></div><span className="online-dot" aria-label="Disponible" /></div>
        </div>
      </aside>

      <main className="main-area" id="inicio">
        <header className="topbar">
          <div className="breadcrumb"><span>Espacio de estudio</span><ChevronRight size={14} /><strong>{activeView === "solve" ? "Resolver ejercicio" : "Sesiones recientes"}</strong></div>
          <div className="topbar-right"><span className="privacy-label"><span className="privacy-dot" />Análisis de ejercicio</span><button className="icon-button" aria-label="Ayuda"><CircleHelp size={18} /></button></div>
        </header>

        {activeView === "history" ? (
          <section className="content-wrap history-view">
            <div className="page-heading"><div><p className="eyebrow">TU ACTIVIDAD</p><h1>Sesiones recientes</h1><p className="heading-subtitle">Tus ejercicios resueltos durante esta visita.</p></div><button className="quiet-button" onClick={() => setActiveView("solve")}><Sparkles size={16} /> Resolver otro</button></div>
            {recent.length ? <div className="history-list">{recent.map((item) => <button className="history-row" key={item.id} onClick={() => { setSolution(item.solution); setImage(null); setActiveView("solve"); }}><span className="history-icon"><BookOpen size={18} /></span><span className="history-copy"><strong>{item.title || "Ejercicio sin título"}</strong><span>{item.subject}</span></span><span className="history-time"><Clock3 size={14} />Hoy, {item.createdAt}</span><ChevronRight size={17} /></button>)}</div> : <div className="empty-history"><span className="empty-history-icon"><History size={24} /></span><h2>Aún no hay sesiones</h2><p>Cuando resuelvas un ejercicio, aparecerá aquí mientras esta página siga abierta.</p><button className="primary-button" onClick={() => setActiveView("solve")}><ImagePlus size={17} /> Subir un ejercicio</button></div>}
          </section>
        ) : (
          <section className="content-wrap">
            <div className="page-heading"><div><p className="eyebrow">APRENDE A TU RITMO</p><h1>Vamos a resolverlo<span className="heading-period">.</span></h1><p className="heading-subtitle">Una foto basta para empezar a entender.</p></div><div className="today-chip"><span className="today-icon"><Sparkles size={16} /></span><span><strong>Tu sesión de hoy</strong><small>Lista para empezar</small></span></div></div>
            <div className="workspace-grid">
              <section className="solver-column" aria-label="Subir ejercicio">
                <div className="section-title-row"><div><h2>Tu ejercicio</h2><p>Sube una foto clara del problema completo.</p></div>{image && <button className="text-button" onClick={startOver}><X size={15} /> Quitar</button>}</div>
                <div className={`upload-panel ${image ? "has-image" : ""} ${isLoading ? "is-loading" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
                  <input ref={uploadInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => chooseImage(event.target.files?.[0])} />
                  <input ref={cameraInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => chooseImage(event.target.files?.[0])} />
                  {previewUrl ? <div className="preview-wrap"><Image className="image-preview" src={previewUrl} alt="Vista previa del ejercicio" width={1000} height={700} unoptimized /><div className="preview-caption"><FileImage size={16} /><span>{image?.name}</span><span className="preview-size">{((image?.size ?? 0) / (1024 * 1024)).toFixed(1)} MB</span></div></div> : <div className="upload-empty"><div className="upload-art"><span className="art-sheet art-sheet-back" /><span className="art-sheet art-sheet-front"><span /><span /><span /></span><span className="art-plus"><ImagePlus size={18} /></span></div><p className="upload-title">Arrastra tu ejercicio aquí</p><p className="upload-caption">o elige una imagen desde tu dispositivo</p><button className="select-file-button" onClick={() => uploadInput.current?.click()}><ImagePlus size={17} /> Elegir imagen <ArrowUpRight size={15} /></button><span className="file-note">JPG, PNG o WebP · máximo 8 MB</span></div>}
                  {isLoading && <div className="loading-overlay"><LoaderCircle className="spin" size={28} /><span>DooMath está leyendo tu ejercicio…</span></div>}
                </div>
                {!image && <div className="capture-row"><span>¿Lo tienes en papel?</span><button className="camera-button" onClick={() => cameraInput.current?.click()}><Camera size={16} /> Abrir cámara</button></div>}
                {error && <div className="error-message" role="alert"><CircleHelp size={17} /><span>{error}</span></div>}
                {image && !solution && <button className="solve-button" onClick={solveExercise} disabled={isLoading}><Sparkles size={18} />{isLoading ? "Analizando ejercicio…" : "Resolver ejercicio"}<ArrowUpRight size={17} /></button>}
                <div className="privacy-note"><span className="privacy-lock">✓</span><span>La imagen se procesa para resolver el ejercicio; DooMath no la guarda.</span></div>
                {solution && <div className="solution-panel">
                  <div className="solution-header"><div><p className="eyebrow">EJERCICIO IDENTIFICADO</p><h2>{solution.subject}<span className="subject-separator">/</span>{solution.topic}</h2></div><span className={`confidence-badge confidence-${solution.confidence}`}>{solution.confidence === "high" ? "Alta confianza" : solution.confidence === "medium" ? "Confianza media" : "Revisar imagen"}</span></div>
                  <div className="recognized-box"><span className="mini-label">LO QUE LEÍ</span><p>{solution.recognized_exercise}</p></div>
                  {solution.given_data.length > 0 && <div className="given-data"><span className="mini-label">DATOS</span><div>{solution.given_data.map((datum, index) => <span className="data-chip" key={`${datum}-${index}`}>{datum}</span>)}</div></div>}
                  <div className="steps-heading"><span className="mini-label">PROCEDIMIENTO</span><span>{solution.steps.length} pasos</span></div>
                  <ol className="steps-list">{solution.steps.map((step, index) => <li className="step-row" key={`${step.title}-${index}`}><span className="step-number">{String(index + 1).padStart(2, "0")}</span><div className="step-content"><h3>{step.title}</h3><p>{step.explanation}</p>{step.formula && <div className="formula-line">{step.formula}</div>}{step.result && <p className="step-result">{step.result}</p>}</div></li>)}</ol>
                  <div className="answer-box"><div className="answer-title"><span className="answer-check"><Check size={16} /></span><span>RESPUESTA</span></div><p>{solution.final_answer}</p>{solution.verification && <div className="verification-line"><strong>Comprobación</strong><span>{solution.verification}</span></div>}</div>
                  {solution.needs_clarification && <div className="clarification-box"><CircleHelp size={18} /><div><strong>Necesitamos aclarar algo</strong><p>{solution.clarification_message || "Algunos detalles de la imagen no se distinguen con seguridad. Prueba con una foto más nítida."}</p></div></div>}
                  <button className="another-exercise" onClick={startOver}><ImagePlus size={16} /> Resolver otro ejercicio <ArrowUpRight size={15} /></button>
                </div>}
              </section>

              <aside className="right-rail">
                <div className="rail-card guide-card"><div className="rail-card-heading"><span className="rail-icon guide-icon"><BookOpen size={17} /></span><span>Para una buena foto</span></div><div className="guide-steps"><div><span className="guide-index">01</span><p>Incluye el enunciado completo</p></div><div><span className="guide-index">02</span><p>Busca buena luz y enfoca</p></div><div><span className="guide-index">03</span><p>Evita sombras sobre el papel</p></div></div><div className="rail-footnote"><span className="quality-dot" />Una imagen clara ayuda a DooMath a entender mejor.</div></div>
                <div className="rail-card recent-card"><div className="rail-card-heading"><span className="rail-icon recent-icon"><Clock3 size={17} /></span><span>Últimos ejercicios</span><button className="small-link" onClick={() => setActiveView("history")}>Ver todo <ChevronRight size={13} /></button></div>
                  {recent.length ? <div className="recent-list">{recent.slice(0, 3).map((item) => <button className="recent-item" key={item.id} onClick={() => { setSolution(item.solution); setImage(null); }}><span className="recent-subject-icon"><BookOpen size={15} /></span><span className="recent-copy"><strong>{item.subject}</strong><small>{item.title}</small></span><ChevronRight size={15} /></button>)}</div> : <div className="recent-empty"><span className="recent-empty-icon"><History size={18} /></span><p>Tus ejercicios recientes aparecerán aquí.</p></div>}
                  <p className="local-only-note">Se mantienen solo durante esta visita.</p>
                </div>
                <div className="trust-note"><span className="trust-mark"><Check size={13} /></span><p>Revisa los pasos y confirma que el enunciado se haya leído correctamente.</p></div>
              </aside>
            </div>
            <footer className="page-footer"><span>DOOMATH <span className="footer-period">.</span></span><span>Un paso a la vez, hasta entenderlo.</span><span>Tu aprendizaje, a tu manera.</span></footer>
          </section>
        )}
      </main>
    </div>
  );
}