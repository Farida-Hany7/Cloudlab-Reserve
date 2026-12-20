import { useState } from 'react';
import { Bot, Send, Wrench, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

export default function AgentPage({ pushToast }) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([]);

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          discoveredTools: data.discoveredTools || [],
          toolCalls: data.toolCalls || [],
        },
      ]);
    } catch (err) {
      pushToast?.('error', err.message);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Error: ${err.message}`,
          isError: true,
          discoveredTools: [],
          toolCalls: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700">
            <Bot size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">AI Lab Assistant</h2>
            <p className="text-sm text-slate-500">
              Powered by MCP runtime tool discovery and multi-step tool calling
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {[
            'Find available equipment and list my reservations',
            'Search for available oscilloscope and book it tomorrow from 10:00 to 12:00 UTC',
            'Show my pending reservations',
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setInput(prompt)}
              className="text-xs px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 min-h-[380px] max-h-[540px] overflow-y-auto space-y-4">
        {messages.length === 0 && (
          <div className="h-72 flex flex-col items-center justify-center text-slate-400 text-sm text-center">
            <Bot size={36} className="mb-2 opacity-50" />
            <p>Ask the assistant to search equipment, check your bookings, or create/cancel a reservation.</p>
          </div>
        )}

        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-emerald-600 text-white'
                  : m.isError
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-slate-100 text-slate-800'
              }`}
            >
              {m.text}
            </div>

            {m.discoveredTools && m.discoveredTools.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                <Wrench size={13} />
                <span>Discovered MCP tools:</span>
                {m.discoveredTools.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-mono"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}

            {m.toolCalls && m.toolCalls.length > 0 && (
              <div className="mt-2 w-full max-w-[85%] space-y-2">
                {m.toolCalls.map((tc, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-800">
                        {i + 1}. {tc.tool}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                          tc.isError
                            ? 'bg-red-100 text-red-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {tc.isError ? <AlertCircle size={12} /> : <CheckCircle2 size={12} />}
                        {tc.isError ? 'Error' : 'OK'}
                      </span>
                    </div>
                    <div className="font-mono text-slate-600 bg-white border border-slate-200 rounded p-2 overflow-x-auto">
                      Args: {JSON.stringify(tc.args)}
                    </div>
                    <div className="font-mono text-slate-600 bg-white border border-slate-200 rounded p-2 max-h-28 overflow-auto whitespace-pre-wrap">
                      {tc.resultPreview}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 size={16} className="animate-spin text-emerald-600" />
            <span>Running MCP tool-calling loop...</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask the AI agent to perform a task..."
          disabled={loading}
          className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium text-sm px-5 py-3 rounded-xl transition-colors"
        >
          <Send size={16} />
          Send
        </button>
      </form>
    </div>
  );
}