// src/components/ChatInput.jsx
import { useState } from "react";
import VoiceButton from "./VoiceButton";

export default function ChatInput({
  onSend,
  disabled,
  isRecording,
  isProcessing,
  isPlaying,
  onVoiceStart,
  onVoiceStop
}) {
  const [text, setText] = useState("");

  const handleSend = () => {
    if (!text.trim() || disabled) return;
    onSend(text.trim());
    setText("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div style={{
      display: "flex",
      alignItems: "flex-end",
      gap: 8,
      background: "#2f2f2f",
      borderRadius: 14,
      border: "1px solid #3f3f3f",
      padding: "10px 12px 10px 18px",
    }}>
      <textarea
        rows={1}
        placeholder="Message AcadAI... or hold 🎤 to speak"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          e.target.style.height = "auto";
          e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px";
        }}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        style={{
          flex: 1,
          background: "transparent",
          border: "none",
          outline: "none",
          color: "#ececec",
          fontSize: 15,
          fontFamily: "'Inter', sans-serif",
          resize: "none",
          lineHeight: 1.6,
          paddingTop: 2,
          minHeight: 26,
          maxHeight: 160,
          overflowY: "auto"
        }}
      />

      {/* Voice button */}
      <VoiceButton
        isRecording={isRecording}
        isProcessing={isProcessing}
        isPlaying={isPlaying}
        onStart={onVoiceStart}
        onStop={onVoiceStop}
      />

      {/* Send button */}
      <button
        onClick={handleSend}
        disabled={disabled || !text.trim()}
        style={{
          width: 34, height: 34,
          borderRadius: 8,
          border: "none",
          cursor: disabled || !text.trim() ? "not-allowed" : "pointer",
          background: disabled || !text.trim() ? "#444" : "#ececec",
          color: disabled || !text.trim() ? "#666" : "#212121",
          display: "flex", alignItems: "center",
          justifyContent: "center",
          fontSize: 16, flexShrink: 0,
          transition: "all 0.15s"
        }}
      >
        ↑
      </button>
    </div>
  );
}