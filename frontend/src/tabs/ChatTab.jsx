import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";

const GREETING = {
  role: "assistant",
  content:
    "Hello! I am your AURA AI security assistant. Paste any message, email, or call transcript here, and I will analyze it for scam signals, phishing links, and urgency vectors.",
};

/** Tab 5: AI security assistant chat. */
export default function ChatTab({ aiConfigured }) {
  const [messages, setMessages] = useState([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const nextMessages = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setError("");
    try {
      const res = await api.chat(nextMessages);
      setMessages([...nextMessages, { role: "assistant", content: res.reply, engine: res.engine }]);
    } catch (err) {
      setError(err.message);
      setMessages(nextMessages);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-surface border border-custom rounded-xl p-5 flex flex-col h-[560px]">
      <div className="border-b border-custom pb-3 mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-bold text-base text-main">AURA AI Threat Analysis Chat</h2>
          <p className="text-xs text-sub">
            Ask about suspicious messages, verify scams, or review security advice.
          </p>
        </div>
        <span
          className={`text-xs font-bold px-2 py-0.5 rounded ${
            aiConfigured ? "bg-violet-500/20 text-violet-accent" : "bg-sky-500/20 text-sky-300"
          }`}
        >
          {aiConfigured ? "AI Assistant Online" : "Offline Heuristic Mode"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 pr-2 text-xs">
        {messages.map((m, i) => (
          <div key={i} className="flex gap-2 items-start">
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[0.65rem] shrink-0 ${
                m.role === "user"
                  ? "bg-sky-500/20 text-sky-300"
                  : "bg-violet-500/20 text-violet-accent"
              }`}
            >
              {m.role === "user" ? "You" : "AI"}
            </div>
            <div className="bg-sidebar border border-custom p-3 rounded-lg max-w-[85%] text-main leading-relaxed whitespace-pre-wrap">
              {m.content}
              {m.engine && (
                <div className="text-[0.65rem] text-sub mt-1.5">engine: {m.engine}</div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex gap-2 items-start">
            <div className="w-6 h-6 rounded-full bg-violet-500/20 text-violet-accent flex items-center justify-center font-bold text-[0.65rem] shrink-0">
              AI
            </div>
            <div className="bg-sidebar border border-custom p-3 rounded-lg text-sub italic">
              Analyzing...
            </div>
          </div>
        )}
        {error && <p className="text-rose-400 font-semibold">{error}</p>}
        <div ref={bottomRef} />
      </div>

      <div className="flex gap-2 pt-3 border-t border-custom mt-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask AURA AI or paste a message to analyze..."
          className="flex-1 bg-sidebar border border-custom text-main text-xs rounded-lg p-2.5 focus:outline-none focus:border-violet-accent"
        />
        <button onClick={send} disabled={loading} className="brand-btn-primary px-4 py-2 rounded-lg text-xs font-bold">
          Send
        </button>
      </div>
    </div>
  );
}
