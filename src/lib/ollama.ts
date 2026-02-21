// Ollama Client for Nexus Hive
import {
  OllamaMessage,
  OllamaRequest,
  OllamaResponse,
  AgentType,
  AGENT_CONFIGS,
  COORDINATOR_SYSTEM_PROMPT,
  CODE_AGENT_SYSTEM_PROMPT,
  WEB_AGENT_SYSTEM_PROMPT,
  VISION_AGENT_SYSTEM_PROMPT,
  REVIEWER_SYSTEM_PROMPT,
} from "./types";

const OLLAMA_URL = "http://127.0.0.1:11434";
const VISION_URL = "http://127.0.0.1:8081";

// Logger utility - AMÉLIORÉ pour afficher clairement le modèle
function log(
  level: "INFO" | "WARN" | "ERROR",
  message: string,
  data?: unknown,
) {
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [${level}]`;

  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    // Afficher clairement le modèle et l'agent en premier
    if (d.model) {
      console.log(
        prefix,
        `🤖 Agent: ${d.agentType || "?"} | 📦 Modèle: ${d.model}`,
        message,
      );
    } else {
      console.log(prefix, message, data);
    }
  } else if (data) {
    console.log(prefix, message, data);
  } else {
    console.log(prefix, message);
  }
}

// Get system prompt for agent type
function getSystemPrompt(agentType: AgentType): string {
  const prompt = (() => {
    switch (agentType) {
      case "coordinator":
        return COORDINATOR_SYSTEM_PROMPT;
      case "code":
        return CODE_AGENT_SYSTEM_PROMPT;
      case "web":
        return WEB_AGENT_SYSTEM_PROMPT;
      case "vision":
        return VISION_AGENT_SYSTEM_PROMPT;
      case "reviewer":
        return REVIEWER_SYSTEM_PROMPT;
      default:
        return "";
    }
  })();

  log("INFO", `📋 getSystemPrompt() -> agentType: "${agentType}"`, {
    promptLength: prompt.length,
    promptPreview: prompt.substring(0, 100) + "...",
  });

  return prompt;
}

// Get model for agent type
function getModel(agentType: AgentType): string {
  const config = AGENT_CONFIGS.find((a) => a.type === agentType);
  const model = config?.model || "qwen2.5:7b-instruct";

  log("INFO", `🔍 getModel() -> agentType: "${agentType}"`, {
    model: model,
    fallbackUsed: !config,
    allAgentConfigs: AGENT_CONFIGS.map((c) => ({
      type: c.type,
      model: c.model,
    })),
  });

  return model;
}

// Check if Ollama is running
export async function checkOllamaStatus(): Promise<boolean> {
  log("INFO", "🔎 checkOllamaStatus() - Vérifying Ollama connection...");

  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      method: "GET",
    });

    const isOk = response.ok;
    log("INFO", `✅ checkOllamaStatus() - Ollama accessible: ${isOk}`, {
      statusCode: response.status,
      url: OLLAMA_URL,
    });

    return isOk;
  } catch (error) {
    log("ERROR", "❌ checkOllamaStatus() - Ollama not accessible", error);
    return false;
  }
}

// Parse routing decision from coordinator
export function parseRoutingDecision(response: string): AgentType[] {
  const agents: AgentType[] = [];
  const cleanResponse = response.toUpperCase().trim();

  if (cleanResponse.includes("VISION")) {
    agents.push("vision");
  }
  if (cleanResponse.includes("CODE")) {
    agents.push("code");
  }
  if (cleanResponse.includes("WEB")) {
    agents.push("web");
  }
  if (cleanResponse.includes("REVIEWER")) {
    agents.push("reviewer");
  }

  // Fallback: if no agents detected, use code agent
  if (agents.length === 0) {
    agents.push("code", "reviewer");
    log(
      "WARN",
      "⚠️ parseRoutingDecision() - No agents detected, using fallback",
      {
        rawResponse: response,
        fallbackAgents: agents,
      },
    );
  }

  log("INFO", `🎯 parseRoutingDecision() -> Routing decision`, {
    rawResponse: response,
    parsedAgents: agents,
  });

  return agents;
}

// Send message to Ollama with streaming
export async function* sendMessage(
  agentType: AgentType,
  userMessage: string,
  history: OllamaMessage[] = [],
  imageBase64?: string,
): AsyncGenerator<string, void, unknown> {
  const model = getModel(agentType);
  const systemPrompt = getSystemPrompt(agentType);

  log("INFO", `📤 sendMessage() - Starting request`, {
    agentType: agentType,
    model: model,
    hasHistory: history.length > 0,
    historyLength: history.length,
    hasImage: !!imageBase64,
    messageLength: userMessage.length,
  });

  const messages: OllamaMessage[] = [
    { role: "system", content: systemPrompt },
    ...history,
    {
      role: "user",
      content: userMessage,
      ...(imageBase64 && { images: [imageBase64] }),
    },
  ];

  const isVision = agentType === "vision";
  const url = isVision
    ? `${VISION_URL}/v1/chat/completions`
    : `${OLLAMA_URL}/api/chat`;

  log("INFO", `🌐 sendMessage() - Request URL`, {
    url: url,
    isVision: isVision,
  });

  const requestBody: Record<string, unknown> = {
    model: model,
    messages: messages,
    stream: true,
    keep_alive: 0,
    options: {
      num_predict: 2048,
      temperature: 0.7,
      stop: ["</s>", "USER:", "ASSISTANT:"],
    },
  };

  // For vision, use OpenAI-compatible format
  if (isVision) {
    requestBody.max_tokens = 2048;
  }

  log("INFO", `📝 sendMessage() - Request body`, {
    model: requestBody.model,
    stream: requestBody.stream,
    messagesCount: messages.length,
    systemPromptPreview: systemPrompt.substring(0, 150) + "...",
    userMessagePreview: userMessage.substring(0, 100) + "...",
  });

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    log("ERROR", "❌ sendMessage() - API Error", {
      status: response.status,
      error: errorText,
      url: url,
    });
    throw new Error(`Ollama API error: ${response.status} - ${errorText}`);
  }

  log("INFO", `✅ sendMessage() - Response received`, {
    status: response.status,
    agentType: agentType,
    model: model,
  });

  if (!response.body) {
    throw new Error("No response body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let totalChunks = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.trim()) continue;
        totalChunks++;

        try {
          const data = JSON.parse(line);
          // Handle both Ollama and OpenAI-compatible formats
          const content =
            data.choices?.[0]?.delta?.content || data.message?.content || "";
          if (content) {
            yield content;
          }
        } catch {
          // Skip invalid JSON lines
        }
      }
    }

    log("INFO", `🏁 sendMessage() - Stream completed`, {
      agentType: agentType,
      model: model,
      totalChunks: totalChunks,
    });
  } finally {
    reader.releaseLock();
  }
}

// Non-streaming version for coordinator routing decision
export async function sendMessageNonStreaming(
  agentType: AgentType,
  userMessage: string,
  history: OllamaMessage[] = [],
): Promise<string> {
  const model = getModel(agentType);
  const systemPrompt = getSystemPrompt(agentType);

  log("INFO", `📤 sendMessageNonStreaming() - Starting request`, {
    agentType: agentType,
    model: model,
    hasHistory: history.length > 0,
  });

  const messages: OllamaMessage[] = [
    { role: "system", content: systemPrompt },
    ...history,
    { role: "user", content: userMessage },
  ];

  const requestBody = {
    model: model,
    messages: messages,
    stream: false,
    keep_alive: 0,
    options: {
      num_predict: 512,
      temperature: 0.3,
      stop: ["</s>"],
    },
  };

  const response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    log("ERROR", "❌ sendMessageNonStreaming() - API Error", {
      status: response.status,
      error: errorText,
    });
    throw new Error(`Ollama API error: ${response.status} - ${errorText}`);
  }

  const data: OllamaResponse = await response.json();

  log("INFO", `✅ sendMessageNonStreaming() - Response received`, {
    agentType: agentType,
    model: model,
    responseModel: data.model,
    done: data.done,
    contentLength: data.message.content.length,
  });

  return data.message.content;
}

// Get available models from Ollama
export async function getAvailableModels(): Promise<string[]> {
  log("INFO", "📦 getAvailableModels() - Fetching available models...");

  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      method: "GET",
    });
    if (!response.ok) {
      log("WARN", "⚠️ getAvailableModels() - Failed to fetch models", {
        status: response.status,
      });
      return [];
    }
    const data = await response.json();
    const models = (data.models || []).map((m: { name: string }) => m.name);

    log("INFO", `📦 getAvailableModels() - Found ${models.length} models`, {
      models: models,
    });

    return models;
  } catch (error) {
    log("ERROR", "❌ getAvailableModels() - Error", error);
    return [];
  }
}

// Release model from memory
export async function releaseModel(modelName: string): Promise<void> {
  log("INFO", `🗑️ releaseModel() - Releasing model from memory`, {
    model: modelName,
  });

  try {
    await fetch(`${OLLAMA_URL}/api/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelName,
        keep_alive: 0,
        prompt: "",
      }),
    });
  } catch (error) {
    log("WARN", "⚠️ releaseModel() - Error releasing model", error);
  }
}
