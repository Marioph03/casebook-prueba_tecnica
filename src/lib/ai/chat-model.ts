import type {
  AssistantAnswer,
} from "./assistant-model";

export interface ChatCaseOption {
  id: string;
  reference: string;
  title: string;
}

export type ChatMessage =
  | {
      id: string;
      role: "user";
      content: string;
      createdAt: string;
    }
  | {
      id: string;
      role: "assistant";
      content: string;
      createdAt: string;
      response: AssistantAnswer;
    };

export const generalSuggestions = [
  {
    title: "Consultar documentación",
    description: "Busca información en los documentos del despacho.",
    question: "¿Qué información hay en los contratos laborales indexados?",
    icon: "documents",
  },
  {
    title: "Revisar tareas pendientes",
    description: "Consulta las actuaciones abiertas.",
    question: "¿Cuáles son las tareas pendientes del despacho?",
    icon: "tasks",
  },
  {
    title: "Próximas reuniones",
    description: "Consulta las reuniones registradas.",
    question: "¿Qué reuniones pendientes tenemos programadas?",
    icon: "calendar",
  },
  {
    title: "Consultar vencimientos",
    description: "Identifica actuaciones que requieren atención.",
    question: "¿Qué tareas abiertas tienen vencimientos próximos o atrasados?",
    icon: "search",
  },
] as const;

export const caseSuggestions = [
  {
    title: "Resumir expediente",
    description: "Obtén una visión general del asunto.",
    question: "Resume la información disponible de este expediente.",
    icon: "documents",
  },
  {
    title: "Revisar documentación",
    description: "Consulta los documentos asociados.",
    question: "¿Qué documentación tenemos registrada en este expediente?",
    icon: "search",
  },
  {
    title: "Actuaciones pendientes",
    description: "Consulta las tareas abiertas del expediente.",
    question: "¿Cuáles son las actuaciones pendientes de este expediente?",
    icon: "tasks",
  },
  {
    title: "Próximas fechas",
    description: "Consulta las fechas y reuniones registradas.",
    question: "¿Qué fechas importantes y reuniones están pendientes en este expediente?",
    icon: "calendar",
  },
] as const;