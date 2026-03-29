# backend/main.py
# ─────────────────────────────────────────────
# FastAPI Application — updated with voice support
#
# New endpoints added:
#   POST /voice/transcribe  — audio → text (ASR)
#   POST /voice/speak       — text → audio (TTS)
#
# Existing endpoints kept:
#   WS   /ws/chat           — text chat (same as before)
#   GET  /health            — health check
#   POST /reset/{id}        — reset session
# ─────────────────────────────────────────────

import uuid
import json
import base64
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from conversation import handle_turn
from session import clear_session, get_session_count
from llm import stream_response
from asr import transcribe_audio
from tts import text_to_speech, clean_text_for_speech

# ── APP SETUP ─────────────────────────────────
app = FastAPI(title="University Academic Advisor AI — Voice Edition")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── HEALTH CHECK ──────────────────────────────
@app.get("/health")
async def health():
    return {
        "status": "ok",
        "active_sessions": get_session_count(),
        "voice": "enabled"
    }


# ── WEBSOCKET TEXT CHAT ───────────────────────
# Same as before — text chat still works
# ─────────────────────────────────────────────
@app.websocket("/ws/chat")
async def websocket_chat(websocket: WebSocket):
    await websocket.accept()
    session_id = str(uuid.uuid4())

    try:
        while True:
            data = await websocket.receive_text()

            try:
                payload = json.loads(data)
                user_message = payload.get("message", "").strip()
            except json.JSONDecodeError:
                await websocket.send_text(json.dumps({
                    "type": "error",
                    "content": "Invalid message format."
                }))
                continue

            if not user_message:
                continue

            # Signal frontend: response starting
            await websocket.send_text(json.dumps({
                "type": "start"
            }))

            # Stream tokens from conversation manager
            full_reply = ""
            async for token in handle_turn(
                session_id=session_id,
                user_message=user_message,
                llm_stream_fn=stream_response
            ):
                # Skip conversation ended signal
                if token == "__CONVERSATION_ENDED__":
                    await websocket.send_text(json.dumps({
                        "type": "token",
                        "content": token
                    }))
                    continue

                full_reply += token
                await websocket.send_text(json.dumps({
                    "type": "token",
                    "content": token
                }))

            # Signal frontend: response complete
            await websocket.send_text(json.dumps({
                "type": "end"
            }))

    except WebSocketDisconnect:
        print(f"Session {session_id} disconnected.")


# ── VOICE WEBSOCKET ───────────────────────────
# New endpoint for voice chat
# Handles full pipeline:
# audio → ASR → LLM → TTS → audio
# ─────────────────────────────────────────────
@app.websocket("/ws/voice")
async def websocket_voice(websocket: WebSocket):
    await websocket.accept()
    session_id = str(uuid.uuid4())

    print(f"Voice session started: {session_id}")

    try:
        while True:
            # ── Receive audio bytes from browser ──
            # Browser sends raw audio as binary
            audio_bytes = await websocket.receive_bytes()

            # ── STEP 1: ASR — audio → text ──
            await websocket.send_text(json.dumps({
                "type": "status",
                "content": "Transcribing..."
            }))

            user_text = transcribe_audio(audio_bytes)

            if not user_text:
                await websocket.send_text(json.dumps({
                    "type": "error",
                    "content": "Could not understand audio. Please try again."
                }))
                continue

            # Send transcription to frontend
            # So user can see what was heard
            await websocket.send_text(json.dumps({
                "type": "transcription",
                "content": user_text
            }))

            # ── STEP 2: LLM — text → response ──
            await websocket.send_text(json.dumps({
                "type": "status",
                "content": "Thinking..."
            }))

            # Collect full LLM response
            # (we need complete text before TTS)
            full_reply = ""
            async for token in handle_turn(
                session_id=session_id,
                user_message=user_text,
                llm_stream_fn=stream_response
            ):
                if token == "__CONVERSATION_ENDED__":
                    await websocket.send_text(json.dumps({
                        "type": "token",
                        "content": token
                    }))
                    continue

                full_reply += token

                # Stream text tokens to frontend
                # So user sees text while audio generates
                await websocket.send_text(json.dumps({
                    "type": "token",
                    "content": token
                }))

            # ── STEP 3: TTS — response → audio ──
            await websocket.send_text(json.dumps({
                "type": "status",
                "content": "Speaking..."
            }))

            # Clean text before TTS
            clean_reply = clean_text_for_speech(full_reply)

            # Generate audio
            audio_response = text_to_speech(clean_reply)

            if audio_response:
                # Send audio as base64 encoded string
                # WHY BASE64: WebSocket text frames can't
                # carry raw binary reliably across all browsers
                audio_b64 = base64.b64encode(audio_response).decode("utf-8")

                await websocket.send_text(json.dumps({
                    "type": "audio",
                    "content": audio_b64
                }))

            # Signal complete
            await websocket.send_text(json.dumps({
                "type": "end"
            }))

    except WebSocketDisconnect:
        print(f"Voice session {session_id} disconnected.")


# ── ASR ONLY ENDPOINT ─────────────────────────
# Transcribes audio without going through LLM
# Useful for testing ASR independently
# ─────────────────────────────────────────────
@app.post("/voice/transcribe")
async def transcribe(file: UploadFile = File(...)):
    """
    Accepts audio file upload.
    Returns transcribed text.
    Use in Postman to test ASR independently.
    """
    audio_bytes = await file.read()
    text = transcribe_audio(audio_bytes)
    return {"transcription": text}


# ── TTS ONLY ENDPOINT ─────────────────────────
# Converts text to audio without going through LLM
# Useful for testing TTS independently
# ─────────────────────────────────────────────
@app.post("/voice/speak")
async def speak(payload: dict):
    """
    Accepts text input.
    Returns WAV audio file.
    Use in Postman to test TTS independently.
    """
    text = payload.get("text", "")
    if not text:
        return {"error": "No text provided"}

    clean = clean_text_for_speech(text)
    audio_bytes = text_to_speech(clean)

    # Return as audio file download
    return Response(
        content=audio_bytes,
        media_type="audio/wav",
        headers={"Content-Disposition": "attachment; filename=response.wav"}
    )


# ── RESET SESSION ─────────────────────────────
@app.post("/reset/{session_id}")
async def reset_session(session_id: str):
    clear_session(session_id)
    return {"status": "session cleared", "session_id": session_id}
