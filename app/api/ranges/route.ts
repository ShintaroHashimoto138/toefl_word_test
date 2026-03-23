import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { validateRangesWithWords } from "@/lib/test-service";
import { rangesSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = rangesSchema.parse(body);
    const errors = await validateRangesWithWords(parsed.ranges);

    if (errors.length > 0) {
      return NextResponse.json({ error: errors.join("\n") }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.userRange.deleteMany({
        where: {
          userId: parsed.userId
        }
      });

      await tx.userRange.createMany({
        data: parsed.ranges.map((range, index) => ({
          userId: parsed.userId,
          startIndex: range.startIndex,
          endIndex: range.endIndex,
          sortOrder: index
        }))
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "範囲保存に失敗しました。" },
      { status: 400 }
    );
  }
}
