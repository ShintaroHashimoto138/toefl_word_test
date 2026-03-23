import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const indices = request.nextUrl.searchParams.get("indices");
  if (!indices) {
    return NextResponse.json({ words: [] });
  }

  const numbers = indices
    .split(",")
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value));

  const words = await prisma.word.findMany({
    where: {
      index: {
        in: numbers
      }
    },
    select: {
      index: true,
      word: true
    }
  });

  return NextResponse.json({ words });
}
