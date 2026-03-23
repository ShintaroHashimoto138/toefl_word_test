import { NextRequest, NextResponse } from "next/server";

import { getSettingsBundle, validateRangesWithWords } from "@/lib/test-service";
import { prisma } from "@/lib/prisma";
import { saveSettingsSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId は必須です。" }, { status: 400 });
  }

  try {
    const data = await getSettingsBundle(userId);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "設定取得に失敗しました。" },
      { status: 400 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = saveSettingsSchema.parse(body);
    const errors = await validateRangesWithWords(parsed.ranges);

    if (errors.length > 0) {
      return NextResponse.json({ error: errors.join("\n") }, { status: 400 });
    }

    const setting = await prisma.$transaction(async (tx) => {
      const nextSetting = await tx.userSetting.upsert({
        where: { userId: parsed.userId },
        update: {
          enToJaCount: parsed.enToJaCount,
          jaToEnCount: parsed.jaToEnCount
        },
        create: {
          userId: parsed.userId,
          enToJaCount: parsed.enToJaCount,
          jaToEnCount: parsed.jaToEnCount
        }
      });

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

      return nextSetting;
    });

    return NextResponse.json({ setting });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "設定保存に失敗しました。" },
      { status: 400 }
    );
  }
}
