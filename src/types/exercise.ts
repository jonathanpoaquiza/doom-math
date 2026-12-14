import { z } from "zod";

export const ExerciseSolutionSchema = z.object({
  subject: z.string(),
  topic: z.string(),
  recognized_exercise: z.string(),
  given_data: z.array(z.string()),
  steps: z.array(z.object({
    title: z.string(),
    explanation: z.string(),
    formula: z.string(),
    result: z.string(),
  })),
  graph: z.object({
    should_graph: z.boolean(),
    description: z.string(),
    variable: z.string(),
    x_min: z.number(),
    x_max: z.number(),
    points: z.array(z.object({ x: z.number(), y: z.number() })),
  }).refine(
    (graph) => !graph.should_graph || (graph.x_max > graph.x_min && graph.points.length >= 2),
    "Una gráfica requiere un intervalo válido y al menos dos puntos.",
  ),
  final_answer: z.string(),
  verification: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  needs_clarification: z.boolean(),
  clarification_message: z.string(),
});

export type ExerciseSolution = z.infer<typeof ExerciseSolutionSchema>;