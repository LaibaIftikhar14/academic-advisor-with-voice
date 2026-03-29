// src/components/VoiceButton.jsx
// Mic button — hold to record, release to send

export default function VoiceButton({
  isRecording,
  isProcessing,
  isPlaying,
  onStart,
  onStop
}) {

  // Determine button state
  const getStatus = () => {
    if (isRecording)   return "recording";
    if (isProcessing)  return "processing";
    if (isPlaying)     return "playing";
    return "idle";
  };

  const status = getStatus();

  const colors = {
    idle:       { bg: "#2f2f2f", border: "#3f3f3f", color: "#ececec" },
    recording:  { bg: "#dc2626", border: "#ef4444", color: "#fff"    },
    processing: { bg: "#2f2f2f", border: "#555",    color: "#888"    },
    playing:    { bg: "#19c37d", border: "#19c37d", color: "#fff"    },
  };

  const labels = {
    idle:       "🎤",
    recording:  "⏹",
    processing: "⏳",
    playing:    "🔊",
  };

  const c = colors[status];

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <button
        onMouseDown={onStart}
        onMouseUp={onStop}
        onTouchStart={onStart}
        onTouchEnd={onStop}
        disabled={isProcessing || isPlaying}
        style={{
          width: 40, height: 40,
          borderRadius: 10,
          border: `1px solid ${c.border}`,
          background: c.bg,
          color: c.color,
          fontSize: 18,
          cursor: isProcessing || isPlaying ? "not-allowed" : "pointer",
          transition: "all 0.15s",
          display: "flex", alignItems: "center",
          justifyContent: "center",
          flexShrink: 0
        }}
      >
        {labels[status]}
      </button>
      <span style={{
        fontSize: 9,
        color: "#444",
        fontFamily: "'Inter', sans-serif",
        letterSpacing: "0.3px"
      }}>
        {status === "idle" ? "hold" : status}
      </span>
    </div>
  );
}