// Define los mensajes que puede mostrar la conversación y los ejemplos disponibles en cada ámbito.
// Separa un mensaje de texto de una propuesta con datos de actuación.

import type {
  AssistantAnswer,
} from "./assistant-model";

import type {
  TaskProposal,
} from "./task-proposal-model";

export interface ChatCaseOption {
  id: string;
  reference: string;
  title: string;
}

// El valor de role determina qué datos adicionales existen y qué componente los puede mostrar.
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
    }
  | {
      id: string;
      role: "proposal";
      content: string;
      createdAt: string;
      proposal: TaskProposal;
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

// Estas preguntas solo se ofrecen cuando hay un expediente seleccionado, porque se refieren a sus
// propios documentos y actuaciones.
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
  {
    title: "Crear una actuación",
    description:
      "Prepara una nueva tarea mediante inteligencia artificial.",
    question:
      "Crea una tarea para revisar la documentación mañana con prioridad alta.",
    icon: "tasks",
  },
] as const;
