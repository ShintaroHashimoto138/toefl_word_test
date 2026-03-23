"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useSelectedUser } from "@/components/user-provider";

const navItems = [
  { href: "/menu", label: "メニュー" },
  { href: "/test", label: "単語テスト" },
  { href: "/weak-words", label: "苦手単語" },
  { href: "/records", label: "学習記録" },
  { href: "/upload", label: "単語データ更新" },
  { href: "/settings", label: "設定" }
];

export function PageShell({
  title,
  children,
  requireUser = true
}: {
  title: string;
  children: React.ReactNode;
  requireUser?: boolean;
}) {
  const { userId, userName, ready, setSelectedUser } = useSelectedUser();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && requireUser && !userId) {
      router.replace("/");
    }
  }, [ready, requireUser, router, userId]);

  if (!ready) {
    return <main className="page"><p>読み込み中...</p></main>;
  }

  if (requireUser && !userId) {
    return null;
  }

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">TOEFL単語テスト</p>
          <h1>{title}</h1>
          {userName ? <p className="muted">利用中ユーザー: {userName}</p> : null}
        </div>
        {userName ? (
          <button
            className="secondary-button"
            onClick={() => {
              setSelectedUser(null);
              router.push("/");
            }}
          >
            ユーザー切替
          </button>
        ) : null}
      </header>

      {requireUser ? (
        <nav className="nav-grid">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? "nav-card active" : "nav-card"}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}

      {children}
    </main>
  );
}
