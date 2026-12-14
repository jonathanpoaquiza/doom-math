import type { ExerciseSolution } from "@/types/exercise";
import { MathContent } from "@/components/math-content";

type GraphPlotProps = {
  graph: ExerciseSolution["graph"];
};

const WIDTH = 640;
const HEIGHT = 300;
const PADDING = { top: 18, right: 20, bottom: 36, left: 48 };

function formatTick(value: number) {
  return Number(value.toPrecision(3)).toString();
}

function formatGraphExpression(description: string, variable: string) {
  const trimmed = description.trim();
  if (!trimmed) return `\\(${variable || "x"}\\)`;
  if (trimmed.includes("\\(") || trimmed.includes("\\[") || trimmed.includes("$")) return trimmed;
  return `\\(${trimmed}\\)`;
}

export function GraphPlot({ graph }: GraphPlotProps) {
  const points = graph.points
    .filter((point) => point.x >= graph.x_min && point.x <= graph.x_max)
    .sort((a, b) => a.x - b.x);

  if (points.length < 2) return null;

  const rawMinY = Math.min(...points.map((point) => point.y));
  const rawMaxY = Math.max(...points.map((point) => point.y));
  const yPadding = Math.max((rawMaxY - rawMinY) * 0.12, Math.abs(rawMinY) * 0.08, 1);
  const yMin = rawMinY - yPadding;
  const yMax = rawMaxY + yPadding;
  const plotWidth = WIDTH - PADDING.left - PADDING.right;
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const toX = (value: number) => PADDING.left + ((value - graph.x_min) / (graph.x_max - graph.x_min)) * plotWidth;
  const toY = (value: number) => PADDING.top + ((yMax - value) / (yMax - yMin)) * plotHeight;
  const xTicks = Array.from({ length: 5 }, (_, index) => graph.x_min + ((graph.x_max - graph.x_min) * index) / 4);
  const yTicks = Array.from({ length: 5 }, (_, index) => yMin + ((yMax - yMin) * index) / 4);

  let path = "";
  let previous: (typeof points)[number] | undefined;
  for (const point of points) {
    const isDiscontinuity = previous && Math.abs(point.y - previous.y) > (yMax - yMin) * 0.55;
    path += `${previous && !isDiscontinuity ? "L" : "M"}${toX(point.x).toFixed(2)},${toY(point.y).toFixed(2)} `;
    previous = point;
  }

  const xAxisY = graph.x_min <= 0 && graph.x_max >= 0 ? toY(0) : PADDING.top + plotHeight;
  const yAxisX = yMin <= 0 && yMax >= 0 ? toX(0) : PADDING.left;

  return (
    <figure className="graph-card">
      {graph.description.trim() && (
        <div className="graph-heading">
          <figcaption>
            <MathContent text={formatGraphExpression(graph.description, graph.variable)} />
          </figcaption>
        </div>
      )}
      <div className="graph-scroll">
        <svg
          className="graph-svg"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`Gráfica: ${graph.description || "representación del ejercicio"}`}
        >
          {yTicks.map((tick, index) => (
            <g key={`y-${index}`}>
              <line x1={PADDING.left} x2={WIDTH - PADDING.right} y1={toY(tick)} y2={toY(tick)} className="graph-grid" />
              <text x={PADDING.left - 9} y={toY(tick) + 4} className="graph-tick" textAnchor="end">{formatTick(tick)}</text>
            </g>
          ))}
          {xTicks.map((tick, index) => (
            <g key={`x-${index}`}>
              <line x1={toX(tick)} x2={toX(tick)} y1={PADDING.top} y2={PADDING.top + plotHeight} className="graph-grid" />
              <text x={toX(tick)} y={HEIGHT - 12} className="graph-tick" textAnchor="middle">{formatTick(tick)}</text>
            </g>
          ))}
          <line x1={PADDING.left} x2={WIDTH - PADDING.right} y1={xAxisY} y2={xAxisY} className="graph-axis" />
          <line x1={yAxisX} x2={yAxisX} y1={PADDING.top} y2={PADDING.top + plotHeight} className="graph-axis" />
          <path d={path} className="graph-line" />
        </svg>
      </div>
      <p className="graph-note">Boceto aproximado generado a partir del ejercicio.</p>
    </figure>
  );
}
