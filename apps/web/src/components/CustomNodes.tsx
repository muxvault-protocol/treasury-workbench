"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Shield, Database, RefreshCw, Wallet, Server, BarChart3 } from "lucide-react";

interface ZoneNodeData {
  label: string;
  badge?: string;
  icon?: string;
  stats?: Record<string, string>;
  status?: "healthy" | "drift" | "paused" | "active";
  [key: string]: unknown;
}

function StatusDot({ status }: { status?: string }) {
  const color =
    status === "healthy"
      ? "bg-green-500"
      : status === "drift"
        ? "bg-red-500"
        : status === "paused"
          ? "bg-yellow-500"
          : "bg-blue-500";
  return <span className={`inline-block w-2 h-2 rounded-full ${color} mr-2`} />;
}

function getIcon(icon?: string) {
  const cls = "w-5 h-5 text-blue-400";
  switch (icon) {
    case "wallet":
      return <Wallet className={cls} />;
    case "shield":
      return <Shield className={cls} />;
    case "database":
      return <Database className={cls} />;
    case "server":
      return <Server className={cls} />;
    case "refresh":
      return <RefreshCw className={cls} />;
    case "chart":
      return <BarChart3 className={cls} />;
    default:
      return null;
  }
}

export const OnChainNode = memo(function OnChainNode({
  data,
}: NodeProps & { data: ZoneNodeData }) {
  return (
    <div className="rounded-lg border border-blue-500/30 bg-slate-900/90 px-4 py-3 min-w-[280px] shadow-lg shadow-blue-500/5">
      <Handle type="target" position={Position.Left} className="!bg-blue-500" />
      <div className="flex items-center gap-2 mb-2">
        {getIcon(data.icon)}
        <span className="text-sm font-semibold text-blue-100">{data.label}</span>
        {data.status && <StatusDot status={data.status} />}
      </div>
      {data.badge && (
        <div className="text-xs text-blue-300/70 mb-2 italic">{data.badge}</div>
      )}
      {data.stats && (
        <div className="space-y-1">
          {Object.entries(data.stats).map(([k, v]) => (
            <div key={k} className="flex justify-between text-xs">
              <span className="text-slate-400">{k}</span>
              <span className="text-slate-200 font-mono">{v}</span>
            </div>
          ))}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!bg-blue-500" />
    </div>
  );
});

export const OffChainNode = memo(function OffChainNode({
  data,
}: NodeProps & { data: ZoneNodeData }) {
  return (
    <div className="rounded-lg border border-emerald-500/30 bg-slate-900/90 px-4 py-3 min-w-[280px] shadow-lg shadow-emerald-500/5">
      <Handle type="target" position={Position.Left} className="!bg-emerald-500" />
      <div className="flex items-center gap-2 mb-2">
        {getIcon(data.icon)}
        <span className="text-sm font-semibold text-emerald-100">{data.label}</span>
        {data.status && <StatusDot status={data.status} />}
      </div>
      {data.badge && (
        <div className="text-xs text-emerald-300/70 mb-2 italic">{data.badge}</div>
      )}
      {data.stats && (
        <div className="space-y-1">
          {Object.entries(data.stats).map(([k, v]) => (
            <div key={k} className="flex justify-between text-xs">
              <span className="text-slate-400">{k}</span>
              <span className="text-slate-200 font-mono">{v}</span>
            </div>
          ))}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!bg-emerald-500" />
    </div>
  );
});

export const nodeTypes = {
  onChain: OnChainNode,
  offChain: OffChainNode,
};
