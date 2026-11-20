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
  final_answer: z.string(),
  verification: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  needs_clarification: z.boolean(),
  clarification_message: z.string(),
});

export type ExerciseSolution = z.infer<typeof ExerciseSolutionSchema>;