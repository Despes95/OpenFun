import { useState, useRef, useEffect, useCallback } from "react";
import {
  Message,
  AgentType,
  OllamaMessage,
  AGENT_CONFIGS,
  PROVIDER_CONFIGS,
  ProviderType,
  Conversation,
} from "./lib/types";
import {
  checkOllamaStatus,
  sendMessage,
  sendMessageNonStreaming,
  parseRoutingDecision,
  getAvailableModels,
} from "./lib/ollama";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

// Couleurs des agents
const AGENT_COLORS: Record<AgentType, string> = {
  coordinator: "#10a37f",
  code: "#4285f4",
  web: "#ea4335",
  vision: "#fbbc04",
  reviewer: "#9b59b6",
};

// Labels courts pour le graphe
const AGENT_LABELS: Record<AgentType, string> = {
  coordinator: "CO",
  code: "CD",
  web: "WB",
  vision: "VS",
  reviewer: "RV",
};

function App() {
  // Messages et conversation
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<
    string | null
  >(null);

  // Input
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isOllamaReady, setIsOllamaReady] = useState(false);
  const [currentAgent, setCurrentAgent] = useState<AgentType | null>(null);
  const [pipeline, setPipeline] = useState<AgentType[]>([]);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);

  // Providers
  const [providers] = useState(PROVIDER_CONFIGS);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [selectedProvider, setSelectedProvider] =
    useState<ProviderType>("ollama");
  const [providerExpand, setProviderExpand] = useState(false);

  // Sidebar
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check Ollama status on mount
  useEffect(() => {
    const checkStatus = async () => {
      const ready = await checkOllamaStatus();
      setIsOllamaReady(ready);
      if (ready) {
        const models = await getAvailableModels();
        setAvailableModels(models);
      }
    };
    checkStatus();
    const interval = setInterval(checkStatus, 10000);
    return () => clearInterval(interval);
  }, []);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const getAgentConfig = (type: AgentType) =>
    AGENT_CONFIGS.find((a) => a.type === type);

  // Image handling
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setAttachedImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setAttachedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Nouvelle conversation
  const newConversation = () => {
    const newConv: Conversation = {
      id: `conv_${Date.now()}`,
      title: input.trim() || "Nouvelle conversation",
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setConversations((prev) => [newConv, ...prev]);
    setCurrentConversationId(newConv.id);
    setMessages([]);
  };

  // Charger une conversation
  const loadConversation = (convId: string) => {
    const conv = conversations.find((c) => c.id === convId);
    if (conv) {
      setCurrentConversationId(convId);
      setMessages(conv.messages);
    }
  };

  // Sauvegarder la conversation actuelle
  useEffect(() => {
    if (currentConversationId && messages.length > 0) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === currentConversationId
            ? { ...c, messages, updatedAt: Date.now() }
            : c,
        ),
      );
    }
  }, [messages, currentConversationId]);

  // Process pipeline
  const processPipeline = async (
    userInput: string,
    history: OllamaMessage[],
    imageData?: string,
  ): Promise<string> => {
    setCurrentAgent("coordinator");

    const routingResponse = await sendMessageNonStreaming(
      "coordinator",
      `Analyse: "${userInput}"${imageData ? " (image)" : ""}`,
      history,
    );

    let agents = parseRoutingDecision(routingResponse);
    if (imageData && !agents.includes("vision")) agents = ["vision", ...agents];
    setPipeline(agents);

    let conversationHistory: OllamaMessage[] = [
      ...history,
      { role: "user", content: userInput },
    ];
    let visionContext = "";
    let finalResponse = "";

    for (const agentType of agents) {
      setCurrentAgent(agentType);

      let agentInput = userInput;
      if (agentType === "code" && visionContext) {
        agentInput = `Image: ${visionContext}\n\nQuestion: ${userInput}`;
      }

      const imageForAgent =
        agents.indexOf(agentType) === 0 ? imageData : undefined;
      let response = "";

      try {
        for await (const chunk of sendMessage(
          agentType,
          agentInput,
          conversationHistory,
          imageForAgent,
        )) {
          response += chunk;
          setMessages((prev) => {
            const newMessages = [...prev];
            const lastIdx = newMessages.findLastIndex(
              (m) => m.role === "assistant" && m.agent === agentType,
            );
            if (lastIdx >= 0)
              newMessages[lastIdx] = {
                ...newMessages[lastIdx],
                content: response,
              };
            return newMessages;
          });
        }
      } catch (error) {
        response = `Erreur: ${error instanceof Error ? error.message : "Inconnue"}`;
      }

      if (agentType === "vision") visionContext = response;
      conversationHistory = [
        ...conversationHistory,
        { role: "assistant", content: response },
      ];
      finalResponse = response;

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${agentType}`,
          role: "assistant",
          content: response,
          agent: agentType,
          provider: selectedProvider,
          model: getAgentConfig(agentType)?.model,
          timestamp: Date.now(),
        },
      ]);
    }

    return finalResponse;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!input.trim() && !attachedImage) || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim() || (attachedImage ? "[Image]" : ""),
      timestamp: Date.now(),
    };

    // Sauvegarder dans la conversation
    if (!currentConversationId) {
      newConversation();
    }

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);
    setPipeline([]);

    const history = messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

    try {
      await processPipeline(
        userMessage.content,
        history,
        attachedImage || undefined,
      );
      setAttachedImage(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: `Erreur: ${error instanceof Error ? error.message : "Inconnue"}`,
          agent: "reviewer",
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsLoading(false);
      setCurrentAgent(null);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Rendu du mini graphe nodal
  const renderMiniGraph = () => {
    const activeAgents: AgentType[] =
      pipeline.length > 0 ? pipeline : currentAgent ? [currentAgent] : [];

    return (
      <div className="agent-graph-mini">
        {activeAgents.map((agent, idx) => (
          <React.Fragment key={agent}>
            {idx > 0 && <div className="agent-connector" />}
            <div
              className={`agent-node ${currentAgent === agent && isLoading ? "processing" : ""}`}
              style={{ background: AGENT_COLORS[agent] }}
              title={getAgentConfig(agent)?.name}
            >
              {AGENT_LABELS[agent]}
            </div>
          </React.Fragment>
        ))}
      </div>
    );
  };

  return (
    <div className="app-container">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-title">Nexus Hive</div>
          <button className="new-chat-btn" onClick={newConversation}>
            <span>+</span> Nouveau chat
          </button>
        </div>

        <div className="conversations-list">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`conversation-item ${conv.id === currentConversationId ? "active" : ""}`}
              onClick={() => loadConversation(conv.id)}
            >
              <div className="conversation-title">{conv.title}</div>
              <div className="conversation-time">
                {new Date(conv.updatedAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>

        {/* Provider Section */}
        <div className="provider-section">
          <div
            className="provider-header"
            onClick={() => setProviderExpand(!providerExpand)}
          >
            <span className="provider-title">Providers</span>
            <span className={`expand-icon ${providerExpand ? "expanded" : ""}`}>
              ▼
            </span>
          </div>

          {providerExpand && (
            <div className="provider-list">
              {providers.slice(0, 4).map((provider) => (
                <div
                  key={provider.type}
                  className="provider-item"
                  onClick={() => setSelectedProvider(provider.type)}
                >
                  <div
                    className="provider-icon"
                    style={{ background: provider.color }}
                  >
                    {provider.icon}
                  </div>
                  <span className="provider-name">{provider.name}</span>
                  <div
                    className={`status-dot ${
                      provider.type === "ollama" && isOllamaReady
                        ? "online"
                        : "offline"
                    }`}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {/* Header */}
        <div className="header">
          <div className="header-left">
            <button
              className="menu-btn"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              ☰
            </button>
            <h1 className="header-title">Nexus Hive</h1>
            <div className="ollama-status">
              <div
                className={`status-dot ${isOllamaReady ? "online" : "offline"}`}
              />
              <span>
                {isOllamaReady
                  ? `Ollama: ${availableModels.length} modèles`
                  : "Ollama: Hors ligne"}
              </span>
            </div>
          </div>

          <div className="header-right">
            {/* Mini Graphe Nodal */}
            {renderMiniGraph()}
          </div>
        </div>

        {/* Welcome Screen ou Chat */}
        {messages.length === 0 ? (
          <div className="welcome-content">
            <h1>Nexus Hive</h1>
            <p>Votre assistant IA multi-agents</p>
            <div className="welcome-grid">
              <div
                className="welcome-card"
                onClick={() => setInput("Écris du code Python")}
              >
                <div className="welcome-card-icon">💻</div>
                <div>
                  <h3>Code</h3>
                  <p>Programmation et scripts</p>
                </div>
              </div>
              <div
                className="welcome-card"
                onClick={() => setInput("Recherche des informations")}
              >
                <div className="welcome-card-icon">🌐</div>
                <div>
                  <h3>Web</h3>
                  <p>Recherche et informations</p>
                </div>
              </div>
              <div className="welcome-card">
                <div className="welcome-card-icon">👁️</div>
                <div>
                  <h3>Vision</h3>
                  <p>Analyse d'images</p>
                </div>
              </div>
              <div className="welcome-card">
                <div className="welcome-card-icon">🔍</div>
                <div>
                  <h3>Reviewer</h3>
                  <p>Vérification et debug</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="chat-view">
            <div className="messages-container">
              {messages.map((message) => (
                <div key={message.id} className={`message-row ${message.role}`}>
                  <div className="message-avatar">
                    {message.role === "user" ? (
                      <svg
                        viewBox="0 0 24 24"
                        width="16"
                        height="16"
                        fill="currentColor"
                      >
                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                      </svg>
                    ) : (
                      "🐝"
                    )}
                  </div>
                  <div className="message-content">
                    {message.role === "user" ? (
                      <div className="user-message-text">{message.content}</div>
                    ) : (
                      <>
                        {message.agent && (
                          <div
                            className="agent-badge"
                            style={{
                              background: `${getAgentConfig(message.agent)?.color}20`,
                              color: getAgentConfig(message.agent)?.color,
                            }}
                          >
                            <span
                              style={{
                                background: getAgentConfig(message.agent)
                                  ?.color,
                              }}
                            />
                            {getAgentConfig(message.agent)?.name}
                          </div>
                        )}
                        <div className="markdown-content">
                          <ReactMarkdown
                            components={{
                              code({
                                inline,
                                className,
                                children,
                                ...props
                              }: any) {
                                const match = /language-(\w+)/.exec(
                                  className || "",
                                );
                                return !inline && match ? (
                                  <SyntaxHighlighter
                                    style={oneDark}
                                    language={match[1]}
                                    PreTag="div"
                                    {...props}
                                  >
                                    {String(children).replace(/\n$/, "")}
                                  </SyntaxHighlighter>
                                ) : (
                                  <code {...props}>{children}</code>
                                );
                              },
                            }}
                          >
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && currentAgent && (
                <div className="message-row assistant">
                  <div className="message-avatar">🐝</div>
                  <div className="message-content">
                    <div
                      className="agent-badge"
                      style={{
                        background: `${getAgentConfig(currentAgent)?.color}20`,
                        color: getAgentConfig(currentAgent)?.color,
                      }}
                    >
                      <span
                        style={{
                          background: getAgentConfig(currentAgent)?.color,
                        }}
                      />
                      {getAgentConfig(currentAgent)?.name}
                    </div>
                    <div className="typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="input-container">
        <div className="input-wrapper">
          {attachedImage && (
            <div className="image-preview">
              <img src={attachedImage} alt="Preview" />
              <button onClick={removeImage}>×</button>
            </div>
          )}
          <div className="input-box">
            {/* Bouton + pour ajouter des images */}
            <div className="input-buttons">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageSelect}
                accept="image/*"
                style={{ display: "none" }}
              />
              <button
                className="icon-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                title="Ajouter une image"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
              </button>
            </div>

            <textarea
              ref={inputRef}
              className="text-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Envoyer un message..."
              disabled={!isOllamaReady && !isLoading}
              rows={1}
            />

            <button
              className="send-btn"
              onClick={handleSubmit}
              disabled={
                (!isOllamaReady && !isLoading) ||
                (!input.trim() && !attachedImage)
              }
            >
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="currentColor"
              >
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
