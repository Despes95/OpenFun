import { useState, useEffect } from "react";
import {
  ProviderConfig,
  ProviderStatus as ProviderStatusType,
  ProviderType,
} from "../lib/types";

interface ProviderStatusProps {
  providers: ProviderConfig[];
  onProviderChange?: (provider: ProviderType) => void;
  onApiKeySubmit?: (provider: ProviderType, apiKey: string) => void;
}

export function ProviderStatus({
  providers,
  onProviderChange,
  onApiKeySubmit,
}: ProviderStatusProps) {
  const [providerStatuses, setProviderStatuses] = useState<
    Map<ProviderType, ProviderStatusType>
  >(new Map());
  const [selectedProvider, setSelectedProvider] = useState<ProviderType | null>(
    null,
  );
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [expanded, setExpanded] = useState(false);

  // Tester la connexion des providers
  useEffect(() => {
    const checkProviders = async () => {
      const statuses = new Map<ProviderType, ProviderStatusType>();

      // Tester Ollama (local)
      try {
        const start = Date.now();
        const response = await fetch("http://127.0.0.1:11434/api/tags", {
          method: "GET",
        });
        const latency = Date.now() - start;

        if (response.ok) {
          const data = await response.json();
          statuses.set("ollama", {
            type: "ollama",
            connected: true,
            models: data.models?.map((m: { name: string }) => m.name) || [],
            latency,
          });
        } else {
          statuses.set("ollama", {
            type: "ollama",
            connected: false,
            models: [],
            error: `Erreur: ${response.status}`,
          });
        }
      } catch (error) {
        statuses.set("ollama", {
          type: "ollama",
          connected: false,
          models: [],
          error: "Non accessible",
        });
      }

      // Les autres providers nécessitent une API key
      const cloudProviders: ProviderType[] = [
        "openai",
        "mistral",
        "claude",
        "kimi",
        "groq",
        "cohere",
      ];
      cloudProviders.forEach((provider) => {
        const config = providers.find((p) => p.type === provider);
        if (config?.apiKey) {
          // Provider configuré mais non testé (latence trop longue à tester)
          statuses.set(provider, {
            type: provider,
            connected: true,
            models: config.models,
            latency: undefined,
          });
        } else {
          statuses.set(provider, {
            type: provider,
            connected: false,
            models: config?.models || [],
            error: "API Key requise",
          });
        }
      });

      setProviderStatuses(statuses);
    };

    checkProviders();
    // Vérifier toutes les 30 secondes
    const interval = setInterval(checkProviders, 30000);
    return () => clearInterval(interval);
  }, [providers]);

  const handleApiKeySubmit = () => {
    if (selectedProvider && apiKeyInput) {
      onApiKeySubmit?.(selectedProvider, apiKeyInput);
      setApiKeyInput("");
      setSelectedProvider(null);
    }
  };

  return (
    <div className="provider-status">
      <div className="provider-header" onClick={() => setExpanded(!expanded)}>
        <span className="provider-title">Providers</span>
        <span className={`expand-icon ${expanded ? "expanded" : ""}`}>▼</span>
      </div>

      {expanded && (
        <div className="provider-list">
          {providers.map((provider) => {
            const status = providerStatuses.get(provider.type);
            const isConnected = status?.connected;

            return (
              <div
                key={provider.type}
                className={`provider-item ${isConnected ? "connected" : "disconnected"}`}
                onClick={() => {
                  if (!isConnected) {
                    setSelectedProvider(provider.type);
                  } else {
                    onProviderChange?.(provider.type);
                  }
                }}
              >
                <div
                  className="provider-icon"
                  style={{ background: provider.color }}
                >
                  {provider.icon}
                </div>
                <div className="provider-info">
                  <div className="provider-name">
                    {provider.name}
                    {isConnected && status?.latency && (
                      <span className="latency">{status.latency}ms</span>
                    )}
                  </div>
                  <div className="provider-models">
                    {isConnected
                      ? `${status?.models?.length || 0} modèles`
                      : status?.error || "Non connecté"}
                  </div>
                </div>
                <div
                  className={`status-dot ${isConnected ? "online" : "offline"}`}
                />
              </div>
            );
          })}

          {selectedProvider && (
            <div className="api-key-input">
              <input
                type="password"
                placeholder={`API Key pour ${selectedProvider}`}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleApiKeySubmit()}
              />
              <button onClick={handleApiKeySubmit}>Ajouter</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
