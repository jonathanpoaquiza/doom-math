"use client";

import type { MathfieldElement } from "mathlive";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

export type MathEditorHandle = {
  insert: (latex: string) => void;
  deleteBackward: () => void;
  moveLeft: () => void;
  moveRight: () => void;
  clear: () => void;
};

type MathEditorProps = {
  initialValue: string;
  onChange: (value: string) => void;
  onReady: (ready: boolean) => void;
};

export const MathEditor = forwardRef<MathEditorHandle, MathEditorProps>(
  function MathEditor({ initialValue, onChange, onReady }, ref) {
    const hostRef = useRef<HTMLDivElement>(null);
    const fieldRef = useRef<MathfieldElement | null>(null);
    const initialValueRef = useRef(initialValue);
    const onChangeRef = useRef(onChange);
    const onReadyRef = useRef(onReady);
    const [loadError, setLoadError] = useState("");
    const [isReady, setIsReady] = useState(false);

    onChangeRef.current = onChange;
    onReadyRef.current = onReady;

    useImperativeHandle(ref, () => ({
      insert(latex) {
        const field = fieldRef.current;
        if (!field) return;
        field.insert(latex, { selectionMode: "placeholder", focus: true });
        onChangeRef.current(field.getValue("latex-without-placeholders"));
      },
      deleteBackward() {
        const field = fieldRef.current;
        if (!field) return;
        field.executeCommand("deleteBackward");
        onChangeRef.current(field.getValue("latex-without-placeholders"));
      },
      moveLeft() {
        const field = fieldRef.current;
        if (!field) return;
        field.executeCommand("moveToPreviousChar");
        field.focus();
      },
      moveRight() {
        const field = fieldRef.current;
        if (!field) return;
        field.executeCommand("moveToNextChar");
        field.focus();
      },
      clear() {
        const field = fieldRef.current;
        if (!field) return;
        field.setValue("");
        onChangeRef.current("");
        field.focus();
      },
    }), []);

    useEffect(() => {
      let active = true;
      const host = hostRef.current;
      let field: MathfieldElement | undefined;
      const handleInput = () => {
        if (field) onChangeRef.current(field.getValue("latex-without-placeholders"));
      };

      void import("mathlive").then(({ MathfieldElement }) => {
        if (!active || !host) return;

        field = new MathfieldElement();
        field.classList.add("math-editor-field");
        field.id = "exercise-text";
        field.setAttribute("aria-label", "Enunciado matemático");
        field.setAttribute("placeholder", "\\text{ }");
        field.defaultMode = "math";
        field.smartMode = true;
        field.smartFence = true;
        field.mathVirtualKeyboardPolicy = "manual";
        field.value = initialValueRef.current;
        field.addEventListener("input", handleInput);
        host.replaceChildren(field);
        fieldRef.current = field;
        setIsReady(true);
        onReadyRef.current(true);
      }).catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load the math editor:", error);
        setLoadError("No se pudo cargar el editor matemático. Recarga la página para intentarlo de nuevo.");
      });

      return () => {
        active = false;
        if (field) field.removeEventListener("input", handleInput);
        host?.replaceChildren();
        fieldRef.current = null;
      };
    }, []);

    return (
      <div className="math-editor-frame" aria-busy={!isReady && !loadError}>
        <div ref={hostRef} />
        {loadError ? (
          <p className="math-editor-error" role="alert">{loadError}</p>
        ) : !isReady ? (
          <p className="math-editor-loading">Preparando el editor matemático…</p>
        ) : null}
      </div>
    );
  },
);
