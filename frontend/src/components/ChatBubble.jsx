// src/components/ChatBubble.jsx

export default function ChatBubble({ message }) {
  const isUser = message.role === "user";

  return (
    <div style={{
      padding: "20px 24px",
      background: isUser ? "transparent" : "transparent",
      width: "100%",
    }}>
      <div style={{
        maxWidth: 680,
        margin: "0 auto",
        display: "flex",
        gap: 16,
        alignItems: "flex-start"
      }}>

        {/* Avatar */}
        <div style={{
          width: 30, height: 30,
          borderRadius: "50%",
          flexShrink: 0,
          background: isUser ? "#7c5cfc" : "#19c37d",
          display: "flex", alignItems: "center",
          justifyContent: "center",
          fontSize: 13, color: "#fff",
          fontWeight: 600,
          fontFamily: "'Inter', sans-serif",
          marginTop: 2
        }}>
          {isUser ? "U" : "🎓"}
        </div>

        {/* Name + Content */}
        <div style={{ flex: 1 }}>
          <div style={{
            fontSize: 13,
            fontWeight: 600,
            color: "#ececec",
            marginBottom: 6,
            fontFamily: "'Inter', sans-serif"
          }}>
            {isUser ? "You" : "AcadAI"}
          </div>
          <div style={{
            fontSize: 15,
            lineHeight: 1.75,
            color: "#d1d1d1",
            fontFamily: "'Inter', sans-serif",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word"
          }}>
            {message.content}
          </div>
        </div>
      </div>
    </div>
  );
}