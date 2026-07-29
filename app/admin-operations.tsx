"use client";

import { useCallback, useEffect, useState } from "react";

type Overview = {
  marketDate: string;
  session: {
    status: string;
    settlement_status: string;
    opens_at: string;
    closes_at: string;
    settlement_completed_at: string | null;
  } | null;
  syncRuns: Array<{
    job_type: string;
    status: string;
    completed_at: string | null;
    error_message: string | null;
    records_received: number;
  }>;
  activePlayerCount: number;
  transactionCount: number;
  auditLogs: Array<{ action: string; target_type: string | null; target_id: string | null; created_at: string }>;
};

const formatTime = (value: string | null | undefined) => value
  ? new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul" }).format(new Date(value))
  : "—";

export function AdminOperations() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<"OPEN" | "CLOSE" | "SETTLE" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/overview", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "운영 현황을 불러오지 못했습니다.");
      setOverview(data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "운영 현황을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const runAction = async (nextAction: "OPEN" | "CLOSE" | "SETTLE") => {
    if (nextAction === "SETTLE" && !window.confirm("오늘 가격 정산을 실행할까요? 같은 날짜에는 한 번만 처리됩니다.")) return;
    setAction(nextAction);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: nextAction, marketDate: overview?.marketDate }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "작업을 완료하지 못했습니다.");
      setMessage(nextAction === "OPEN" ? "시장을 개장했습니다." : nextAction === "CLOSE" ? "시장을 마감했습니다." : "가격 정산을 완료했습니다.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "작업을 완료하지 못했습니다.");
    } finally {
      setAction(null);
    }
  };

  const status = overview?.session?.status ?? "PRE_OPEN";
  const latestSync = overview?.syncRuns[0];

  return <section className="operations-panel">
    <div className="operations-title">
      <div><p className="eyebrow">LIVE OPERATIONS</p><h2>오늘의 시장 운영</h2><p>시장의 상태와 데이터·정산 결과를 확인하고 필요한 경우 안전하게 실행합니다.</p></div>
      <button className="outline compact-outline" onClick={() => void refresh()} disabled={loading}>{loading ? "불러오는 중" : "새로고침"}</button>
    </div>
    <div className="operations-grid">
      <div className="operation-card"><small>시장 상태</small><b className={`operation-status ${status.toLowerCase()}`}>{status}</b><span>{overview?.marketDate ?? "—"} · {formatTime(overview?.session?.opens_at)} ~ {formatTime(overview?.session?.closes_at)}</span></div>
      <div className="operation-card"><small>정산 상태</small><b>{overview?.session?.settlement_status ?? "대기"}</b><span>최근 완료 {formatTime(overview?.session?.settlement_completed_at)}</span></div>
      <div className="operation-card"><small>운영 데이터</small><b>{overview?.activePlayerCount ?? 0}명 · {overview?.transactionCount ?? 0}건</b><span>활성 선수 · 오늘 거래</span></div>
      <div className="operation-card"><small>최근 데이터 수집</small><b className={latestSync?.status === "FAILED" ? "down" : ""}>{latestSync?.status ?? "아직 없음"}</b><span>{latestSync ? `${latestSync.job_type} · ${latestSync.records_received}건` : "수집 작업 대기"}</span></div>
    </div>
    <div className="operations-actions">
      <button className="primary" disabled={action !== null || status === "OPEN"} onClick={() => void runAction("OPEN")}>{action === "OPEN" ? "개장 중…" : "시장 개장"}</button>
      <button className="outline" disabled={action !== null || status !== "OPEN"} onClick={() => void runAction("CLOSE")}>{action === "CLOSE" ? "마감 중…" : "시장 마감"}</button>
      <button className="outline settlement-action" disabled={action !== null || status === "OPEN"} onClick={() => void runAction("SETTLE")}>{action === "SETTLE" ? "정산 중…" : "오늘 가격 정산"}</button>
    </div>
    {latestSync?.status === "FAILED" && <p className="operations-warning">데이터 수집이 실패했습니다. 기록을 확인한 뒤 정산을 실행하세요. {latestSync.error_message}</p>}
    {message && <p className="operations-message">{message}</p>}
    {!!overview?.auditLogs.length && <div className="operations-log"><b>최근 관리자 작업</b>{overview.auditLogs.slice(0, 4).map((log, index) => <span key={`${log.created_at}-${index}`}>{log.action.replaceAll("_", " ")} · {formatTime(log.created_at)}</span>)}</div>}
  </section>;
}
