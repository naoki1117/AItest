import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export default function Settings() {
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [existsKey, setExistsKey] = useState(false);

  // 初回ロード時に既存キー取得
  useEffect(() => {
    console.log("loadKey");
    const loadKey = async () => {
      try {
        console.log("loadKey try");
        const savedKey = await invoke<string>("get_api_key");
        console.log("savedKey", savedKey);

        setApiKey(savedKey || "");
        if (savedKey) {
          setExistsKey(true);
          console.log("APIキーが存在します");
        } else {
          console.log("APIキーが存在しません");
          setExistsKey(false);
          setApiKey("");
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadKey();
  }, []);

  const saveKey = async () => {
    if (!apiKey.trim()) {
      setMessage("APIキーを入力してください");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      await invoke("save_api_key", { key: apiKey });
      setExistsKey(true);
      setMessage("保存しました ✅");
    } catch (err) {
      console.error(err);
      setMessage("保存に失敗しました");
    } finally {
      setLoading(false);
    }
  };
  const clearKey = async () => {
    try {
      await invoke("clear_api_key");
      setApiKey("");
      setExistsKey(false);
      setMessage("APIキーを削除しました");
    } catch (err) {
      console.error(err);
      setMessage("削除に失敗しました");
    }
  };

  return (
    <div className="max-w-md mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">Settings</h1>

      <div className="flex flex-col gap-3">
        <label className="text-sm font-semibold">OpenAI API Key</label>
        {existsKey ? (
          <>
            <p className="text-sm text-gray-600">APIキーが存在します</p>
            <button
              onClick={clearKey}
              className="px-4 py-2 rounded-md bg-red-500 text-white hover:bg-red-600 transition"
            >
              APIキーを削除
            </button>
          </>
        ) : (
          <>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
              className="border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={saveKey}
              disabled={loading}
              className={`px-4 py-2 rounded-md text-white transition
            ${loading ? "bg-gray-400" : "bg-blue-500 hover:bg-blue-600"}`}
            >
              {loading ? "保存中..." : "保存"}
            </button>
          </>
        )}

        {message && <p className="text-sm text-gray-600">{message}</p>}
      </div>
    </div>
  );
}
