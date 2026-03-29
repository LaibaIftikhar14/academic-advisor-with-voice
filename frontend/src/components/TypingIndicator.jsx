// src/components/TypingIndicator.jsx

export default function TypingIndicator() {
  return (
    <div style={{
      padding: "20px 24px",
      width: "100%"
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
          width: 30, height: 30, borderRadius: "50%",
          background: "#19c37d", flexShrink: 0,
          display: "flex", alignItems: "center",
          justifyContent: "center", fontSize: 13
        }}>🎓</div>

        <div style={{ flex: 1 }}>
          <div style={{
            fontSize: 13, fontWeight: 600,
            color: "#ececec", marginBottom: 10,
            fontFamily: "'Inter', sans-serif"
          }}>AcadAI</div>

          {/* Dots */}
          <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
            <style>{`
              @keyframes dotBounce {
                0%, 80%, 100% { transform: translateY(0);    opacity: 0.3; }
                40%            { transform: translateY(-5px); opacity: 1;   }
              }
            `}</style>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{
                width: 7, height: 7, borderRadius: "50%",
                background: "#8e8ea0",
                animation: "dotBounce 1.2s ease-in-out infinite",
                animationDelay: `${i * 0.18}s`
              }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}