import { useState, useEffect, useRef } from "react";
import { AgentNode, GraphLink, AgentType, ProviderType } from "../lib/types";

interface AgentGraphProps {
  nodes: AgentNode[];
  links: GraphLink[];
  activeAgent?: AgentType;
  isProcessing: boolean;
}

// Positions fixes pour les noeuds
const NODE_POSITIONS: Record<AgentType, { x: number; y: number }> = {
  coordinator: { x: 200, y: 50 },
  code: { x: 50, y: 180 },
  web: { x: 200, y: 180 },
  vision: { x: 350, y: 180 },
  reviewer: { x: 200, y: 300 },
};

export function AgentGraph({
  nodes,
  links,
  activeAgent,
  isProcessing,
}: AgentGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const [dimensions, setDimensions] = useState({ width: 400, height: 380 });
  const [hoveredNode, setHoveredNode] = useState<AgentType | null>(null);
  const [pulsePhase, setPulsePhase] = useState(0);

  // Animation de pulsation
  useEffect(() => {
    const animate = () => {
      setPulsePhase((prev) => (prev + 0.05) % (Math.PI * 2));
      animationRef.current = requestAnimationFrame(animate);
    };
    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  // Dessiner le graphe
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Effacer
    ctx.clearRect(0, 0, dimensions.width, dimensions.height);

    // Couleurs
    const colors = {
      coordinator: "#10a37f",
      code: "#4285f4",
      web: "#ea4335",
      vision: "#fbbc04",
      reviewer: "#9b59b6",
    };

    // Dessiner les liens
    links.forEach((link) => {
      const sourcePos = NODE_POSITIONS[link.source as AgentType];
      const targetPos = NODE_POSITIONS[link.target as AgentType];
      if (!sourcePos || !targetPos) return;

      // Ligne avec dégradé
      const gradient = ctx.createLinearGradient(
        sourcePos.x + 30,
        sourcePos.y + 30,
        targetPos.x + 30,
        targetPos.y + 30,
      );
      gradient.addColorStop(0, colors[link.source as AgentType] + "40");
      gradient.addColorStop(1, colors[link.target as AgentType] + "40");

      ctx.beginPath();
      ctx.moveTo(sourcePos.x + 30, sourcePos.y + 30);
      ctx.lineTo(targetPos.x + 30, targetPos.y + 30);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Animation de flux sur le lien si actif
      if (isProcessing) {
        const offset = (pulsePhase / (Math.PI * 2)) * 60;
        ctx.beginPath();
        ctx.arc(
          sourcePos.x + 30 + (targetPos.x - sourcePos.x) * (offset / 60),
          sourcePos.y + 30 + (targetPos.y - sourcePos.y) * (offset / 60),
          4,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
    });

    // Dessiner les noeuds
    const agentTypes: AgentType[] = [
      "coordinator",
      "code",
      "web",
      "vision",
      "reviewer",
    ];
    agentTypes.forEach((type) => {
      const pos = NODE_POSITIONS[type];
      const node = nodes.find((n) => n.id === type);
      const isActive = activeAgent === type;
      const isHovered = hoveredNode === type;
      const baseColor = colors[type];

      // Effet de glow pour le noeud actif
      if (isActive && isProcessing) {
        const glowSize = 20 + Math.sin(pulsePhase) * 5;
        const glowGradient = ctx.createRadialGradient(
          pos.x + 30,
          pos.y + 30,
          0,
          pos.x + 30,
          pos.y + 30,
          60 + glowSize,
        );
        glowGradient.addColorStop(0, baseColor + "80");
        glowGradient.addColorStop(1, "transparent");
        ctx.fillStyle = glowGradient;
        ctx.fillRect(pos.x - 30, pos.y - 30, 120, 120);
      }

      // Cercle du noeud
      ctx.beginPath();
      ctx.arc(pos.x + 30, pos.y + 30, isHovered ? 35 : 30, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? baseColor : baseColor + "60";
      ctx.fill();

      // Bordure
      ctx.strokeStyle = isActive ? "#fff" : baseColor;
      ctx.lineWidth = isActive ? 3 : 2;
      ctx.stroke();

      // Indicateur de statut
      if (node?.status === "processing") {
        // Anneau de chargement
        ctx.beginPath();
        ctx.arc(
          pos.x + 30,
          pos.y + 30,
          40,
          pulsePhase,
          pulsePhase + Math.PI * 1.5,
        );
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (node?.status === "done") {
        // Cercle vert pour terminé
        ctx.beginPath();
        ctx.arc(pos.x + 55, pos.y + 15, 8, 0, Math.PI * 2);
        ctx.fillStyle = "#10a37f";
        ctx.fill();
      } else if (node?.status === "error") {
        // Cercle rouge pour erreur
        ctx.beginPath();
        ctx.arc(pos.x + 55, pos.y + 15, 8, 0, Math.PI * 2);
        ctx.fillStyle = "#ef4444";
        ctx.fill();
      }

      // Texte du noeud
      ctx.fillStyle = "#fff";
      ctx.font = "bold 11px Arial";
      ctx.textAlign = "center";
      const labels: Record<AgentType, string> = {
        coordinator: "COORD",
        code: "CODE",
        web: "WEB",
        vision: "VISION",
        reviewer: "REVIEW",
      };
      ctx.fillText(labels[type], pos.x + 30, pos.y + 65);

      // Modèle en cours
      if (node?.model && isActive) {
        ctx.fillStyle = "#aaa";
        ctx.font = "9px Arial";
        ctx.fillText(node.model.split(":")[0], pos.x + 30, pos.y + 78);
      }
    });
  }, [
    nodes,
    links,
    activeAgent,
    isProcessing,
    pulsePhase,
    dimensions,
    hoveredNode,
  ]);

  // Gestion du redimensionnement
  useEffect(() => {
    const handleResize = () => {
      setDimensions({ width: 400, height: 380 });
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Détection de survol
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const agentTypes: AgentType[] = [
      "coordinator",
      "code",
      "web",
      "vision",
      "reviewer",
    ];
    let found: AgentType | null = null;
    agentTypes.forEach((type) => {
      const pos = NODE_POSITIONS[type];
      const dist = Math.sqrt((x - pos.x - 30) ** 2 + (y - pos.y - 30) ** 2);
      if (dist < 35) found = type;
    });
    setHoveredNode(found);
  };

  return (
    <div className="agent-graph">
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredNode(null)}
        style={{
          cursor: hoveredNode ? "pointer" : "default",
        }}
      />
      {hoveredNode && (
        <div className="graph-tooltip">
          <strong>{hoveredNode.toUpperCase()}</strong>
          <br />
          {nodes.find((n) => n.id === hoveredNode)?.model || "Inactif"}
        </div>
      )}
    </div>
  );
}
