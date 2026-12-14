import katex from "katex";
import type { ReactNode } from "react";

const MATH_DELIMITER = /\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)|\$\$([\s\S]*?)\$\$|\$([^\n$]+?)\$/g;
const LATEX_COMMAND = /\\[A-Za-z]+/;
const LATEX_START = /\\[A-Za-z]+/g;

type MathContentProps = {
  text: string;
  display?: boolean;
};

function looksLikeMath(text: string) {
  const trimmed = text.trim();
  return LATEX_COMMAND.test(trimmed)
    || /[A-Za-z0-9)]\s*(?:\^|_)(?:\{[^}]*\}|[A-Za-z0-9]+)/.test(trimmed)
    || (/^[\sA-Za-z0-9().,+\-*/=^_{}]+$/.test(trimmed)
      && /[=+\-*/^_]/.test(trimmed)
      && !/[A-Za-z]{3,}/.test(trimmed));
}

function MathExpression({ expression, displayMode }: { expression: string; displayMode: boolean }) {
  const html = katex.renderToString(expression, {
    displayMode,
    throwOnError: false,
    trust: false,
  });

  return (
    <span
      className={displayMode ? "math-block" : "math-inline"}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function renderText(text: string, key: string, display: boolean): ReactNode {
  const colon = text.lastIndexOf(":");
  if (colon >= 0) {
    const expressionStart = colon + 1;
    const expression = text.slice(expressionStart).trim();
    if (looksLikeMath(expression)) {
      return (
        <span key={key}>
          <span className="math-text">{text.slice(0, expressionStart)}</span>
          <MathExpression expression={expression} displayMode={display} />
        </span>
      );
    }
  }

  LATEX_START.lastIndex = 0;
  const command = LATEX_START.exec(text);
  if (command) {
    let expressionStart = command.index;
    if (command[0] === "\\to") {
      const previousVariable = text.slice(0, expressionStart).match(/[A-Za-z0-9]+\s*$/);
      if (previousVariable) expressionStart -= previousVariable[0].length;
    }

    return (
      <span key={key}>
        <span className="math-text">{text.slice(0, expressionStart)}</span>
        <MathExpression expression={text.slice(expressionStart).trim()} displayMode={display} />
      </span>
    );
  }

  const trimmed = text.trim();
  if (trimmed && looksLikeMath(trimmed)) {
    const start = text.indexOf(trimmed);
    return (
      <span key={key}>
        <span className="math-text">{text.slice(0, start)}</span>
        <MathExpression expression={trimmed} displayMode={display} />
      </span>
    );
  }

  return <span className="math-text" key={key}>{text.replace(/\r\n?/g, "\n")}</span>;
}

export function MathContent({ text, display = false }: MathContentProps) {
  const matches = Array.from(text.matchAll(MATH_DELIMITER));
  if (display && matches.length === 0) {
    return <MathExpression expression={text} displayMode />;
  }

  let cursor = 0;
  const content: ReactNode[] = [];

  matches.forEach((match, index) => {
    const start = match.index ?? 0;
    if (start > cursor) {
      content.push(renderText(text.slice(cursor, start), `text-${index}`, display));
    }

    content.push(
      <MathExpression
        key={`math-${index}`}
        expression={match[1] ?? match[2] ?? match[3] ?? match[4] ?? ""}
        displayMode={display || match[1] !== undefined || match[3] !== undefined}
      />,
    );
    cursor = start + match[0].length;
  });

  if (cursor < text.length) {
    content.push(renderText(text.slice(cursor), "text-end", display));
  }

  return content;
}
