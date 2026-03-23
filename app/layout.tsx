import "./globals.css";

import { UserProvider } from "@/components/user-provider";

export const metadata = {
  title: "TOEFL単語テスト",
  description: "2人用 TOEFL 単語テストアプリ"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <UserProvider>{children}</UserProvider>
      </body>
    </html>
  );
}
