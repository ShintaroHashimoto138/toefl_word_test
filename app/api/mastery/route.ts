import { NextRequest, NextResponse } from "next/server";

import { getMastery } from "@/lib/test-service";

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId は必須です。" }, { status: 400 });
  }

  try {
    const data = await getMastery(userId);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "習得率の取得に失敗しました。" },
      { status: 400 }
    );
  }
}
