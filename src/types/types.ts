export type QaItem = {
  id: number;
  question: string;
  answer: string;
  created_at: string;
};

export type SubmitQuestionResponse = {
  answer: string;
  history: QaItem[];
};

export type ThemeMode = "light" | "dark";
