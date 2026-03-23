import { NextRequest, NextResponse } from "next/server";

import { getWeakWords } from "@/lib/test-service";

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId は必須です。" }, { status: 400 });
  }

  try {
    const items = await getWeakWords(userId);
    return NextResponse.json({ items });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "苦手単語の取得に失敗しました。" },
      { status: 400 }
    );
  }
}
