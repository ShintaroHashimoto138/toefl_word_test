"use client";

import Link from "next/link";

import { PageShell } from "@/components/page-shell";

const menuItems = [
  { href: "/test", title: "単語テスト", description: "通常テストと苦手単語テストを開始します。" },
  { href: "/weak-words", title: "苦手単語", description: "間違えた単語の一覧と統計を確認します。" },
  { href: "/records", title: "学習記録", description: "カレンダーと習得率グラフを表示します。" },
  { href: "/upload", title: "単語データ更新", description: ".xlsx / .csv を取り込んで DB を更新します。" },
  { href: "/settings", title: "テスト設定変更", description: "問題数と出題範囲をユーザー別に設定します。" }
];

export default function MenuPage() {
  return (
    <PageShell title="メニュー">
      <section className="menu-grid">
        {menuItems.map((item) => (
          <Link key={item.href} href={item.href} className="menu-card">
            <h2>{item.title}</h2>
            <p className="muted">{item.description}</p>
          </Link>
        ))}
      </section>
    </PageShell>
  );
}
