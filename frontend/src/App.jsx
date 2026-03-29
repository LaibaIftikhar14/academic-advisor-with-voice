// src/App.jsx
import { useEffect, useRef, useState } from "react";
import { useWebSocket } from "./hooks/useWebSocket";
import { useVoice } from "./hooks/useVoice";
import ChatBubble from "./components/ChatBubble";
import ChatInput from "./components/ChatInput";
import TypingIndicator from "./components/TypingIndicator";

export default function App() {
  const {
    messages, isTyping, isEnded,
    connect, sendMessage, resetChat,
    setMessages
  } = useWebSocket();

  const bottomRef   = useRef(null);
  const [voiceStatus, setVoiceStatus] = useState("");

  // Voice hook — handles mic + audio playback
  const {
    isRecording, isProcessing, isPlaying,
    connectVoiceWS, startRecording, stopRecording
  } = useVoice({
    // When AI hears something — add as user message
    onTranscription: (text) => {
      setMessages(prev => [...prev, {
        role: "user",
        content: `🎤 ${text}`
      }]);
    },

    // Stream AI text response
    onToken: (token) => {
      if (token === "__CONVERSATION_ENDED__") return;
      setMessages(prev => {
        const updated = [...prev];
        if (updated[updated.length - 1]?.role === "assistant") {
          updated[updated.length - 1] = {
            role: "assistant",
            content: updated[updated.length - 1].content + token
          };
        } else {
          updated.push({ role: "assistant", content: token });
        }
        return updated;
      });
    },

    onEnd: () => setVoiceStatus(""),
    onStatus: (s) => setVoiceStatus(s)
  });

  useEffect(() => { connect(); connectVoiceWS(); }, [connect, connectVoiceWS]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  return (
    <div style={{
      display: "flex",
      height: "100vh",
      background: "#212121",
      fontFamily: "'Inter', ui-sans-serif, sans-serif",
      color: "#ececec",
      overflow: "hidden"
    }}>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #3f3f3f; border-radius: 4px; }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .msg-appear { animation: fadeUp 0.2s ease forwards; }
        .sidebar-btn {
          display: flex; align-items: center; gap: 10px;
          background: transparent; border: none;
          color: #ececec; padding: 8px 12px;
          border-radius: 8px; font-size: 14px;
          cursor: pointer; transition: background 0.15s;
          font-family: 'Inter', sans-serif; width: 100%;
          text-align: left;
        }
        .sidebar-btn:hover { background: #2f2f2f; }
        .suggestion-btn {
          background: #2f2f2f; border: 1px solid #3f3f3f;
          color: #ececec; padding: 12px 14px;
          border-radius: 12px; font-size: 13px;
          cursor: pointer; transition: all 0.15s;
          font-family: 'Inter', sans-serif;
          text-align: left; line-height: 1.5; width: 100%;
        }
        .suggestion-btn:hover { background: #383838; border-color: #555; }
        .start-btn {
          background: #ececec; border: none; color: #212121;
          padding: 10px 24px; border-radius: 8px;
          font-size: 14px; font-weight: 500; cursor: pointer;
          font-family: 'Inter', sans-serif; transition: background 0.15s;
        }
        .start-btn:hover { background: #fff; }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
      `}</style>

      {/* ── SIDEBAR ── */}
      <aside style={{
        width: 256, background: "#171717",
        display: "flex", flexDirection: "column",
        padding: "8px", flexShrink: 0,
      }}>
        <button className="sidebar-btn" onClick={resetChat}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New chat
        </button>
        <div style={{ flex: 1 }} />
        <div style={{ borderTop: "1px solid #2f2f2f", paddingTop: 8, marginTop: 8 }}>
          <button className="sidebar-btn">
            <div style={{
              width: 28, height: 28, borderRadius: "50%",
              background: "#7c5cfc", display: "flex",
              alignItems: "center", justifyContent: "center",
              fontSize: 12, flexShrink: 0
            }}>U</div>
            Student
          </button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <div style={{
        flex: 1, display: "flex",
        flexDirection: "column", overflow: "hidden",
        background: "#212121"
      }}>

        {/* Voice status bar */}
        {voiceStatus && (
          <div style={{
            background: "#2f2f2f",
            padding: "8px 24px",
            fontSize: 12, color: "#19c37d",
            fontFamily: "'Inter', sans-serif",
            animation: "pulse 1.5s infinite",
            textAlign: "center"
          }}>
            {voiceStatus}
          </div>
        )}

        {/* Messages */}
        <main style={{
          flex: 1, overflowY: "auto",
          display: "flex", flexDirection: "column"
        }}>

          {/* Empty state */}
          {messages.length === 0 && !isTyping && (
            <div style={{
              flex: 1, display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              gap: 28, padding: "0 24px",
              animation: "fadeUp 0.35s ease forwards"
            }}>
              <h1 style={{
                fontSize: 28, fontWeight: 600,
                color: "#ececec", fontFamily: "'Inter', sans-serif",
                letterSpacing: "-0.3px"
              }}>
                What can I help with?
              </h1>

              {/* Voice hint */}
              <p style={{ color: "#555", fontSize: 13 }}>
                💬 Type a message or 🎤 hold the mic to speak
              </p>

              <div style={{
                display: "grid", gridTemplateColumns: "1fr 1fr",
                gap: 8, maxWidth: 520, width: "100%"
              }}>
                {[
                  { icon: "📅", title: "Plan my semester",   sub: "Course selection & scheduling" },
                  { icon: "📚", title: "Exam preparation",   sub: "I have 3 exams next week" },
                  { icon: "🧠", title: "Study techniques",   sub: "Best methods for retention" },
                  { icon: "⏰", title: "Time management",    sub: "Balance workload & deadlines" },
                ].map((s) => (
                  <button key={s.title} className="suggestion-btn"
                    onClick={() => sendMessage(s.title)}>
                    <span style={{ fontSize: 18, display: "block", marginBottom: 6 }}>{s.icon}</span>
                    <span style={{ fontWeight: 500, display: "block", marginBottom: 2 }}>{s.title}</span>
                    <span style={{ color: "#8e8ea0", fontSize: 12 }}>{s.sub}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          {messages.map((msg, idx) => (
            <div key={idx} className="msg-appear">
              <ChatBubble message={msg} />
            </div>
          ))}

          {/* Typing indicator */}
          {isTyping && messages[messages.length - 1]?.role !== "assistant" && (
            <TypingIndicator />
          )}

          {/* Session ended */}
          {isEnded && (
            <div style={{
              display: "flex", flexDirection: "column",
              alignItems: "center", padding: "48px 20px",
              gap: 16, animation: "fadeUp 0.3s ease forwards"
            }}>
              <div style={{
                width: 52, height: 52, borderRadius: "50%",
                background: "#19c37d", display: "flex",
                alignItems: "center", justifyContent: "center", fontSize: 22
              }}>✅</div>
              <div style={{
                fontSize: 18, fontWeight: 600,
                color: "#ececec", fontFamily: "'Inter', sans-serif"
              }}>Session Complete</div>
              <p style={{
                color: "#8e8ea0", fontSize: 14,
                textAlign: "center", maxWidth: 300, lineHeight: 1.6
              }}>
                Best of luck with your studies! Come back anytime.
              </p>
              <button className="start-btn" onClick={resetChat}>
                Start new chat
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </main>

        {/* Input */}
        {!isEnded && (
          <div style={{
            padding: "12px 24px 20px",
            maxWidth: 740, width: "100%",
            alignSelf: "center", boxSizing: "border-box"
          }}>
            <ChatInput
              onSend={sendMessage}
              disabled={isTyping}
              isRecording={isRecording}
              isProcessing={isProcessing}
              isPlaying={isPlaying}
              onVoiceStart={startRecording}
              onVoiceStop={stopRecording}
            />
            <p style={{
              textAlign: "center", fontSize: 11,
              color: "#4a4a4a", marginTop: 10,
              fontFamily: "'Inter', sans-serif"
            }}>
              AcadAI can make mistakes. Verify important academic decisions.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}