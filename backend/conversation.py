# backend/conversation.py
# ─────────────────────────────────────────────
# Conversation Manager — FINAL VERSION
#
# Memory Strategy:
#   - LLM classifies if message is academic
#   - LLM summarizes only relevant facts
#   - Sliding window keeps recent context
#
# Scope Strategy:
#   - LLM decides if topic is academic
#   - No hardcoded keyword lists for scope
#   - Only keywords for ethics/wellbeing/closing
# ─────────────────────────────────────────────
import asyncio
import httpx
from session import get_or_create_session, add_message
from config import MAX_HISTORY_MESSAGES, OLLAMA_URL, MODEL_NAME
from typing import AsyncGenerator


# ── THESE STAY AS KEYWORDS ────────────────────
# WHY: These are safety-critical — too important
# to leave to LLM judgment. Must be instant + reliable.
# ─────────────────────────────────────────────

OFF_TOPIC_KEYWORDS = [
    "write my assignment", "do my homework",
    "write my essay", "complete my project for me",
    "write my code", "give me the answers to"
]

WELLBEING_KEYWORDS = [
    "give up", "can't do this", "want to drop out",
    "feeling hopeless", "hate myself", "i'm a failure",
    "no point", "end it all"
]

CLOSING_KEYWORDS = [
    "bye", "goodbye", "thank you", "thanks", "that's all",
    "thats all", "i'm done", "im done", "no more questions",
    "that's everything", "thats everything", "see you",
    "i'm good now", "im good now", "all done"
]

CLOSING_RESPONSE = (
    "It was great helping you today! "
    "Remember, academic success is a journey — "
    "take it one step at a time. "
    "Best of luck with your studies! "
    "Come back anytime you need guidance. Goodbye!"
)


# ── LLM HELPER ────────────────────────────────
# Sends a single prompt to LLM and gets
# a complete (non-streaming) response back.
# Used for classification + summarization.
# ─────────────────────────────────────────────

async def ask_llm(prompt: str) -> str:
    """
    Sends a prompt to LLM and returns full response.
    Uses stream=False for instant complete response.
    """
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                OLLAMA_URL,
                json={
                    "model": MODEL_NAME,
                    "messages": [
                        {"role": "user", "content": prompt}
                    ],
                    "stream": False
                }
            )
            data = response.json()
            return data.get("message", {}).get("content", "").strip()
    except Exception as e:
        print(f"LLM helper error: {e}")
        return ""


# ── STEP 1: LLM SCOPE CLASSIFIER ─────────────
# Asks the LLM itself: "is this academic?"
#
# WHY LLM INSTEAD OF KEYWORDS:
# Keywords miss context. "I'm stressed" could be
# personal OR academic. LLM understands the difference.
# "What's 2+2?" — keyword check passes it,
# LLM correctly identifies it as non-academic.
# ─────────────────────────────────────────────

SCOPE_CLASSIFIER_PROMPT = """Is this message related to university or academic life?

Message: "{message}"

Academic topics: studying, exams, courses, grades, university, semester, planning, assignments, deadlines, professors, stress about school, career after university.

Non-academic topics: weather, sports, cooking, politics, entertainment, relationships, general knowledge.

Reply with ONE word only: YES or NO"""


async def is_academic(user_message: str) -> bool:
    """
    Uses LLM to classify if message is academic.
    Simplified prompt for small model reliability.
    """
    # Very short messages — always allow through
    if len(user_message.split()) <= 3:
        return True

    prompt = SCOPE_CLASSIFIER_PROMPT.format(message=user_message)
    result = await ask_llm(prompt)
    print(f"Scope check '{user_message}' → '{result}'")

    # If LLM says NO clearly — refuse
    # Everything else — allow through
    if result.strip().upper().startswith("NO"):
        return False
    return True


# ── STEP 2: LLM SUMMARIZER ────────────────────
# After each turn, asks LLM to extract only
# the academically relevant facts.
#
# WHY SUMMARIZE:
# Raw conversation has a lot of noise —
# greetings, filler words, repetition.
# We only want to remember the signal —
# student name, year, problems, advice given.
# ─────────────────────────────────────────────

SUMMARIZATION_PROMPT = """You are an academic memory manager.

Extract ONLY the academically relevant facts from this conversation turn.

Extract if present:
- Student name
- Year or level of study
- Major or field of study
- Specific academic problems mentioned
- Courses or subjects mentioned
- Exam dates or deadlines
- Advice that was given

Ignore:
- Greetings and small talk
- Filler words
- Non-academic content

Student said: "{user_message}"
AI responded: "{ai_response}"

Write ONE short sentence with only the academic facts.
If nothing academic was said, write exactly: NOTHING"""


async def summarize_turn(user_message: str, ai_response: str) -> str:
    """
    Extracts only academically relevant facts
    from one conversation turn.

    Returns summary string or empty string if nothing relevant.
    """
    prompt = SUMMARIZATION_PROMPT.format(
        user_message=user_message,
        ai_response=ai_response[:300]
    )
    summary = await ask_llm(prompt)

    if not summary or "NOTHING" in summary.upper():
        print("Memory: nothing relevant to save")
        return ""

    print(f"Memory saved: {summary}")
    return summary


# ── POLICY CHECKS ─────────────────────────────

def check_policy(user_message: str) -> str | None:
    """
    Keyword-based policy check for safety-critical cases.
    Returns canned response or None if clean.
    """
    msg_lower = user_message.lower()

    for phrase in OFF_TOPIC_KEYWORDS:
        if phrase in msg_lower:
            return (
                "I'm not able to complete academic work for you — "
                "that wouldn't actually help you learn or succeed. "
                "But I'd love to help you break the task down, "
                "build a plan, or talk through the concepts. "
                "Where would you like to start?"
            )

    for phrase in WELLBEING_KEYWORDS:
        if phrase in msg_lower:
            return (
                "I hear you, and what you're feeling is real and valid. "
                "Please know you're not alone in this. "
                "I'd strongly encourage you to reach out to your "
                "university counseling or student support services. "
                "When you're ready, I'm here to help you make a "
                "manageable plan, one small step at a time."
            )

    return None


def check_closing(user_message: str) -> bool:
    """Returns True if user wants to end conversation."""
    msg_lower = user_message.lower()
    return any(phrase in msg_lower for phrase in CLOSING_KEYWORDS)


def trim_history(history: list) -> list:
    """Sliding window memory trim."""
    system_prompt = history[0]
    conversation  = history[1:]
    if len(conversation) > MAX_HISTORY_MESSAGES:
        conversation = conversation[-MAX_HISTORY_MESSAGES:]
    return [system_prompt] + conversation


# ── MAIN ENTRY POINT ──────────────────────────

async def handle_turn(
    session_id: str,
    user_message: str,
    llm_stream_fn
) -> AsyncGenerator[str, None]:
    """
    Full conversation turn pipeline.
    Refused messages are NOT saved to memory.
    This keeps memory clean for academic context.
    """

    # ── STEP 1: Safety policy check
    policy_response = check_policy(user_message)
    if policy_response:
        # Save ethics violations to memory
        add_message(session_id, "user", user_message)
        add_message(session_id, "assistant", policy_response)
        for word in policy_response.split(" "):
            yield word + " "
        return

    # ── STEP 2: Closing check
    if check_closing(user_message):
        add_message(session_id, "user", user_message)
        add_message(session_id, "assistant", CLOSING_RESPONSE)
        for word in CLOSING_RESPONSE.split(" "):
            yield word + " "
        yield "__CONVERSATION_ENDED__"
        return

    # ── STEP 3: LLM Academic scope check
    try:
        academic = await asyncio.wait_for(
            is_academic(user_message),
            timeout=8.0
        )
    except asyncio.TimeoutError:
        print("Scope check timed out — allowing through")
        academic = True

    if not academic:
        refusal = (
            "I'm here specifically to help with academic topics — "
            "things like courses, exams, study strategies, and "
            "university life. I'm not able to help with that topic. "
            "Is there anything academic I can assist you with?"
        )
        # ── KEY FIX: Do NOT save refused messages to memory ──
        # WHY: Saving off-topic refusals pollutes the academic
        # context and confuses the LLM on next turn
        for word in refusal.split(" "):
            yield word + " "
        return  # ← return WITHOUT saving to memory

    # ── STEP 4: Save user message + build history
    # Only academic messages reach this point
    add_message(session_id, "user", user_message)
    raw_history     = get_or_create_session(session_id)
    trimmed_history = trim_history(raw_history)

    # ── STEP 5: Stream LLM response
    full_reply = ""
    async for token in llm_stream_fn(trimmed_history):
        full_reply += token
        yield token

    # ── STEP 6: Summarize + save to memory
    try:
        summary = await asyncio.wait_for(
            summarize_turn(user_message, full_reply),
            timeout=8.0
        )
    except asyncio.TimeoutError:
        print("Summarization timed out — saving full reply")
        summary = ""

    if summary:
        add_message(session_id, "assistant", f"[Memory: {summary}]")
    else:
        add_message(session_id, "assistant", full_reply)
