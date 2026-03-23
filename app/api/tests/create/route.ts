import { NextRequest, NextResponse } from "next/server";

import { createTest } from "@/lib/test-service";
import { createTestSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createTestSchema.parse(body);
    const test = await createTest(parsed.userId, parsed.testType);
    return NextResponse.json(test);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "テスト作成に失敗しました。" },
      { status: 400 }
    );
  }
}
