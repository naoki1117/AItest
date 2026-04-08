import { FormEvent, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import ReactMarkdown from "react-markdown";
import { useAtom } from "jotai";
import { questionAtom, answerAtom, historyAtom, statusAtom } from "./store";
import { QaItem, SubmitQuestionResponse } from "./types/types";
import ThemeEffect from "./components/ThemeEffect";
import ThemeToggle from "./components/ThemeToggle";

import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import Settings from "./components/Settings";

function App() {
  const [question, setQuestion] = useAtom(questionAtom);
  const [answer, setAnswer] = useAtom(answerAtom);
  const [history, setHistory] = useAtom(historyAtom);
  const [status, setStatus] = useAtom(statusAtom);

  useEffect(() => {
    loadHistory();
  }, []);

  async function loadHistory() {
    try {
      setStatus("履歴を読み込み中...");
      const rows = await invoke<QaItem[]>("get_history");
      setHistory(rows);
      setStatus("準備完了");
    } catch (error) {
      console.error(error);
      setStatus(`履歴取得エラー: ${String(error)}`);
    }
  }

  async function handleExportCsv() {
    try {
      setStatus("CSVを書き出し中...");

      const csv = await invoke<string>("export_history_csv");

      const filePath = await save({
        title: "CSVを保存",
        defaultPath: "qa_history.csv",
        filters: [
          {
            name: "CSV",
            extensions: ["csv"],
          },
        ],
      });

      if (!filePath) {
        setStatus("CSV保存をキャンセルしました");
        return;
      }

      await writeTextFile(filePath, csv);
      setStatus("CSV保存成功");
    } catch (error) {
      console.error(error);
      setStatus(`CSV保存エラー: ${String(error)}`);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!question.trim()) {
      setStatus("質問を入力してください");
      return;
    }

    try {
      setStatus("回答生成中...");

      const result = await invoke<SubmitQuestionResponse>("submit_question", {
        question,
      });

      setAnswer(result.answer);
      setHistory(result.history);
      setQuestion("");
      setStatus("保存成功");
    } catch (error) {
      console.error(error);
      setStatus(`保存エラー: ${String(error)}`);
    }
  }

  async function handleDelete(id: number) {
    try {
      setStatus("削除中...");
      const rows = await invoke<QaItem[]>("delete_history_item", { id });
      setHistory(rows);
      setStatus("削除成功");
    } catch (error) {
      console.error(error);
      setStatus(`削除エラー: ${String(error)}`);
    }
  }

  async function handleClear() {
    try {
      setStatus("全削除中...");
      const rows = await invoke<QaItem[]>("clear_history");
      setHistory(rows);
      setAnswer("");
      setStatus("全削除成功");
    } catch (error) {
      console.error(error);
      setStatus(`全削除エラー: ${String(error)}`);
    }
  }

  return (
    <>
      <ThemeEffect />
      <Settings />

      <main className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <header className="mb-8 flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
            <div className="space-y-2">
              <p className="text-sm font-medium tracking-wide text-sky-600 dark:text-sky-400">
                AI DESKTOP ASSISTANT
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Q&A履歴アプリ
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                質問するとAIが回答し、その内容を履歴として保存します。あとから見返したり削除したりできます。
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                {status}
              </div>
              <ThemeToggle />
            </div>
          </header>

          <div className="space-y-8">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
              <div className="mb-6">
                <h2 className="text-xl font-semibold">質問する</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  自由に質問を入力してください。送信するとAIが回答し、履歴にも保存されます。
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    質問内容
                  </label>

                  <textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="例：夕食におすすめの簡単なレシピを教えて"
                    rows={6}
                    className="w-full resize-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-4 text-base leading-7 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center rounded-2xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
                  >
                    質問して保存
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    CSVダウンロード
                  </button>

                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    履歴を全削除
                  </button>
                </div>
              </form>

              {answer && (
                <div className="mt-8 rounded-2xl border border-sky-200 bg-sky-50 p-5 dark:border-sky-900/60 dark:bg-sky-950/30">
                  <div className="mb-3 flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                    <p className="text-sm font-semibold text-sky-700 dark:text-sky-300">
                      最新の回答
                    </p>
                  </div>

                  <div className="prose prose-slate max-w-none break-words leading-8 prose-headings:mb-3 prose-headings:mt-6 prose-p:my-3 prose-li:my-1 dark:prose-invert">
                    <ReactMarkdown>{answer}</ReactMarkdown>
                  </div>
                </div>
              )}
            </section>

            <aside className="space-y-6">
              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">履歴</h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      過去の質問と回答
                    </p>
                  </div>
                  <div className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {history.length}件
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                {history.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                    まだ履歴はありません。
                  </div>
                ) : (
                  history.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="mb-4 flex items-start justify-between gap-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          {item.created_at}
                        </p>

                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          削除
                        </button>
                      </div>

                      <div className="space-y-4">
                        <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Question
                          </p>
                          <p className="text-base font-medium leading-7 break-words text-slate-900 dark:text-slate-100">
                            {item.question}
                          </p>
                        </div>

                        <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
                          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Answer
                          </p>
                          <div className="prose prose-slate max-w-none break-words leading-8 prose-headings:mb-3 prose-headings:mt-6 prose-p:my-3 prose-li:my-1 dark:prose-invert">
                            <ReactMarkdown>{item.answer}</ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </section>
            </aside>
          </div>
        </div>
      </main>
    </>
  );
}

export default App;
