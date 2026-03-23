import { NextRequest, NextResponse } from "next/server";

import { getRecords } from "@/lib/test-service";

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId は必須です。" }, { status: 400 });
  }

  try {
    const items = await getRecords(userId);
    return NextResponse.json({ items });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "学習記録の取得に失敗しました。" },
      { status: 400 }
    );
  }
}
