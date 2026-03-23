"use client";

import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths
} from "date-fns";
import { ja } from "date-fns/locale";
import { useEffect, useMemo, useState } from "react";

import { PageShell } from "@/components/page-shell";
import { useSelectedUser } from "@/components/user-provider";
import { fetchJson } from "@/lib/api";
import { formatPercent } from "@/lib/utils";

type RecordItem = {
  id: string;
  testType: "normal" | "weak_only";
  enToJaCount: number;
  jaToEnCount: number;
  totalCount: number;
  correctCount: number;
  completedAt: string;
  ranges: Array<{
    startIndex: number;
    endIndex: number;
  }>;
};

type MasteryBlock = {
  block: number;
  label: string;
  displayPoint: number;
  basePoint: number;
  lastShownAt: string | null;
};

export default function RecordsPage() {
  const { userId } = useSelectedUser();
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [mastery, setMastery] = useState<{ totalPoint: number; blocks: MasteryBlock[] }>({
    totalPoint: 0,
    blocks: []
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [displayMonth, setDisplayMonth] = useState(new Date());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      return;
    }

    Promise.all([
      fetchJson<{ items: RecordItem[] }>(`/api/records?userId=${userId}`),
      fetchJson<{ totalPoint: number; blocks: MasteryBlock[] }>(`/api/mastery?userId=${userId}`)
    ])
      .then(([recordData, masteryData]) => {
        setRecords(recordData.items);
        setMastery(masteryData);
      })
      .catch((err: Error) => setError(err.message));
  }, [userId]);

  const groupedByDate = useMemo(() => {
    return records.reduce<Record<string, RecordItem[]>>((acc, record) => {
      const key = format(new Date(record.completedAt), "yyyy-MM-dd");
      acc[key] = acc[key] ?? [];
      acc[key].push(record);
      return acc;
    }, {});
  }, [records]);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(displayMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(displayMonth), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [displayMonth]);

  const selectedItems = selectedDate ? groupedByDate[selectedDate] ?? [] : [];

  return (
    <PageShell title="学習記録">
      {error ? <div className="error-box">{error}</div> : null}

      <section className="card">
        <div className="page-header" style={{ marginBottom: 16 }}>
          <div>
            <h2 className="section-title">学習カレンダー</h2>
            <p className="muted">テスト完了日に印が付きます。日付をクリックすると完了テスト一覧を表示します。</p>
          </div>
          <div className="actions">
            <button className="secondary-button" onClick={() => setDisplayMonth((current) => subMonths(current, 1))}>
              前月
            </button>
            <button className="secondary-button" onClick={() => setDisplayMonth((current) => addMonths(current, 1))}>
              次月
            </button>
          </div>
        </div>

        <p className="muted">{format(displayMonth, "yyyy年M月", { locale: ja })}</p>
        <div className="calendar-header" style={{ marginBottom: 8 }}>
          {["日", "月", "火", "水", "木", "金", "土"].map((day) => (
            <strong key={day}>{day}</strong>
          ))}
        </div>
        <div className="calendar-grid">
          {days.map((day) => {
            const key = format(day, "yyyy-MM-dd");
            const hasRecord = Boolean(groupedByDate[key]?.length);
            return (
              <button
                key={key}
                className={`calendar-day ${hasRecord ? "has-record" : ""} ${
                  isSameMonth(day, displayMonth) ? "" : "other-month"
                }`}
                onClick={() => hasRecord && setSelectedDate(key)}
              >
                <div>{format(day, "d")}</div>
                {hasRecord ? <span className="record-dot" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 className="section-title">習得率</h2>
        <div className="summary-grid">
          <div className="stat">
            <p className="muted">総ポイント</p>
            <h3>{mastery.totalPoint}</h3>
          </div>
        </div>
        <div className="bar-chart" style={{ marginTop: 20 }}>
          {mastery.blocks.map((block) => (
            <div key={block.block} className="bar-column">
              <div className="bar-track">
                <div className="bar-fill" style={{ height: `${(block.displayPoint / 20) * 100}%` }} />
              </div>
              <strong>{block.displayPoint}</strong>
              <span>{block.label}</span>
            </div>
          ))}
        </div>
      </section>

      {selectedDate ? (
        <div className="dialog-backdrop" onClick={() => setSelectedDate(null)}>
          <div className="dialog" onClick={(event) => event.stopPropagation()}>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <div>
                <h2>{selectedDate} の完了テスト</h2>
              </div>
              <button className="secondary-button" onClick={() => setSelectedDate(null)}>
                閉じる
              </button>
            </div>
            {selectedItems.map((record) => (
              <div key={record.id} className="simple-item" style={{ marginBottom: 12 }}>
                <p>日時: {format(new Date(record.completedAt), "yyyy-MM-dd HH:mm")}</p>
                <p>種別: {record.testType === "normal" ? "通常テスト" : "苦手単語テスト"}</p>
                <p>
                  問題数: {record.totalCount}問 / 正答数: {record.correctCount}問 / 正答率:{" "}
                  {formatPercent((record.correctCount / record.totalCount) * 100)}
                </p>
                <p className="muted">
                  範囲:{" "}
                  {record.ranges.length > 0
                    ? record.ranges.map((range) => `${range.startIndex}-${range.endIndex}`).join(", ")
                    : "苦手単語テスト"}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}
