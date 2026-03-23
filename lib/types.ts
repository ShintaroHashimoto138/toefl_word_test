export type RangeInput = {
  startIndex: number;
  endIndex: number;
};

export type MeaningOption = {
  meaningId: string;
  label: string;
};

type BaseCreateTestQuestion = {
  orderIndex: number;
  wordId: string;
  word: string;
  promptText: string;
  questionType: "en_to_ja" | "ja_to_en";
};

export type EnToJaCreateTestQuestion = BaseCreateTestQuestion & {
  questionType: "en_to_ja";
  options: MeaningOption[];
};

export type JaToEnCreateTestQuestion = BaseCreateTestQuestion & {
  questionType: "ja_to_en";
};

export type CreateTestQuestion = EnToJaCreateTestQuestion | JaToEnCreateTestQuestion;

type BaseSubmitQuestionInput = {
  orderIndex: number;
  wordId: string;
  promptText: string;
  questionType: "en_to_ja" | "ja_to_en";
};

export type EnToJaSubmitQuestionInput = BaseSubmitQuestionInput & {
  questionType: "en_to_ja";
  selectedMeaningId?: string;
};

export type JaToEnSubmitQuestionInput = BaseSubmitQuestionInput & {
  questionType: "ja_to_en";
  userAnswer?: string;
};

export type SubmitTestQuestionInput = EnToJaSubmitQuestionInput | JaToEnSubmitQuestionInput;

export type TestConfig = {
  testType: "normal" | "weak_only";
  userId: string;
  enToJaCount: number;
  jaToEnCount: number;
  ranges: RangeInput[];
};
