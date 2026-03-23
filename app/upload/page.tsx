"use client";

import { useState } from "react";

import { PageShell } from "@/components/page-shell";

type UploadResult = {
  successCount: number;
  errorCount: number;
  errors: string[];
};

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    if (!file) {
      setError("アップロードするファイルを選択してください。");
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/words/upload", {
        method: "POST",
        body: formData
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "アップロードに失敗しました。");
      }

      setResult(data);
      setMessage("単語データを更新しました。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "アップロードに失敗しました。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell title="単語データ更新">
      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      <section className="card">
        <h2 className="section-title">.xlsx / .csv を取り込む</h2>
        <div className="field">
          <span>ファイル選択</span>
          <input
            type="file"
            accept=".xlsx,.csv"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </div>
        <p className="muted" style={{ marginTop: 12 }}>
          列名は `index`, `word_class`, `word`, `translated_1`, `tranlated_2`, `translated_3`,
          `translated_4`, `translated_5` に対応しています。
        </p>
        <p className="muted">
          同じ `index` と `word` の行は1つの英単語としてまとめ、品詞ごとの意味を統合します。
        </p>
        <div className="actions" style={{ marginTop: 16 }}>
          <button className="primary-button" onClick={handleUpload} disabled={loading}>
            {loading ? "取り込み中..." : "アップロードして更新"}
          </button>
        </div>
      </section>

      {result ? (
        <section className="card" style={{ marginTop: 20 }}>
          <h2 className="section-title">取り込み結果</h2>
          <div className="summary-grid">
            <div className="stat">
              <p className="muted">成功件数</p>
              <h3>{result.successCount}</h3>
            </div>
            <div className="stat">
              <p className="muted">エラー件数</p>
              <h3>{result.errorCount}</h3>
            </div>
          </div>
          {result.errors.length > 0 ? (
            <div className="error-box" style={{ marginTop: 16 }}>
              {result.errors.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
    </PageShell>
  );
}
