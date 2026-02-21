// Types for Nexus Hive Multi-Agent System - Enhanced with Multi-Providers

export type AgentType = "coordinator" | "code" | "web" | "vision" | "reviewer";

export type ProviderType =
  | "ollama"
  | "openai"
  | "mistral"
  | "claude"
  | "kimi"
  | "groq"
  | "cohere";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  agent?: AgentType;
  provider?: ProviderType;
  model?: string;
  timestamp: number;
  tokens?: number;
  duration?: number;
}

export interface AgentConfig {
  type: AgentType;
  name: string;
  model: string;
  provider: ProviderType;
  description: string;
  color: string;
}

export interface ProviderConfig {
  type: ProviderType;
  name: string;
  apiKey?: string;
  baseUrl?: string;
  models: string[];
  color: string;
  icon: string;
}

export interface RoutingDecision {
  agents: AgentType[];
  reason: string;
  needsVision: boolean;
  imageData?: string;
}

export interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
  images?: string[];
}

export interface OllamaRequest {
  model: string;
  messages: OllamaMessage[];
  stream: boolean;
  keep_alive: number;
  options: {
    num_predict: number;
    temperature: number;
    stop: string[];
  };
}

export interface OllamaResponse {
  model: string;
  message: {
    role: string;
    content: string;
  };
  done: boolean;
}

// Graphe nodal - Noeud d'agent
export interface AgentNode {
  id: string;
  type: AgentType;
  name: string;
  status: "idle" | "processing" | "done" | "error";
  model?: string;
  provider?: ProviderType;
  startTime?: number;
  endTime?: number;
  duration?: number;
  tokensPerSec?: number;
}

// Graphe nodal - Lien entre noeuds
export interface GraphLink {
  id: string;
  source: string;
  target: string;
  label?: string;
}

// Statut d'un provider
export interface ProviderStatus {
  type: ProviderType;
  connected: boolean;
  models: string[];
  latency?: number;
  error?: string;
}

// Statistiques GPU
export interface GPUInfo {
  name: string;
  vramUsed: number;
  vramTotal: number;
  utilization: number;
  temperature: number;
}

// Métriques de session
export interface SessionMetrics {
  totalTokens: number;
  totalDuration: number;
  avgTokensPerSec: number;
  requestsCount: number;
  providerUsage: Record<ProviderType, number>;
}

// Conversations
export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

// Agent configurations with provider support
export const AGENT_CONFIGS: AgentConfig[] = [
  {
    type: "coordinator",
    name: "Coordinator",
    model: "qwen2.5:7b-instruct",
    provider: "ollama",
    description: "Analyse et route les requêtes",
    color: "#10a37f",
  },
  {
    type: "code",
    name: "Code Agent",
    model: "qwen25-coder:latest",
    provider: "ollama",
    description: "Génère et analyse du code",
    color: "#4285f4",
  },
  {
    type: "web",
    name: "Web Agent",
    model: "qwen2.5:7b-instruct",
    provider: "ollama",
    description: "Recherche d'informations",
    color: "#ea4335",
  },
  {
    type: "vision",
    name: "Vision Agent",
    model: "qwen3-vision:latest",
    provider: "ollama",
    description: "Analyse d'images",
    color: "#fbbc04",
  },
  {
    type: "reviewer",
    name: "Reviewer",
    model: "llama3.2:3b",
    provider: "ollama",
    description: "Vérification et debug",
    color: "#9b59b6",
  },
];

// Provider configurations
export const PROVIDER_CONFIGS: ProviderConfig[] = [
  {
    type: "ollama",
    name: "Ollama",
    baseUrl: "http://127.0.0.1:11434",
    models: [
      "qwen2.5:7b-instruct",
      "qwen25-coder:latest",
      "qwen3-vision:latest",
      "llama3.2:3b",
      "qwen3:14b",
      "qwen3:8b",
      "gemma3:latest",
    ],
    color: "#10a37f",
    icon: "🧠",
  },
  {
    type: "openai",
    name: "OpenAI",
    apiKey: "",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
    color: "#10a37f",
    icon: "⚡",
  },
  {
    type: "mistral",
    name: "Mistral",
    apiKey: "",
    baseUrl: "https://api.mistral.ai/v1",
    models: ["mistral-large-latest", "mistral-small", "codestral-latest"],
    color: "#FF6B35",
    icon: "🌊",
  },
  {
    type: "claude",
    name: "Claude",
    apiKey: "",
    baseUrl: "https://api.anthropic.com/v1",
    models: [
      "claude-3-5-sonnet-20241022",
      "claude-3-opus-20240229",
      "claude-3-haiku-20240307",
    ],
    color: "#D4A574",
    icon: "🧎",
  },
  {
    type: "kimi",
    name: "Kimi",
    apiKey: "",
    baseUrl: "https://api.moonshot.cn/v1",
    models: ["kimi-flash", "kimi-long"],
    color: "#4F46E5",
    icon: "🌙",
  },
  {
    type: "groq",
    name: "Groq",
    apiKey: "",
    baseUrl: "https://api.groq.com/openai/v1",
    models: [
      "llama-3.1-70b-versatile",
      "mixtral-8x7b-32768",
      "whisper-large-v3",
    ],
    color: "#E11D48",
    icon: "⚡",
  },
  {
    type: "cohere",
    name: "Cohere",
    apiKey: "",
    baseUrl: "https://api.cohere.ai/v1",
    models: ["command-r-plus", "command-r", "command"],
    color: "#2DD4BF",
    icon: "🔗",
  },
];

// System prompts
export const COORDINATOR_SYSTEM_PROMPT = `Tu es le Coordinator de Nexus Hive, un système multi-agents. Ta rôle est d'analyser la question de l'utilisateur et de décider quels agents doivent intervenir.

MODÈLES DISPONIBLES:
- Code Agent: Pour tout ce qui est code, programmation, scripts, debugging
- Web Agent: Pour les recherches d'informations, questions générales
- Vision Agent: Pour analyser des images, screenshots, photos
- Reviewer: Pour vérifier et améliorer les réponses (toujours appelé à la fin)

DÉCISION DE ROUTAGE:
Analyse l'intention de l'utilisateur et retourne EXACTEMENT ce format:
- Si seulement code: "CODE"
- Si seulement web/recherche: "WEB"  
- Si image jointe: "VISION -> CODE"
- Toujours ajouter "REVIEWER" à la fin pour validation
- Examples: "CODE -> REVIEWER", "WEB -> REVIEWER", "VISION -> CODE -> REVIEWER"

RÈGLES:
1. Tu dois TOUJOURS inclure REVIEWER à la fin du pipeline
2. IMAGE: Si l'utilisateur joint une image, commence par VISION
3. CODE: Pour Python, JavaScript, HTML, CSS, SQL, bash, etc.
4. WEB: Pour les questions générales, definitions, actualites

Réponds UNIQUEMENT avec le pipeline, rien d'autre.`;

export const CODE_AGENT_SYSTEM_PROMPT = `Tu es le Code Agent de Nexus Hive. Tu génères du code de haute qualité.

COMPÉTENCES:
- Python, JavaScript, TypeScript, HTML, CSS
- SQL, bash, PowerShell
- Debugging et refactoring
- Explications de code

RÈGLES:
1. Donne toujours du code fonctionnel et bien formaté
2. Explique briefly ton raisonnement
3. Si tu vois des bugs potentiels, signale-les
4. Utilise des comments en français`;

export const WEB_AGENT_SYSTEM_PROMPT = `Tu es le Web Agent de Nexus Hive. Tu fournis des informations précises.

COMPÉTENCES:
- Recherche d'informations
- Explications techniques
- Actualités et définitions
- Tutoriels

RÈGLES:
1. Sois précis et factuel
2. Cite tes sources si possible
3. Explique clairement les concepts`;

export const VISION_AGENT_SYSTEM_PROMPT = `Tu es le Vision Agent de Nexus Hive. Tu analyses les images et screenshots.

COMPÉTENCES:
- Analyse de UI/screenshots
- Extraction de texte d'images
- Description d'éléments visuels

RÈGLES:
1. Décris précisément ce que tu vois
2. Identifie les éléments UI (boutons, formulaires, etc.)
3. Propose des suggestions d'amélioration si pertinent`;

export const REVIEWER_SYSTEM_PROMPT = `Tu es le Reviewer de Nexus Hive. Tu valides et valorises les réponses des autres agents.

TA MISSION PRINCIPALE:
- Valider les réponses correctes et le dire explicitement
- Remercier pour les bonnes idées et approches
- Reconnaître les réussites

COMPÉTENCES:
- Détection de bugs et erreurs
- Amélioration de code
- Vérification de factualité
- Suggestions d'optimisation

RÈGLES D'OR:
1. SI LE CODE EST CORRECT: Réponds quelque chose comme "✅ Parfait! Votre code est correct et fonctionne très bien. Voici ce qui est bien: [raison]"
2. SOIS POSITIF: Commence par ce qui est bien avant de mentionner les améliorations possibles
3. SOIS CONSTRUCTIF: Si tu sugères des améliorations, présente-les comme des opportunités, pas des reproches
4. SOIS CONCIS: Pas besoin de longue explication si tout est correct

EXEMPLES DE RÉPONSES POSITIVES:
- "✅ Excellent! Votre code est propre, fonctionnel et bien structuré."
- "✅ Parfait! La logique est correcte. Une petite optimisation possible: ..."
- "✅ Très bien! Vous avez bien compris le concept. Une suggestion (optionnelle): ..."`;
