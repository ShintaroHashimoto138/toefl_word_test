"use client";

import { useEffect, useState } from "react";

import { PageShell } from "@/components/page-shell";
import { useSelectedUser } from "@/components/user-provider";
import { fetchJson } from "@/lib/api";

type WeakWord = {
  id: string;
  shownCount: number;
  wrongCount: number;
  word: {
    word: string;
    meaningLabels: string[];
  };
};

export default function WeakWordsPage() {
  const { userId } = useSelectedUser();
  const [items, setItems] = useState<WeakWord[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      return;
    }

    fetchJson<{ items: WeakWord[] }>(`/api/weak-words?userId=${userId}`)
      .then((data) => setItems(data.items))
      .catch((err: Error) => setError(err.message));
  }, [userId]);

  return (
    <PageShell title="苦手単語">
      {error ? <div className="error-box">{error}</div> : null}
      <section className="card">
        <h2 className="section-title">wrongCount が 1 以上の単語</h2>
        {items.length > 0 ? (
          <div className="simple-list">
            {items.map((item) => (
              <div key={item.id} className="simple-item">
                <p>{item.word.word}</p>
                <p className="muted">{item.word.meaningLabels.join(" / ")}</p>
                <p>shownCount: {item.shownCount}</p>
                <p>wrongCount: {item.wrongCount}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">まだ苦手単語はありません。</p>
        )}
      </section>
    </PageShell>
  );
}
