import { NextRequest, NextResponse } from "next/server";

import { submitTest } from "@/lib/test-service";
import { submitTestSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = submitTestSchema.parse(body);
    const result = await submitTest(parsed);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "採点処理に失敗しました。" },
      { status: 400 }
    );
  }
}
