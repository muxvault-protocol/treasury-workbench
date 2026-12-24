"use client";

import { useCallback, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  BackgroundVariant,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { nodeTypes } from "./CustomNodes";
import { NodeInspectorDrawer } from "./NodeInspectorDrawer";

const initialNodes: Node[] = [
  {
    id: "customers",
    type: "onChain",
    position: { x: 50, y: 60 },
    data: {
      label: "Customer W... Deposit Addresses",
      icon: "wallet",
      badge: "CAP-84 Muxed Contract Endpoints",
      stats: { "Active W... Endpoints": "0", "Direct C... Path": "dashed" },
    },
  },
  {
    id: "sac",
    type: "onChain",
    position: { x: 400, y: 60 },
    data: {
      label: "tUSDC Stellar Asset Contract (SAC)",
      icon: "database",
      stats: { "Pooled Balance (C_VAULT)": "0 stroops" },
    },
  },
  {
    id: "vault",
    type: "onChain",
    position: { x: 400, y: 260 },
    data: {
      label: "MuxVault Soroban Contract (C...)",
      icon: "shield",
      badge: "Pooled Custody & Policy Guard (No On-Chain Customer Balances)",
      stats: {
        "Paused": "false",
        "Per-Tx Cap": "0",
        "Window Used/Cap": "0/0",
        "Allowlist Count": "0",
        "Executed Payouts": "0",
        "M-of-N Threshold": "0/0",
      },
      status: "active",
    },
  },
  {
    id: "sync",
    type: "offChain",
    position: { x: 800, y: 60 },
    data: {
      label: "Serverless Sync & Daily Cron",
      icon: "refresh",
      badge: "/api/sync + 0 3 * * * cron",
      stats: { "Last Synced Ledger": "0", "Last Sync": "never" },
    },
  },
  {
    id: "subledger",
    type: "offChain",
    position: { x: 800, y: 260 },
    data: {
      label: "Off-Chain Customer Sub-Ledger",
      icon: "server",
      badge: "Off-Chain Attribution Only",
      stats: {
        "Customer Buckets": "0",
        "Suspense (Unmuxed)": "0",
        "Suspense (Unknown ID)": "0",
      },
    },
  },
  {
    id: "reconciliation",
    type: "offChain",
    position: { x: 800, y: 460 },
    data: {
      label: "Balance Reconciliation Engine",
      icon: "chart",
      stats: {
        "Formula": "SAC(C...) == Credits + Suspense - Outflows",
        "Status": "HEALTHY (DELTA = 0)",
      },
      status: "healthy",
    },
  },
];

const initialEdges: Edge[] = [
  {
    id: "e-customers-sac",
    source: "customers",
    target: "sac",
    label: "W... SAC Credit",
    animated: false,
    style: { stroke: "#3b82f6" },
  },
  {
    id: "e-sac-vault",
    source: "sac",
    target: "vault",
    label: "Pooled SAC Credit -> C... (Vault NOT Invoked)",
    animated: false,
    style: { stroke: "#3b82f6" },
  },
  {
    id: "e-sac-sync",
    source: "sac",
    target: "sync",
    label: "SAC Event (to_muxed_id) + Horizon contract_credited",
    animated: false,
    style: { stroke: "#64748b", strokeDasharray: "5 5" },
  },
  {
    id: "e-sync-subledger",
    source: "sync",
    target: "subledger",
    animated: false,
    style: { stroke: "#22c55e" },
  },
  {
    id: "e-subledger-recon",
    source: "subledger",
    target: "reconciliation",
    animated: false,
    style: { stroke: "#22c55e" },
  },
  {
    id: "e-vault-sac-out",
    source: "vault",
    target: "sac",
    label: "Policy-Guarded SAC Transfer",
    animated: false,
    style: { stroke: "#f59e0b" },
  },
  {
    id: "e-vault-recon",
    source: "vault",
    target: "reconciliation",
    label: "Outflow Events",
    animated: false,
    style: { stroke: "#f59e0b", strokeDasharray: "5 5" },
  },
];

interface ArchitectureCanvasProps {
  onNodeClick?: (nodeId: string) => void;
  animatedEdges?: string[];
  nodeUpdates?: Record<string, Record<string, string>>;
}

export function ArchitectureCanvas({
  onNodeClick,
  animatedEdges = [],
  nodeUpdates = {},
}: ArchitectureCanvasProps) {
  const resolvedNodes = initialNodes.map((n) => {
    const updates = nodeUpdates[n.id];
    if (updates) {
      return { ...n, data: { ...n.data, stats: { ...(n.data.stats as Record<string, string>), ...updates } } };
    }
    return n;
  });

  const resolvedEdges = initialEdges.map((e) => ({
    ...e,
    animated: animatedEdges.includes(e.id),
  }));

  const [nodes, , onNodesChange] = useNodesState(resolvedNodes);
  const [edges, , onEdgesChange] = useEdgesState(resolvedEdges);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      setSelectedNode(node.id);
      onNodeClick?.(node.id);
    },
    [onNodeClick],
  );

  const selectedNodeData = nodes.find((n) => n.id === selectedNode);

  return (
    <div className="relative w-full h-[600px] rounded-xl border border-slate-700 overflow-hidden">
      <div className="absolute top-3 left-3 z-10 flex gap-4 text-xs">
        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-blue-500/10 border border-blue-500/30">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          <span className="text-blue-300">Zone A: On-Chain Stellar Testnet (Protocol 30)</span>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/30">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-emerald-300">Zone B: Off-Chain Application Layer (Vercel + Postgres)</span>
        </div>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        nodeTypes={nodeTypes}
        fitView
        minZoom={0.5}
        maxZoom={1.5}
      >
        <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#1e293b" />
        <Controls className="!bg-slate-800 !border-slate-700" />
      </ReactFlow>

      {selectedNode && selectedNodeData && (
        <NodeInspectorDrawer
          nodeId={selectedNode}
          nodeData={selectedNodeData.data as Record<string, unknown>}
          onClose={() => setSelectedNode(null)}
        />
      )}
    </div>
  );
}
