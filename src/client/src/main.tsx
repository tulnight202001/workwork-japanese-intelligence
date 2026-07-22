import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { AiResult } from "../../shared/schemas";
import type { Mode, QueryEnvelope } from "../../shared/types";
import "./styles.css";

type HistoryItem = {
  id: string;
  query: string;
  mode: Mode | "sentence";
  result: QueryEnvelope<AiResult>;
  createdAt: string;
  favorite: boolean;
};

const storageKey = "workwork-japanese-history-v1";

function App() {
  const isTeacherPath = location.pathname.startsWith("/teacher");
  return isTeacherPath ? <TeacherApp /> : <StudentApp />;
}

function StudentApp() {
  const [mode, setMode] = useState<Mode | "sentence">("word");
  const [query, setQuery] = useState("");
  const [context, setContext] = useState("");
  const [result, setResult] = useState<QueryEnvelope<AiResult> | null>(null);
  const [history, setHistory] = useLocalHistory();
  const [showFavorites, setShowFavorites] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [controller, setController] = useState<AbortController | null>(null);

  async function submit(extraContext = context) {
    const text = query.trim();
    if (!text || loading) return;
    setLoading(true);
    setError("");
    setResult(null);
    const aborter = new AbortController();
    setController(aborter);
    try {
      const response = await fetch("/api/query", {
        method: "POST",
        signal: aborter.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode, query: text, context: extraContext || undefined })
      });
      const data = await response.json() as QueryEnvelope<AiResult> | { error: string };
      if (!response.ok) throw new Error("error" in data ? data.error : "查詢暫時失敗。");
      const envelope = data as QueryEnvelope<AiResult>;
      setResult(envelope);
      setHistory((items) => [{
        id: crypto.randomUUID(),
        query: text,
        mode,
        result: envelope,
        createdAt: new Date().toISOString(),
        favorite: false
      }, ...items].slice(0, 60));
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError((err as Error).message || "查詢暫時失敗。");
    } finally {
      setLoading(false);
      setController(null);
    }
  }

  const visibleHistory = history.filter((item) => !showFavorites || item.favorite);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-mark">日</div>
        <div>
          <h1>WORKWORK AI 日本語智庫</h1>
          <p>提供學習提示，不直接提供完整翻譯或作文答案。</p>
        </div>
      </header>

      <main className="layout">
        <section className="workspace" aria-label="查詢">
          <Segmented mode={mode} setMode={setMode} />
          <label className="input-label" htmlFor="query">查詢內容</label>
          <textarea
            id="query"
            value={query}
            onChange={(event) => setQuery(event.target.value.slice(0, 700))}
            placeholder={mode === "word" ? "輸入日文單字、詞組，或中文詞語" : "輸入中文句子或日文句子"}
            rows={4}
          />
          {result?.lowConfidence && (
            <div className="context-box">
              <label className="input-label" htmlFor="context">加入上下文重新查詢</label>
              <textarea id="context" value={context} onChange={(event) => setContext(event.target.value.slice(0, 900))} rows={3} placeholder="貼上完整句子或前後文" />
            </div>
          )}
          <div className="actions">
            <button className="primary" onClick={() => submit()} disabled={loading || !query.trim()}>
              {loading ? "查詢中..." : "查詢"}
            </button>
            {loading && <button className="secondary" onClick={() => controller?.abort()}>取消</button>}
            {result?.lowConfidence && <button className="secondary" onClick={() => submit(context)}>用上下文查詢</button>}
          </div>
          {loading && <p className="status">正在整理學習提示，AI 回應較慢時可能需要幾秒鐘。</p>}
          {error && <p className="error">{error}</p>}
          {result && <ResultView envelope={result} onSpeak={speakJapanese} teacher={false} />}
        </section>

        <aside className="history" aria-label="查詢紀錄">
          <div className="history-head">
            <h2>查詢紀錄</h2>
            <button className="icon-text" onClick={() => setShowFavorites((value) => !value)}>{showFavorites ? "全部" : "收藏"}</button>
          </div>
          {visibleHistory.length === 0 ? <p className="muted">尚無紀錄</p> : visibleHistory.map((item) => (
            <button className="history-item" key={item.id} onClick={() => { setQuery(item.query); setMode(item.mode); setResult(item.result); }}>
              <span>{item.query}</span>
              <small>{modeLabel(item.result.mode)}</small>
              <span className="history-actions">
                <span onClick={(event) => { event.stopPropagation(); toggleFavorite(item.id, setHistory); }}>{item.favorite ? "★" : "☆"}</span>
                <span onClick={(event) => { event.stopPropagation(); setHistory((items) => items.filter((row) => row.id !== item.id)); }}>刪除</span>
              </span>
            </button>
          ))}
        </aside>
      </main>
    </div>
  );
}

function TeacherApp() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Mode | "sentence">("word");
  const [result, setResult] = useState<QueryEnvelope<AiResult> | null>(null);
  const [message, setMessage] = useState("");
  const [patch, setPatch] = useState({
    specifiedReading: "",
    specifiedChineseMeaning: "",
    specifiedJapaneseDefinition: "",
    usageNote: "",
    grammarNote: "",
    similarWordNote: "",
    exampleDirection: "",
    forbiddenPhrases: "",
    teacherNote: ""
  });

  useEffect(() => {
    fetch("/api/teacher/me")
      .then((res) => res.json() as Promise<{ authenticated?: boolean }>)
      .then((data) => setAuthenticated(Boolean(data.authenticated)))
      .catch(() => undefined);
  }, []);

  async function login() {
    setMessage("");
    const response = await fetch("/api/teacher/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password })
    });
    const data = await response.json() as { error?: string };
    if (!response.ok) return setMessage(data.error ?? "登入失敗。");
    setAuthenticated(true);
    setPassword("");
  }

  async function teacherQuery() {
    setMessage("");
    const response = await fetch("/api/query", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode, query, bypassCache: true })
    });
    const data = await response.json() as QueryEnvelope<AiResult> | { error?: string };
    if (!response.ok) return setMessage("error" in data ? data.error ?? "查詢失敗。" : "查詢失敗。");
    setResult(data as QueryEnvelope<AiResult>);
  }

  async function saveCorrection() {
    if (!result) return;
    setMessage("");
    const response = await fetch("/api/teacher/correction", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: true, queryTerm: query, type: result.mode, ...patch })
    });
    const data = await response.json() as { error?: string };
    setMessage(response.ok ? "已儲存到 D1，並寫入 Google Sheet。" : data.error ?? "儲存失敗。");
  }

  async function verifyAnswer(verified: boolean) {
    if (!result) return;
    const response = await fetch("/api/teacher/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: result.mode, query, result: result.result, verified })
    });
    const data = await response.json() as { error?: string };
    setMessage(response.ok ? (verified ? "已標記為 YUME 已確認。" : "已取消確認。") : data.error ?? "操作失敗。");
  }

  async function syncNow() {
    const response = await fetch("/api/teacher/sync", { method: "POST" });
    const data = await response.json() as { error?: string; count?: number };
    setMessage(response.ok ? `同步完成：${data.count ?? 0} 筆。` : data.error ?? "同步失敗。");
  }

  if (!authenticated) {
    return (
      <div className="teacher-login">
        <h1>WORKWORK AI 日本語智庫</h1>
        <p>教師管理模式</p>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="教師密碼" />
        <button className="primary" onClick={login}>登入</button>
        {message && <p className="error">{message}</p>}
      </div>
    );
  }

  return (
    <div className="shell">
      <header className="topbar teacher">
        <div>
          <h1>教師管理</h1>
          <p>測試答案、修正欄位、確認答案與同步試算表。</p>
        </div>
        <button className="secondary" onClick={syncNow}>立即同步</button>
      </header>
      <main className="layout teacher-layout">
        <section className="workspace">
          <Segmented mode={mode} setMode={setMode} />
          <textarea value={query} onChange={(event) => setQuery(event.target.value)} rows={3} placeholder="輸入要測試的查詢" />
          <button className="primary" onClick={teacherQuery} disabled={!query.trim()}>測試答案</button>
          {message && <p className={message.includes("失敗") ? "error" : "status"}>{message}</p>}
          {result && <ResultView envelope={result} onSpeak={speakJapanese} teacher />}
        </section>
        <aside className="editor">
          <h2>修正此結果</h2>
          {Object.entries(patch).map(([key, value]) => (
            <label key={key}>
              <span>{fieldLabel(key)}</span>
              <textarea value={value} rows={key === "teacherNote" ? 4 : 2} onChange={(event) => setPatch((old) => ({ ...old, [key]: event.target.value }))} />
            </label>
          ))}
          <button className="primary" onClick={saveCorrection} disabled={!result}>儲存修正</button>
          <button className="secondary" onClick={() => verifyAnswer(true)} disabled={!result}>標記為 YUME 已確認</button>
          <button className="secondary" onClick={() => verifyAnswer(false)} disabled={!result}>取消確認</button>
        </aside>
      </main>
    </div>
  );
}

function ResultView({ envelope, onSpeak, teacher }: { envelope: QueryEnvelope<AiResult>; onSpeak: (text: string) => void; teacher: boolean }) {
  const result = envelope.result;
  return (
    <article className="result">
      <div className="result-meta">
        <span>{modeLabel(envelope.mode)}</span>
        {envelope.teacherVerified && <span>教師確認</span>}
        {envelope.lowConfidence && <span>需要更多上下文</span>}
      </div>
      {envelope.lowConfidence && (
        <div className="notice">
          這個詞或句子可能有不只一種讀音或用法。請貼上完整句子或前後文，以便判斷此處的意思。
        </div>
      )}
      {result.type === "word" && <WordResultView result={result} query={envelope.query} onSpeak={onSpeak} />}
      {result.type === "composition" && <CompositionView result={result} />}
      {result.type === "reading" && <ReadingView result={result} />}
      {teacher && <details><summary>教師檢視資料來源</summary><pre>{JSON.stringify({ source: envelope.source, confidence: envelope.confidence }, null, 2)}</pre></details>}
    </article>
  );
}

function WordResultView({ result, query, onSpeak }: { result: Extract<AiResult, { type: "word" }>; query: string; onSpeak: (text: string) => void }) {
  const showChineseMeanings = shouldShowChineseMeanings(result, query);
  const transitivityText = formatTransitivity(result.transitivity);

  return (
    <>
      <div className="word-head">
        <div>
          <h2 lang="ja">{result.term}</h2>
          {result.reading && <p lang="ja" className="reading">{result.reading}</p>}
          {result.partOfSpeech && <span className="pill">{result.partOfSpeech}</span>}
        </div>
        <button className="speak" onClick={() => onSpeak(result.term)} aria-label="播放日文">▶</button>
      </div>
      {showChineseMeanings && <Section title="中文意思"><ul>{result.chineseMeanings.map((item) => <li key={item}>{item}</li>)}</ul></Section>}
      {result.japaneseDefinition && <Section title="日文定義"><p lang="ja">{result.japaneseDefinition}</p></Section>}
      <OptionalList title="使用方式" items={result.usage} />
      <OptionalList title="常見搭配" items={result.commonCollocations} />
      <OptionalList title="語體差異" items={result.registerNotes} />
      {transitivityText && <Section title="自動詞／他動詞"><p>{transitivityText}</p></Section>}
      {result.similarWords.length > 0 && <Section title="相似詞差異">{result.similarWords.map((item) => <p key={item.word}><b lang="ja">{item.word}</b>：{item.difference}</p>)}</Section>}
      {result.confusingWords.length > 0 && <Section title="易混淆詞">{result.confusingWords.map((item) => <p key={item.word}><b lang="ja">{item.word}</b>：{item.caution}</p>)}</Section>}
      <OptionalList title="常見誤用" items={result.commonMistakes} />
      <OptionalList title="使用限制" items={result.limitations} />
      <Section title="例句">
        <ol className="examples">{result.examples.map((item) => <li key={item} lang="ja"><span>{item}</span><button onClick={() => onSpeak(item)} aria-label="播放例句">▶</button></li>)}</ol>
      </Section>
    </>
  );
}

function shouldShowChineseMeanings(result: Extract<AiResult, { type: "word" }>, query: string) {
  if (!result.chineseMeanings.length) return false;
  const normalizedQuery = query.normalize("NFKC").trim().replace(/\s+/g, "").toLowerCase();
  const normalizedTerm = result.term.normalize("NFKC").trim().replace(/\s+/g, "").toLowerCase();
  const hasKana = /[\u3040-\u30ff]/.test(query);
  const hasCjk = /[\u3400-\u4dbf\u4e00-\u9fff]/.test(query);
  const hasLatin = /[A-Za-z]/.test(query);
  const looksLikeChineseLookup = hasCjk && !hasKana && !hasLatin && normalizedTerm !== normalizedQuery;
  return !looksLikeChineseLookup;
}

function formatTransitivity(transitivity: Extract<AiResult, { type: "word" }>["transitivity"]) {
  if (!transitivity || transitivity.kind === "not_applicable") return "";
  const base: Record<string, string> = {
    transitive: "他動詞：表示人對某個對象做動作。句子裡常會看到對象後面接「を」。",
    intransitive: "自動詞：描述主語自己的動作、變化或狀態，不直接把動作加在某個對象上。",
    both: "可作自動詞，也可作他動詞；要看句子裡是否有被動作影響的對象。"
  };
  const parts = [base[transitivity.kind] ?? ""];
  if (transitivity.counterpart) parts.push(`對應詞：${transitivity.counterpart}`);
  if (transitivity.note && !["transitive", "intransitive", "both", "not_applicable"].includes(transitivity.note.trim())) {
    parts.push(transitivity.note);
  }
  return parts.filter(Boolean).join(" ");
}

function CompositionView({ result }: { result: Extract<AiResult, { type: "composition" }> }) {
  return (
    <>
      <GuideKeywords items={result.keywords.map((item) => ({ word: item.word, kana: item.kana, meaning: item.meaning }))} />
      <PatternList title="建議文法" items={result.grammar.map((item) => [item.pattern, item.hint])} />
      <PatternList title="助詞提示" items={result.particles.map((item) => [item.particle, item.functionHint])} />
      <OptionalList title="時態提示" items={result.tenseHints} />
      <OptionalList title="語序骨架" items={result.structureSkeletons} />
      <OptionalList title="語氣與場合" items={result.toneAndContext} />
      <OptionalList title="自然度提醒" items={result.naturalnessNotes} />
      <OptionalList title="容易犯錯的地方" items={result.commonPitfalls} />
      <Section title="老師建議"><p>{result.teacherAdvice}</p></Section>
    </>
  );
}

function ReadingView({ result }: { result: Extract<AiResult, { type: "reading" }> }) {
  return (
    <>
      <GuideKeywords items={result.keywords.map((item) => ({ word: item.word, kana: item.kana, meaning: item.meaningInContext }))} />
      <PatternList title="文法結構" items={result.grammarStructures.map((item) => [item.pattern, item.role])} />
      <PatternList title="助詞功能" items={result.particleFunctions.map((item) => [item.particle, item.functionHint])} />
      <OptionalList title="修飾關係" items={result.modifiers} />
      <OptionalList title="子句切分" items={result.clauseBreakdown} />
      <OptionalList title="省略成分提示" items={result.omittedElementHints} />
      <OptionalList title="主語或受詞判斷方向" items={result.subjectObjectHints} />
      <OptionalList title="句子拆解順序" items={result.readingOrder} />
      <OptionalList title="理解提示" items={result.comprehensionHints} />
      <OptionalList title="容易誤判的地方" items={result.commonMisreadings} />
      <Section title="老師建議"><p>{result.teacherAdvice}</p></Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="result-section"><h3>{title}</h3>{children}</section>;
}

function OptionalList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return <Section title={title}><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul></Section>;
}

function PatternList({ title, items }: { title: string; items: string[][] }) {
  if (!items.length) return null;
  return <Section title={title}>{items.map(([head, body]) => <p key={head}><b>{head}</b>：{body}</p>)}</Section>;
}

function GuideKeywords({ items }: { items: Array<{ word: string; kana?: string; meaning: string }> }) {
  return <Section title="關鍵單字"><div className="keyword-grid">{items.map((item) => <div className="keyword" key={`${item.word}-${item.meaning}`}><b lang="ja">{item.word}</b>{item.kana && <small lang="ja">{item.kana}</small>}<span>{item.meaning}</span></div>)}</div></Section>;
}

function Segmented({ mode, setMode }: { mode: Mode | "sentence"; setMode: (mode: Mode | "sentence") => void }) {
  return (
    <div className="segmented" role="tablist">
      {(["word", "sentence"] as const).map((value) => (
        <button key={value} className={mode === value ? "active" : ""} onClick={() => setMode(value)}>{value === "word" ? "單字查詢" : "句子引導"}</button>
      ))}
    </div>
  );
}

function useLocalHistory(): [HistoryItem[], React.Dispatch<React.SetStateAction<HistoryItem[]>>] {
  const [items, setItems] = useState<HistoryItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? "[]") as HistoryItem[];
    } catch {
      return [];
    }
  });
  useEffect(() => localStorage.setItem(storageKey, JSON.stringify(items)), [items]);
  return [items, setItems];
}

function toggleFavorite(id: string, setHistory: React.Dispatch<React.SetStateAction<HistoryItem[]>>) {
  setHistory((items) => items.map((item) => item.id === id ? { ...item, favorite: !item.favorite } : item));
}

function speakJapanese(text: string) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ja-JP";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function modeLabel(mode: Mode) {
  return mode === "word" ? "單字查詢" : mode === "composition" ? "中文作文引導" : "日文讀解引導";
}

function fieldLabel(key: string) {
  const labels: Record<string, string> = {
    specifiedReading: "指定讀音",
    specifiedChineseMeaning: "指定中文意思",
    specifiedJapaneseDefinition: "指定日文定義",
    usageNote: "使用提醒",
    grammarNote: "文法補充",
    similarWordNote: "相似詞差異",
    exampleDirection: "例句方向",
    forbiddenPhrases: "禁止出現的說法",
    teacherNote: "備註"
  };
  return labels[key] ?? key;
}

createRoot(document.getElementById("root")!).render(<App />);
