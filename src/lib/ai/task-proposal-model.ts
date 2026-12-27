import { z } from "zod";

export const taskProposalSchema = z.object({
  title: z.string()
    .trim()
    .min(1)
    .max(160),

  description: z.string()
    .max(2000)
    .nullable(),

  priority: z.enum([
    "low",
    "medium",
    "high",
  ]),

  type: z.enum([
    "task",
    "meeting",
    "important_date",
  ]),

  due_date: z.iso.date()
    .nullable(),

  due_time: z.string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
});

export const modelTaskProposalSchema = z.object({
  understood: z.boolean(),

  clarification: z.string().nullable(),

  task: taskProposalSchema.nullable(),
});

export const proposalRequestSchema = z.object({
  question: z.string()
    .trim()
    .min(3)
    .max(1000),

  caseId: z.string().uuid(),
});

export type TaskProposalData = z.infer<
  typeof taskProposalSchema
>;

export interface TaskProposal
  extends TaskProposalData {

  id: string;

  caseId: string;

  caseReference: string;

  caseTitle: string;
}

export type ProposalResult =
  | {
      success: true;
      proposal: TaskProposal;
    }
  | {
      success: false;
      error: string;
    };

export type ConfirmationResult =
  | {
      success: true;
      taskId: string;
    }
  | {
      success: false;
      error: string;
    };

export function isTaskCreationRequest(
  question: string
): boolean {
  const normalized = question
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

  const action =
    /\b(crea|crear|creame|anade|anadir|agrega|agregar|programa|programar|agenda|agendar|registra|registrar)\b/;

  const resource =
    /\b(tarea|reunion|actuacion|fecha importante|recordatorio|cita)\b/;

  return (
    action.test(normalized) &&
    resource.test(normalized)
  );
}