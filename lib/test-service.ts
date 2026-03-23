import { Prisma, TestType } from "@prisma/client";
import { differenceInCalendarDays, format, startOfDay } from "date-fns";

import { prisma } from "@/lib/prisma";
import type { CreateTestQuestion, RangeInput, SubmitTestQuestionInput } from "@/lib/types";
import {
  clamp,
  formatMeaningLabel,
  getWordMeaningLabels,
  normalizeNullableText,
  normalizeWordKey,
  shuffle
} from "@/lib/utils";

type TestWordRecord = Prisma.WordGetPayload<{
  include: {
    meanings: true;
  };
}>;

type MeaningChoice = {
  meaningId: string;
  label: string;
  wordId: string;
};

type SelectedMeaningRecord = {
  id: string;
  wordId: string;
  wordClass: string | null;
  meaning: string;
};

type AggregatedWordUpload = {
  index: number;
  word: string;
  normalizedWord: string;
  meanings: Map<string, { wordClass: string | null; meaning: string }>;
};

export async function ensureUserExists(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId }
  });

  if (!user) {
    throw new Error("ユーザーが見つかりません。");
  }

  return user;
}

export async function getSettingsBundle(userId: string) {
  await ensureUserExists(userId);

  const [setting, ranges, latestNormalSession] = await Promise.all([
    prisma.userSetting.findUnique({
      where: { userId }
    }),
    prisma.userRange.findMany({
      where: { userId },
      orderBy: { sortOrder: "asc" }
    }),
    prisma.testSession.findFirst({
      where: {
        userId,
        testType: "normal"
      },
      orderBy: { completedAt: "desc" },
      include: {
        ranges: {
          orderBy: { sortOrder: "asc" }
        }
      }
    })
  ]);

  const safeSetting =
    setting ??
    (await prisma.userSetting.create({
      data: {
        userId,
        enToJaCount: 10,
        jaToEnCount: 10
      }
    }));

  return {
    setting: safeSetting,
    ranges,
    lastNormalTest:
      latestNormalSession && latestNormalSession.testType === "normal"
        ? {
            completedAt: latestNormalSession.completedAt,
            enToJaCount: latestNormalSession.enToJaCount,
            jaToEnCount: latestNormalSession.jaToEnCount,
            ranges: latestNormalSession.ranges.map((range) => ({
              startIndex: range.startIndex,
              endIndex: range.endIndex
            }))
          }
        : null
  };
}

export async function validateRangesWithWords(ranges: RangeInput[]) {
  const errors: string[] = [];

  for (const [index, range] of ranges.entries()) {
    if (!range.startIndex || !range.endIndex) {
      errors.push(`${index + 1}行目: 開始・終了番号を入力してください。`);
      continue;
    }

    if (range.startIndex > range.endIndex) {
      errors.push(`${index + 1}行目: 開始番号は終了番号以下にしてください。`);
      continue;
    }

    const [startWord, endWord] = await Promise.all([
      prisma.word.findUnique({ where: { index: range.startIndex } }),
      prisma.word.findUnique({ where: { index: range.endIndex } })
    ]);

    if (!startWord) {
      errors.push(`${index + 1}行目: 開始番号 ${range.startIndex} の単語が存在しません。`);
    }

    if (!endWord) {
      errors.push(`${index + 1}行目: 終了番号 ${range.endIndex} の単語が存在しません。`);
    }
  }

  return errors;
}

async function getWordsForNormalTest(userId: string) {
  const settings = await getSettingsBundle(userId);

  if (settings.ranges.length === 0) {
    throw new Error("出題範囲が未設定です。先に出題範囲を保存してください。");
  }

  const words = await prisma.word.findMany({
    where: {
      OR: settings.ranges.map((range) => ({
        index: {
          gte: range.startIndex,
          lte: range.endIndex
        }
      }))
    },
    include: {
      meanings: true
    },
    orderBy: { index: "asc" }
  });

  return {
    words,
    settings
  };
}

async function getWordsForWeakOnlyTest(userId: string) {
  const settings = await getSettingsBundle(userId);
  const words = await prisma.word.findMany({
    where: {
      wordStats: {
        some: {
          userId,
          wrongCount: {
            gte: 1
          }
        }
      }
    },
    include: {
      meanings: true
    },
    orderBy: { index: "asc" }
  });

  return {
    words,
    settings
  };
}

function buildMeaningPool(words: TestWordRecord[]) {
  return words.flatMap<MeaningChoice>((word) =>
    word.meanings.map((meaning) => ({
      meaningId: meaning.id,
      label: formatMeaningLabel(meaning),
      wordId: word.id
    }))
  );
}

function createEnToJaQuestion(
  word: TestWordRecord,
  orderIndex: number,
  meaningPool: MeaningChoice[]
): CreateTestQuestion {
  const correctChoices = buildMeaningPool([word]);
  if (correctChoices.length === 0) {
    throw new Error(`単語 ${word.word} に日本語の意味が登録されていません。`);
  }

  const seedCorrect = shuffle(correctChoices)[0];
  const distractors = shuffle(
    meaningPool.filter((choice) => choice.meaningId !== seedCorrect.meaningId)
  ).slice(0, 3);

  if (distractors.length < 3) {
    throw new Error("英語→日本語4択を作るための選択肢が不足しています。");
  }

  return {
    orderIndex,
    wordId: word.id,
    word: word.word,
    promptText: word.word,
    questionType: "en_to_ja",
    options: shuffle([seedCorrect, ...distractors]).map(({ meaningId, label }) => ({
      meaningId,
      label
    }))
  };
}

export async function createTest(userId: string, testType: TestType) {
  const source =
    testType === "normal"
      ? await getWordsForNormalTest(userId)
      : await getWordsForWeakOnlyTest(userId);
  const totalCount = source.settings.setting.enToJaCount + source.settings.setting.jaToEnCount;

  if (totalCount <= 0) {
    throw new Error("問題数が0です。テスト設定を変更してください。");
  }

  const wordsWithMeanings = source.words.filter((word) => word.meanings.length > 0);
  const meaningPool = buildMeaningPool(wordsWithMeanings);

  if (wordsWithMeanings.length < totalCount) {
    throw new Error(
      `出題候補が不足しています。必要 ${totalCount} 語に対して、候補は ${wordsWithMeanings.length} 語です。`
    );
  }

  if (source.settings.setting.enToJaCount > 0 && meaningPool.length < 4) {
    throw new Error("英語→日本語4択を作るには、候補となる意味が4件以上必要です。");
  }

  const selected = shuffle(wordsWithMeanings).slice(0, totalCount);
  const enSlice = selected.slice(0, source.settings.setting.enToJaCount);
  const jaSlice = selected.slice(source.settings.setting.enToJaCount);

  const questions: CreateTestQuestion[] = [];

  enSlice.forEach((word, index) => {
    questions.push(createEnToJaQuestion(word, index, meaningPool));
  });

  jaSlice.forEach((word, index) => {
    const labels = getWordMeaningLabels(word);
    const promptText = shuffle(labels)[0];

    if (!promptText) {
      throw new Error(`単語 ${word.word} に日本語の意味が登録されていません。`);
    }

    questions.push({
      orderIndex: source.settings.setting.enToJaCount + index,
      wordId: word.id,
      word: word.word,
      promptText,
      questionType: "ja_to_en"
    });
  });

  return {
    config: {
      testType,
      userId,
      enToJaCount: source.settings.setting.enToJaCount,
      jaToEnCount: source.settings.setting.jaToEnCount,
      ranges:
        testType === "normal"
          ? source.settings.ranges.map((range) => ({
              startIndex: range.startIndex,
              endIndex: range.endIndex
            }))
          : []
    },
    questions
  };
}

export async function submitTest(input: {
  userId: string;
  testType: TestType;
  enToJaCount: number;
  jaToEnCount: number;
  ranges: RangeInput[];
  questions: SubmitTestQuestionInput[];
}) {
  await ensureUserExists(input.userId);

  const wordIds = [...new Set(input.questions.map((question) => question.wordId))];
  const selectedMeaningIds = [
    ...new Set(
      input.questions.flatMap((question) =>
        question.questionType === "en_to_ja" && question.selectedMeaningId
          ? [question.selectedMeaningId]
          : []
      )
    )
  ];

  const [words, selectedMeanings] = await Promise.all([
    prisma.word.findMany({
      where: {
        id: {
          in: wordIds
        }
      },
      include: {
        meanings: true
      },
      orderBy: { index: "asc" }
    }),
    selectedMeaningIds.length > 0
      ? prisma.wordMeaning.findMany({
          where: {
            id: {
              in: selectedMeaningIds
            }
          }
        })
      : Promise.resolve([] as SelectedMeaningRecord[])
  ]);

  if (words.length !== wordIds.length) {
    throw new Error("採点対象の単語情報が不足しています。テストを作成し直してください。");
  }

  const wordMap = new Map(words.map((word) => [word.id, word]));
  const selectedMeaningMap = new Map(selectedMeanings.map((meaning) => [meaning.id, meaning]));

  const gradedQuestions = input.questions
    .slice()
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((question) => {
      const word = wordMap.get(question.wordId);
      if (!word) {
        throw new Error("単語データが見つかりません。");
      }

      const meaningLabels = getWordMeaningLabels(word);

      if (question.questionType === "ja_to_en") {
        const answer = normalizeNullableText(question.userAnswer) ?? "";
        return {
          ...question,
          word,
          answer,
          isCorrect: answer.toLowerCase() === word.word.trim().toLowerCase(),
          correctAnswerText: word.word,
          meaningLabels
        };
      }

      const selectedMeaning = question.selectedMeaningId
        ? selectedMeaningMap.get(question.selectedMeaningId) ?? null
        : null;
      const answer = selectedMeaning ? formatMeaningLabel(selectedMeaning) : "";

      return {
        ...question,
        word,
        answer,
        isCorrect: Boolean(selectedMeaning && selectedMeaning.wordId === word.id),
        correctAnswerText: meaningLabels.join(" / "),
        meaningLabels
      };
    });

  const correctCount = gradedQuestions.filter((question) => question.isCorrect).length;
  const totalCount = gradedQuestions.length;
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const session = await tx.testSession.create({
      data: {
        userId: input.userId,
        testType: input.testType,
        enToJaCount: input.enToJaCount,
        jaToEnCount: input.jaToEnCount,
        totalCount,
        correctCount,
        completedAt: now
      }
    });

    if (input.testType === "normal" && input.ranges.length > 0) {
      await tx.testSessionRange.createMany({
        data: input.ranges.map((range, index) => ({
          sessionId: session.id,
          startIndex: range.startIndex,
          endIndex: range.endIndex,
          sortOrder: index
        }))
      });
    }

    await tx.testQuestion.createMany({
      data: gradedQuestions.map((question) => ({
        sessionId: session.id,
        wordId: question.wordId,
        questionType: question.questionType,
        promptText: question.promptText,
        userAnswer: question.answer,
        isCorrect: question.isCorrect,
        correctAnswerText: question.correctAnswerText,
        orderIndex: question.orderIndex
      }))
    });

    for (const question of gradedQuestions) {
      await tx.wordStat.upsert({
        where: {
          userId_wordId: {
            userId: input.userId,
            wordId: question.wordId
          }
        },
        update: {
          shownCount: {
            increment: 1
          },
          wrongCount: question.isCorrect
            ? undefined
            : {
                increment: 1
              },
          lastShownAt: now
        },
        create: {
          userId: input.userId,
          wordId: question.wordId,
          shownCount: 1,
          wrongCount: question.isCorrect ? 0 : 1,
          lastShownAt: now
        }
      });
    }

    return session;
  });

  return {
    sessionId: result.id,
    completedAt: now.toISOString(),
    correctCount,
    totalCount,
    accuracy: totalCount === 0 ? 0 : (correctCount / totalCount) * 100,
    wrongWords: gradedQuestions
      .filter((question) => !question.isCorrect)
      .map((question) => ({
        wordId: question.wordId,
        word: question.word.word,
        meaningLabels: question.meaningLabels
      })),
    questions: gradedQuestions.map((question) => ({
      orderIndex: question.orderIndex,
      questionType: question.questionType,
      promptText: question.promptText,
      userAnswer: question.answer,
      isCorrect: question.isCorrect,
      correctAnswerText: question.correctAnswerText,
      word: question.word.word,
      meaningLabels: question.meaningLabels
    }))
  };
}

export async function upsertWordRows(rows: Array<Record<string, unknown>>) {
  const errors: string[] = [];
  const groupedWords = new Map<string, AggregatedWordUpload>();
  const indexToWordKey = new Map<number, string>();
  const conflictingIndices = new Set<number>();

  for (const [rowNumber, row] of rows.entries()) {
    const rawIndex = row.index;
    const rawWord = normalizeNullableText(row.word);
    const rawTranslated1 = normalizeNullableText(row.translated_1);
    const parsedIndex = Number(rawIndex);

    if (!Number.isInteger(parsedIndex) || !rawWord || !rawTranslated1) {
      errors.push(`${rowNumber + 2}行目: index, word, translated_1 は必須です。`);
      continue;
    }

    const normalizedWord = normalizeWordKey(rawWord);
    const knownWord = indexToWordKey.get(parsedIndex);
    if (knownWord && knownWord !== normalizedWord) {
      errors.push(
        `${rowNumber + 2}行目: index ${parsedIndex} には別の英単語が混在しています。`
      );
      conflictingIndices.add(parsedIndex);
      continue;
    }

    indexToWordKey.set(parsedIndex, normalizedWord);

    const key = `${parsedIndex}:${normalizedWord}`;
    const entry: AggregatedWordUpload = groupedWords.get(key) ?? {
      index: parsedIndex,
      word: rawWord,
      normalizedWord,
      meanings: new Map()
    };
    const wordClass = normalizeNullableText(row.word_class);
    const rawMeanings = [
      rawTranslated1,
      normalizeNullableText(row.tranlated_2),
      normalizeNullableText(row.translated_3),
      normalizeNullableText(row.translated_4),
      normalizeNullableText(row.translated_5)
    ].filter((value): value is string => Boolean(value));

    for (const meaning of rawMeanings) {
      entry.meanings.set(`${wordClass ?? ""}:${meaning}`, {
        wordClass,
        meaning
      });
    }

    groupedWords.set(key, entry);
  }

  const candidates = [...groupedWords.values()].filter(
    (entry) => !conflictingIndices.has(entry.index)
  );

  if (candidates.length === 0) {
    return {
      successCount: 0,
      errorCount: errors.length,
      errors
    };
  }

  const existingWords = await prisma.word.findMany({
    where: {
      index: {
        in: candidates.map((entry) => entry.index)
      }
    },
    select: {
      id: true,
      index: true,
      word: true
    }
  });

  const existingWordMap = new Map(existingWords.map((word) => [word.index, word]));
  const writableCandidates = candidates.filter((entry) => {
    const existing = existingWordMap.get(entry.index);

    if (existing && normalizeWordKey(existing.word) !== entry.normalizedWord) {
      errors.push(
        `index ${entry.index} は既存の英単語 "${existing.word}" と一致しないため更新できません。`
      );
      return false;
    }

    return true;
  });

  await prisma.$transaction(async (tx) => {
    for (const entry of writableCandidates) {
      const existing = existingWordMap.get(entry.index);
      const wordRecord = existing
        ? await tx.word.update({
            where: {
              id: existing.id
            },
            data: {
              word: entry.word
            }
          })
        : await tx.word.create({
            data: {
              index: entry.index,
              word: entry.word
            }
          });

      await tx.wordMeaning.deleteMany({
        where: {
          wordId: wordRecord.id
        }
      });

      for (const meaning of entry.meanings.values()) {
        await tx.wordMeaning.create({
          data: {
            wordId: wordRecord.id,
            wordClass: meaning.wordClass,
            meaning: meaning.meaning
          }
        });
      }
    }
  });

  return {
    successCount: writableCandidates.length,
    errorCount: errors.length,
    errors
  };
}

export async function getWeakWords(userId: string) {
  await ensureUserExists(userId);

  const items = await prisma.wordStat.findMany({
    where: {
      userId,
      wrongCount: {
        gte: 1
      }
    },
    orderBy: {
      word: {
        index: "asc"
      }
    },
    include: {
      word: {
        include: {
          meanings: true
        }
      }
    }
  });

  return items.map((item) => ({
    id: item.id,
    shownCount: item.shownCount,
    wrongCount: item.wrongCount,
    word: {
      word: item.word.word,
      meaningLabels: getWordMeaningLabels(item.word)
    }
  }));
}

export async function getRecords(userId: string) {
  await ensureUserExists(userId);

  return prisma.testSession.findMany({
    where: {
      userId
    },
    orderBy: {
      completedAt: "desc"
    },
    include: {
      ranges: {
        orderBy: {
          sortOrder: "asc"
        }
      }
    }
  });
}

export async function getMastery(userId: string) {
  await ensureUserExists(userId);

  const [words, records] = await Promise.all([
    prisma.word.findMany({
      orderBy: { index: "asc" }
    }),
    prisma.wordStat.findMany({
      where: {
        userId
      },
      include: {
        word: true
      }
    })
  ]);

  const sessions = await prisma.testQuestion.findMany({
    where: {
      session: {
        userId
      }
    },
    include: {
      word: true,
      session: true
    },
    orderBy: {
      orderIndex: "asc"
    }
  });

  const statMap = new Map(records.map((record) => [record.wordId, record]));
  const chunks: typeof words[] = [];

  for (let i = 0; i < words.length; i += 10) {
    chunks.push(words.slice(i, i + 10));
  }

  const blocks = chunks.map((chunk, blockIndex) => {
    const wordIdSet = new Set(chunk.map((word) => word.id));
    const relatedQuestions = sessions.filter((question) => wordIdSet.has(question.wordId));
    const rawPoint = relatedQuestions.reduce(
      (sum, question) => sum + (question.isCorrect ? 1 : -1),
      0
    );
    const normalizedBase = clamp(rawPoint, 0, 20);
    const multiplier = chunk.length < 10 ? 10 / chunk.length : 1;
    const adjustedBase = clamp(normalizedBase * multiplier, 0, 20);
    const latestShown = chunk.reduce<Date | null>((latest, word) => {
      const lastShownAt = statMap.get(word.id)?.lastShownAt ?? null;
      if (!lastShownAt) {
        return latest;
      }
      if (!latest || lastShownAt > latest) {
        return lastShownAt;
      }
      return latest;
    }, null);

    let displayPoint = Math.ceil(adjustedBase);
    if (latestShown) {
      const daysSinceLastShown = differenceInCalendarDays(
        startOfDay(new Date()),
        startOfDay(latestShown)
      );
      if (daysSinceLastShown >= 8) {
        const decayCount = Math.floor((daysSinceLastShown - 7) / 7) + 1;
        displayPoint = clamp(Math.ceil(adjustedBase * 0.9 ** decayCount), 0, 20);
      }
    }

    return {
      block: blockIndex + 1,
      label: `${chunk[0]?.index ?? 0}-${chunk[chunk.length - 1]?.index ?? 0}`,
      wordCount: chunk.length,
      basePoint: Number(adjustedBase.toFixed(2)),
      displayPoint,
      lastShownAt: latestShown ? format(latestShown, "yyyy-MM-dd") : null
    };
  });

  return {
    totalPoint: blocks.reduce((sum, block) => sum + block.displayPoint, 0),
    blocks
  };
}
