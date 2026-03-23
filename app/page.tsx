"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/page-shell";
import { useSelectedUser } from "@/components/user-provider";
import { fetchJson } from "@/lib/api";

type User = {
  id: string;
  name: string;
};

export default function HomePage() {
  const router = useRouter();
  const { setSelectedUser, userId } = useSelectedUser();
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchJson<{ users: User[] }>("/api/users")
      .then((data) => setUsers(data.users))
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (userId) {
      router.replace("/menu");
    }
  }, [router, userId]);

  return (
    <PageShell title="TOEFL単語テスト" requireUser={false}>
      <section className="card hero">
        <p className="eyebrow">2人用学習アプリ</p>
        <h2>ユーザーを選んで学習を始めます</h2>
        <p className="muted">
          認証はありません。Shinta または Marika をクリックすると、そのまま各メニューへ進みます。
        </p>
      </section>

      {error ? <div className="error-box">{error}</div> : null}

      <section className="user-grid">
        {users.map((user) => (
          <button
            key={user.id}
            className="menu-card"
            onClick={() => {
              setSelectedUser(user);
              router.push("/menu");
            }}
          >
            <h3>{user.name}</h3>
            <p className="muted">このユーザーで利用開始</p>
          </button>
        ))}
      </section>
    </PageShell>
  );
}
