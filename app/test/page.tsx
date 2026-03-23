"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { PageShell } from "@/components/page-shell";
import { useSelectedUser } from "@/components/user-provider";
import { fetchJson } from "@/lib/api";
import type {
  CreateTestQuestion,
  EnToJaCreateTestQuestion,
  JaToEnCreateTestQuestion
} from "@/lib/types";
import { formatPercent } from "@/lib/utils";

type LastNormalTest = {
  completedAt: string;
  enToJaCount: number;
  jaToEnCount: number;
  ranges: Array<{
    startIndex: number;
    endIndex: number;
  }>;
};

type TestBundle = {
  config: {
    testType: "normal" | "weak_only";
    userId: string;
    enToJaCount: number;
    jaToEnCount: number;
    ranges: Array<{
      startIndex: number;
      endIndex: number;
    }>;
  };
  questions: CreateTestQuestion[];
};

type ResultBundle = {
  correctCount: number;
  totalCount: number;
  accuracy: number;
  wrongWords: Array<{
    wordId: string;
    word: string;
    meaningLabels: string[];
  }>;
  questions: Array<{
    orderIndex: number;
    questionType: "en_to_ja" | "ja_to_en";
    promptText: string;
    userAnswer: string;
    isCorrect: boolean;
    correctAnswerText: string;
    word: string;
    meaningLabels: string[];
  }>;
};

export default function TestPage() {
  const { userId } = useSelectedUser();
  const [lastNormalTest, setLastNormalTest] = useState<LastNormalTest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentTest, setCurrentTest] = useState<TestBundle | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<ResultBundle | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) {
      return;
    }

    fetchJson<{ lastNormalTest: LastNormalTest | null }>(`/api/settings?userId=${userId}`)
      .then((data) => setLastNormalTest(data.lastNormalTest))
      .catch((err: Error) => setError(err.message));
  }, [userId]);

  const groupedQuestions = useMemo(() => {
    if (!currentTest) {
      return {
        enToJa: [] as EnToJaCreateTestQuestion[],
        jaToEn: [] as JaToEnCreateTestQuestion[]
      };
    }

    return {
      enToJa: currentTest.questions.filter(
        (question): question is EnToJaCreateTestQuestion => question.questionType === "en_to_ja"
      ),
      jaToEn: currentTest.questions.filter(
        (question): question is JaToEnCreateTestQuestion => question.questionType === "ja_to_en"
      )
    };
  }, [currentTest]);

  const startTest = async (testType: "normal" | "weak_only") => {
    if (!userId) {
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await fetchJson<TestBundle>("/api/tests/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ userId, testType })
      });

      setCurrentTest(data);
      setAnswers({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "テスト作成に失敗しました。");
      setCurrentTest(null);
    } finally {
      setLoading(false);
    }
  };

  const submitTest = async () => {
    if (!currentTest || !userId) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await fetchJson<ResultBundle>("/api/tests/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId,
          testType: currentTest.config.testType,
          enToJaCount: currentTest.config.enToJaCount,
          jaToEnCount: currentTest.config.jaToEnCount,
          ranges: currentTest.config.ranges,
          questions: currentTest.questions.map((question) =>
            question.questionType === "en_to_ja"
              ? {
                  orderIndex: question.orderIndex,
                  wordId: question.wordId,
                  promptText: question.promptText,
                  questionType: question.questionType,
                  selectedMeaningId: answers[question.orderIndex] ?? ""
                }
              : {
                  orderIndex: question.orderIndex,
                  wordId: question.wordId,
                  promptText: question.promptText,
                  questionType: question.questionType,
                  userAnswer: answers[question.orderIndex] ?? ""
                }
          )
        })
      });

      setResult(data);
      setCurrentTest(null);
      setAnswers({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "採点に失敗しました。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell title="単語テスト">
      {error ? <div className="error-box">{error}</div> : null}

      <section className="two-column">
        <div className="card">
          <h2 className="section-title">通常テスト</h2>
          <p className="muted">現在保存中の設定と範囲で出題します。</p>
          <div className="actions">
            <button className="primary-button" onClick={() => startTest("normal")} disabled={loading}>
              {loading ? "準備中..." : "テスト開始"}
            </button>
            <Link href="/settings" className="secondary-button">
              出題範囲を変更
            </Link>
          </div>
        </div>

        <div className="card">
          <h2 className="section-title">苦手単語テスト</h2>
          <p className="muted">wrongCount が 1 以上の単語からランダムに出題します。</p>
          <button className="secondary-button" onClick={() => startTest("weak_only")} disabled={loading}>
            苦手単語だけテスト
          </button>
        </div>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2 className="section-title">前回通常テストの設定</h2>
        {lastNormalTest ? (
          <div className="simple-list">
            <div className="simple-item">
              <p>英語→日本語: {lastNormalTest.enToJaCount}問</p>
              <p>日本語→英語: {lastNormalTest.jaToEnCount}問</p>
              <p className="muted">
                範囲:{" "}
                {lastNormalTest.ranges.map((range) => `${range.startIndex}-${range.endIndex}`).join(", ")}
              </p>
            </div>
          </div>
        ) : (
          <p className="muted">まだ通常テストの完了履歴がありません。</p>
        )}
      </section>

      {currentTest ? (
        <section className="card" style={{ marginTop: 20 }}>
          <h2 className="section-title">テスト中</h2>
          <div className="info-box">
            ページを再読み込みすると途中状態は消えます。全問入力後にまとめて採点します。
          </div>

          {groupedQuestions.enToJa.length > 0 ? (
            <>
              <h3>1) 英語→日本語</h3>
              <div className="question-list">
                {groupedQuestions.enToJa.map((question, index) => (
                  <div key={question.orderIndex} className="question-card">
                    <p className="label">No.{index + 1}</p>
                    <p>{question.promptText}</p>
                    <div className="choice-list">
                      {question.options.map((option) => (
                        <label key={option.meaningId} className="choice-option">
                          <input
                            type="radio"
                            name={`question-${question.orderIndex}`}
                            checked={answers[question.orderIndex] === option.meaningId}
                            onChange={() =>
                              setAnswers((current) => ({
                                ...current,
                                [question.orderIndex]: option.meaningId
                              }))
                            }
                          />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {groupedQuestions.jaToEn.length > 0 ? (
            <>
              <h3 style={{ marginTop: 24 }}>2) 日本語→英語</h3>
              <div className="question-list">
                {groupedQuestions.jaToEn.map((question, index) => (
                  <div key={question.orderIndex} className="question-card">
                    <p className="label">No.{groupedQuestions.enToJa.length + index + 1}</p>
                    <p>{question.promptText}</p>
                    <input
                      value={answers[question.orderIndex] ?? ""}
                      onChange={(event) =>
                        setAnswers((current) => ({
                          ...current,
                          [question.orderIndex]: event.target.value
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </>
          ) : null}

          <div className="actions" style={{ marginTop: 24 }}>
            <button className="primary-button" onClick={submitTest} disabled={loading}>
              {loading ? "採点中..." : "採点する"}
            </button>
          </div>
        </section>
      ) : null}

      {result ? (
        <section className="card" style={{ marginTop: 20 }}>
          <h2 className="section-title">結果</h2>
          <div className="summary-grid">
            <div className="stat">
              <p className="muted">正答数</p>
              <h3>
                {result.correctCount} / {result.totalCount}
              </h3>
            </div>
            <div className="stat">
              <p className="muted">正答率</p>
              <h3>{formatPercent(result.accuracy)}</h3>
            </div>
          </div>

          <h3 style={{ marginTop: 24 }}>各問題の採点結果</h3>
          <div className="result-list">
            {result.questions.map((question, index) => (
              <div key={question.orderIndex} className="result-card">
                <p className="label">No.{index + 1}</p>
                <p>{question.promptText}</p>
                <p>回答: {question.userAnswer || "無回答"}</p>
                <p className={question.isCorrect ? "success" : "error"}>
                  {question.isCorrect ? "正解" : "不正解"}
                </p>
                <p>正解: {question.correctAnswerText}</p>
                <p className="muted">意味候補: {question.meaningLabels.join(" / ")}</p>
              </div>
            ))}
          </div>

          <h3 style={{ marginTop: 24 }}>今回間違えた単語</h3>
          {result.wrongWords.length > 0 ? (
            <div className="simple-list">
              {result.wrongWords.map((word) => (
                <div key={word.wordId} className="simple-item">
                  <p>{word.word}</p>
                  <p className="muted">{word.meaningLabels.join(" / ")}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="success">全問正解でした。</p>
          )}
        </section>
      ) : null}
    </PageShell>
  );
}
