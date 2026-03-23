"use client";

import { useEffect, useMemo, useState } from "react";

import { PageShell } from "@/components/page-shell";
import { useSelectedUser } from "@/components/user-provider";
import { fetchJson } from "@/lib/api";

type RangeDraft = {
  startIndex: string;
  endIndex: string;
  startWord?: string | null;
  endWord?: string | null;
};

type SettingsResponse = {
  setting: {
    enToJaCount: number;
    jaToEnCount: number;
  };
  ranges: Array<{
    startIndex: number;
    endIndex: number;
  }>;
};

export default function SettingsPage() {
  const { userId } = useSelectedUser();
  const [enToJaCount, setEnToJaCount] = useState("10");
  const [jaToEnCount, setJaToEnCount] = useState("10");
  const [ranges, setRanges] = useState<RangeDraft[]>([{ startIndex: "", endIndex: "" }]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) {
      return;
    }

    fetchJson<SettingsResponse>(`/api/settings?userId=${userId}`)
      .then((data) => {
        setEnToJaCount(String(data.setting.enToJaCount));
        setJaToEnCount(String(data.setting.jaToEnCount));
        setRanges(
          data.ranges.length > 0
            ? data.ranges.map((range) => ({
                startIndex: String(range.startIndex),
                endIndex: String(range.endIndex)
              }))
            : [{ startIndex: "", endIndex: "" }]
        );
      })
      .catch((err: Error) => setError(err.message));
  }, [userId]);

  useEffect(() => {
    const indices = ranges
      .flatMap((range) => [range.startIndex, range.endIndex])
      .filter((value) => value.trim().length > 0);

    if (indices.length === 0) {
      setRanges((current) =>
        current.map((range) => ({
          ...range,
          startWord: null,
          endWord: null
        }))
      );
      return;
    }

    const query = indices.join(",");
    fetchJson<{ words: Array<{ index: number; word: string }> }>(`/api/words/lookup?indices=${query}`)
      .then((data) => {
        const lookup = new Map(data.words.map((word) => [String(word.index), word.word]));
        setRanges((current) =>
          current.map((range) => ({
            ...range,
            startWord: lookup.get(range.startIndex) ?? null,
            endWord: lookup.get(range.endIndex) ?? null
          }))
        );
      })
      .catch(() => {
        setRanges((current) =>
          current.map((range) => ({
            ...range,
            startWord: null,
            endWord: null
          }))
        );
      });
  }, [ranges.map((range) => `${range.startIndex}:${range.endIndex}`).join("|")]);

  const normalizedRanges = useMemo(
    () =>
      ranges.map((range) => ({
        startIndex: Number(range.startIndex),
        endIndex: Number(range.endIndex)
      })),
    [ranges]
  );

  const saveSettings = async () => {
    if (!userId) {
      return;
    }

    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      await fetchJson("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId,
          enToJaCount: Number(enToJaCount),
          jaToEnCount: Number(jaToEnCount),
          ranges: normalizedRanges
        })
      });

      setMessage("設定を保存しました。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存に失敗しました。");
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageShell title="テスト設定変更">
      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      <section className="two-column">
        <div className="card">
          <h2 className="section-title">問題数</h2>
          <div className="field-row">
            <label className="field">
              <span>英語→日本語 問題数</span>
              <input
                type="number"
                min={0}
                value={enToJaCount}
                onChange={(event) => setEnToJaCount(event.target.value)}
              />
            </label>
            <label className="field">
              <span>日本語→英語 問題数</span>
              <input
                type="number"
                min={0}
                value={jaToEnCount}
                onChange={(event) => setJaToEnCount(event.target.value)}
              />
            </label>
          </div>
          <p className="muted">デフォルトは各10問です。</p>
        </div>

        <div className="card">
          <h2 className="section-title">出題範囲</h2>
          <p className="muted">開始・終了には、単語データファイルの `index` をそのまま入力します。</p>
          <div className="range-list">
            {ranges.map((range, index) => (
              <div key={index} className="range-item">
                <div className="field-row">
                  <label className="field">
                    <span>開始単語番号 (index)</span>
                    <input
                      type="number"
                      min={1}
                      value={range.startIndex}
                      onChange={(event) =>
                        setRanges((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, startIndex: event.target.value } : item
                          )
                        )
                      }
                    />
                  </label>
                  <label className="field">
                    <span>終了単語番号 (index)</span>
                    <input
                      type="number"
                      min={1}
                      value={range.endIndex}
                      onChange={(event) =>
                        setRanges((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, endIndex: event.target.value } : item
                          )
                        )
                      }
                    />
                  </label>
                </div>
                <p className="muted">
                  開始 index プレビュー: {range.startWord ?? "未登録"} / 終了 index プレビュー:{" "}
                  {range.endWord ?? "未登録"}
                </p>
                {ranges.length > 1 ? (
                  <button
                    className="danger-button"
                    onClick={() =>
                      setRanges((current) => current.filter((_, itemIndex) => itemIndex !== index))
                    }
                  >
                    この範囲を削除
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          <div className="actions" style={{ marginTop: 16 }}>
            <button
              className="secondary-button"
              onClick={() => setRanges((current) => [...current, { startIndex: "", endIndex: "" }])}
            >
              範囲追加
            </button>
          </div>
        </div>
      </section>

      <div className="actions" style={{ marginTop: 20 }}>
        <button className="primary-button" onClick={saveSettings} disabled={saving}>
          {saving ? "保存中..." : "設定を保存"}
        </button>
      </div>
    </PageShell>
  );
}
