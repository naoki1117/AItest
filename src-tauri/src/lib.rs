use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::env;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use tauri_plugin_store::StoreBuilder;

#[derive(Serialize)]
struct QaItem {
    id: i64,
    question: String,
    answer: String,
    created_at: String,
}

#[derive(Serialize)]
struct SubmitQuestionResponse {
    answer: String,
    history: Vec<QaItem>,
}

#[derive(Deserialize)]
struct ResponsesApiContentItem {
    #[serde(rename = "type")]
    content_type: String,
    text: Option<String>,
}

#[derive(Deserialize)]
struct ResponsesApiOutputItem {
    #[serde(rename = "type")]
    item_type: String,
    content: Option<Vec<ResponsesApiContentItem>>,
}

#[derive(Deserialize)]
struct ResponsesApiResponse {
    output: Vec<ResponsesApiOutputItem>,
}

fn db_path(app: &AppHandle) -> Result<PathBuf, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir取得失敗: {e}"))?;

    fs::create_dir_all(&app_data_dir).map_err(|e| format!("AppDataディレクトリ作成失敗: {e}"))?;

    Ok(app_data_dir.join("history.db"))
}

fn open_db(app: &AppHandle) -> Result<Connection, String> {
    let path = db_path(app)?;
    let conn = Connection::open(path).map_err(|e| format!("DBオープン失敗: {e}"))?;

    conn.execute(
        r#"
        CREATE TABLE IF NOT EXISTS qa_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
        "#,
        [],
    )
    .map_err(|e| format!("テーブル作成失敗: {e}"))?;

    Ok(conn)
}

fn fetch_history(conn: &Connection) -> Result<Vec<QaItem>, String> {
    let mut stmt = conn
        .prepare(
            r#"
            SELECT id, question, answer, created_at
            FROM qa_history
            ORDER BY id DESC
            "#,
        )
        .map_err(|e| format!("SELECT準備失敗: {e}"))?;

    let rows = stmt
        .query_map([], |row| {
            Ok(QaItem {
                id: row.get(0)?,
                question: row.get(1)?,
                answer: row.get(2)?,
                created_at: row.get(3)?,
            })
        })
        .map_err(|e| format!("SELECT実行失敗: {e}"))?;

    let mut items = Vec::new();
    for row in rows {
        items.push(row.map_err(|e| format!("行の読み取り失敗: {e}"))?);
    }

    Ok(items)
}

#[tauri::command]
async fn get_api_key(app: tauri::AppHandle) -> Result<String, String> {
    let store = StoreBuilder::new(&app, "settings.json")
        .build()
        .map_err(|e| e.to_string())?;

    let value = store.get("api_key");

    match value {
        Some(v) => Ok(v.as_str().unwrap_or("").to_string()),
        None => Ok("".to_string()),
    }
}


#[tauri::command]
async fn save_api_key(app: tauri::AppHandle, key: String) -> Result<(), String> {
    let store = StoreBuilder::new(&app, "settings.json")
        .build()
        .map_err(|e| e.to_string())?;

    store.set("api_key".to_string(), serde_json::Value::String(key));
    store.save().map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
async fn clear_api_key(app: tauri::AppHandle) -> Result<(), String> {
    let store = StoreBuilder::new(&app, "settings.json")
        .build()
        .map_err(|e| e.to_string())?;

    store.delete("api_key");
    store.save().map_err(|e| e.to_string())?;

    Ok(())
}

// async fn call_openai(question: &str) -> Result<String, String> {
//     let api_key = env::var("OPENAI_API_KEY")
//         .map_err(|_| "OPENAI_API_KEY が設定されていません".to_string())?;

//     let client = reqwest::Client::new();

//     let body = serde_json::json!({
//         "model": "gpt-5.4-mini",
//         "input": question
//     });

//     let response = client
//         .post("https://api.openai.com/v1/responses")
//         .bearer_auth(api_key)
//         .header("Content-Type", "application/json")
//         .json(&body)
//         .send()
//         .await
//         .map_err(|e| format!("OpenAI API リクエスト失敗: {e}"))?;

//     if !response.status().is_success() {
//         let status = response.status();
//         let text = response.text().await.unwrap_or_else(|_| "".to_string());
//         return Err(format!("OpenAI API エラー: {status} / {text}"));
//     }

//     let data: ResponsesApiResponse = response
//         .json()
//         .await
//         .map_err(|e| format!("OpenAI API レスポンス解析失敗: {e}"))?;

//     for item in data.output {
//         if item.item_type == "message" {
//             if let Some(contents) = item.content {
//                 for content in contents {
//                     if content.content_type == "output_text" {
//                         if let Some(text) = content.text {
//                             return Ok(text);
//                         }
//                     }
//                 }
//             }
//         }
//     }

//     Err("回答テキストを取得できませんでした".to_string())
// }

async fn call_openai(app: &AppHandle, question: &str) -> Result<String, String> {
    let store = StoreBuilder::new(app, "settings.json")
        .build()
        .map_err(|e| e.to_string())?;

    let api_key = store
        .get("api_key")
        .and_then(|v| v.as_str().map(|s| s.to_string()))
        .ok_or("APIキーが設定されていません")?;

    let client = reqwest::Client::new();

    let body = serde_json::json!({
        "model": "gpt-5.4-mini",
        "input": question
    });

    let response = client
        .post("https://api.openai.com/v1/responses")
        .bearer_auth(api_key)
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("OpenAI API リクエスト失敗: {e}"))?;

    if !response.status().is_success() {
        let status = response.status();
        let text = response.text().await.unwrap_or_default();
        return Err(format!("OpenAI API エラー: {status} / {text}"));
    }

    let data: ResponsesApiResponse = response
        .json()
        .await
        .map_err(|e| format!("レスポンス解析失敗: {e}"))?;

    for item in data.output {
        if item.item_type == "message" {
            if let Some(contents) = item.content {
                for content in contents {
                    if content.content_type == "output_text" {
                        if let Some(text) = content.text {
                            return Ok(text);
                        }
                    }
                }
            }
        }
    }

    Err("回答取得失敗".to_string())
}

#[tauri::command]
fn get_history(app: AppHandle) -> Result<Vec<QaItem>, String> {
    let conn = open_db(&app)?;
    fetch_history(&conn)
}

#[tauri::command]
async fn submit_question(
    app: AppHandle,
    question: String,
) -> Result<SubmitQuestionResponse, String> {
    let question = question.trim().to_string();

    if question.is_empty() {
        return Err("質問を入力してください".to_string());
    }

    // let answer = call_openai(&question).await?;
    let answer = call_openai(&app, &question).await?;

    let conn = open_db(&app)?;

    conn.execute(
        r#"
        INSERT INTO qa_history (question, answer)
        VALUES (?1, ?2)
        "#,
        params![question, answer],
    )
    .map_err(|e| format!("INSERT失敗: {e}"))?;

    let history = fetch_history(&conn)?;

    Ok(SubmitQuestionResponse {
        answer: history
            .first()
            .map(|x| x.answer.clone())
            .unwrap_or_default(),
        history,
    })
}

#[tauri::command]
fn delete_history_item(app: AppHandle, id: i64) -> Result<Vec<QaItem>, String> {
    let conn = open_db(&app)?;

    conn.execute("DELETE FROM qa_history WHERE id = ?1", params![id])
        .map_err(|e| format!("DELETE失敗: {e}"))?;

    fetch_history(&conn)
}

#[tauri::command]
fn clear_history(app: AppHandle) -> Result<Vec<QaItem>, String> {
    let conn = open_db(&app)?;

    conn.execute("DELETE FROM qa_history", [])
        .map_err(|e| format!("全削除失敗: {e}"))?;

    fetch_history(&conn)
}

#[tauri::command]
fn export_history_csv(app: AppHandle) -> Result<String, String> {
    let conn = open_db(&app)?;
    let history = fetch_history(&conn)?;

    let mut csv = String::from("\u{FEFF}id,question,answer,created_at\n");

    for item in history {
        let question = item.question.replace('"', "\"\"");
        let answer = item.answer.replace('"', "\"\"");
        let created_at = item.created_at.replace('"', "\"\"");

        csv.push_str(&format!(
            "{},\"{}\",\"{}\",\"{}\"\n",
            item.id, question, answer, created_at
        ));
    }

    Ok(csv)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            get_history,
            submit_question,
            delete_history_item,
            clear_history,
            export_history_csv,
            save_api_key,
            get_api_key,
            clear_api_key
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}