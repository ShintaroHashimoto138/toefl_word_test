import { z } from "zod";

export const settingsSchema = z.object({
  userId: z.string().min(1),
  enToJaCount: z.coerce.number().int().min(0).max(100),
  jaToEnCount: z.coerce.number().int().min(0).max(100)
});

export const rangeSchema = z.object({
  startIndex: z.coerce.number().int().positive(),
  endIndex: z.coerce.number().int().positive()
});

export const saveSettingsSchema = settingsSchema.extend({
  ranges: z.array(rangeSchema).min(1, "範囲を1件以上入力してください")
});

export const rangesSchema = z.object({
  userId: z.string().min(1),
  ranges: z.array(rangeSchema).min(1, "範囲を1件以上入力してください")
});

export const createTestSchema = z.object({
  userId: z.string().min(1),
  testType: z.enum(["normal", "weak_only"])
});

const submitEnToJaQuestionSchema = z.object({
  orderIndex: z.number().int().min(0),
  wordId: z.string().min(1),
  promptText: z.string().min(1),
  questionType: z.literal("en_to_ja"),
  selectedMeaningId: z.string().optional().default("")
});

const submitJaToEnQuestionSchema = z.object({
  orderIndex: z.number().int().min(0),
  wordId: z.string().min(1),
  promptText: z.string().min(1),
  questionType: z.literal("ja_to_en"),
  userAnswer: z.string().optional().default("")
});

export const submitTestSchema = z.object({
  userId: z.string().min(1),
  testType: z.enum(["normal", "weak_only"]),
  enToJaCount: z.number().int().min(0),
  jaToEnCount: z.number().int().min(0),
  ranges: z.array(rangeSchema),
  questions: z
    .array(z.discriminatedUnion("questionType", [submitEnToJaQuestionSchema, submitJaToEnQuestionSchema]))
    .min(1)
});
