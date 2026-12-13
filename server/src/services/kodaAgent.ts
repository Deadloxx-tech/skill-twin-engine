import { env } from '../config/env.js';
import { IChallenge } from '../models/Challenge.js';
import { InterviewTrack } from '../models/InterviewSession.js';

export type KodaMode = 'hint' | 'explain_error' | 'complexity' | 'chat';

async function callGemini(prompt: string): Promise<string | null> {
  if (!env.GEMINI_API_KEY) return null;

  const models = ['gemini-2.0-flash', 'gemini-1.5-flash'];
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text.trim();
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function askKodaChallengeAssistant(params: {
  challenge: IChallenge;
  code: string;
  language: string;
  mode: KodaMode;
  userMessage?: string;
  lastError?: string;
}): Promise<{ reply: string; provider: 'gemini' | 'koda-local' }> {
  const { challenge, code, language, mode, userMessage, lastError } = params;

  const systemPrompt = `You are Koda, a concise, Socratic senior engineering mentor inside Skill-Twin Arena.
Challenge: ${challenge.title} (${challenge.domain.toUpperCase()} - ${challenge.difficulty})
Problem Summary: ${challenge.shortDescription}
Language: ${language}
User Mode: ${mode}
Last Execution Output/Error: ${lastError || 'None'}
User Question: ${userMessage || 'Help me move forward without giving away the full solution.'}

Current Code:
\`\`\`${language}
${code.slice(0, 4000)}
\`\`\`

Rules:
- Be clear, encouraging, and under 140 words.
- Give progressive hints or pinpoint bugs without dumping the full copy-paste solution unless asked to explain complexity.`;

  const aiReply = await callGemini(systemPrompt);
  if (aiReply) {
    return { reply: aiReply, provider: 'gemini' };
  }

  // Smart deterministic mentor fallback when GEMINI_API_KEY is not set
  if (mode === 'explain_error' && lastError) {
    if (challenge.domain === 'sql') {
      return {
        provider: 'koda-local',
        reply: `Look closely at "${lastError}". Check three SQL fundamentals:\n1. Verify exact column and table names from the Schema tab.\n2. If using aggregates (COUNT, SUM, AVG), ensure non-aggregated columns appear in GROUP BY.\n3. Confirm ORDER BY and tie-breakers match the problem statement.`,
      };
    }
    return {
      provider: 'koda-local',
      reply: `Your run reported: "${lastError}". Make sure your entry function is named \`solve(...)\`, handles empty or single-element edge cases, and returns JSON-serializable output matching the sample return type.`,
    };
  }

  if (mode === 'complexity') {
    const hasNestedLoop = (code.match(/\bfor\b|\bwhile\b/g) || []).length >= 2;
    return {
      provider: 'koda-local',
      reply:
        challenge.domain === 'sql'
          ? 'In SQL, avoid correlated subqueries inside SELECT when a JOIN or indexed WHERE clause works—this reduces scan cost from O(N²) to O(N log N).'
          : hasNestedLoop
            ? 'Your draft appears to use nested iteration (potentially O(N²) time). Check whether a Hash Map or Set can track seen values in O(N) time and O(N) space.'
            : 'Single-pass structures typically achieve O(N) time. Double-check space overhead and worst-case sorting steps (O(N log N)).',
    };
  }

  const firstHint = challenge.hints[0] || `Break "${challenge.title}" into smaller steps and test with the simplest sample input first.`;
  return {
    provider: 'koda-local',
    reply: userMessage
      ? `Koda Tip for ${challenge.title}: ${firstHint} Walk through your logic line-by-line on the sample case to verify edge behavior.`
      : `Hint: ${firstHint}`,
  };
}

export function getInterviewOpeningPrompt(track: InterviewTrack, targetRole: string): string {
  switch (track) {
    case 'technical-screen':
      return `Welcome to your 30-minute Technical Screen for ${targetRole}. I'm Koda. Let's start with fundamentals: explain how HTTP/HTTPS, RESTful status codes, and stateless JWT authentication work together when scaling an API to 50,000 users.`;
    case 'coding':
      return `Welcome to your Coding Interview for ${targetRole}. I'm Koda. Describe how you would design an algorithm to find the top K most frequent skills from a stream of 1 million job postings, including time and space complexity trade-offs.`;
    case 'system-design':
      return `Welcome to your System Design session for ${targetRole}. I'm Koda. Walk me through how you would architect a real-time job market pulse & notification service supporting 50,000 concurrent users (ingestion, caching, WebSockets, and database indexing).`;
    case 'ai-fluency':
      return `Welcome to your AI Fluency evaluation for ${targetRole}. I'm Koda. Suppose an LLM-based resume parser hallucinates skills or suffers high latency—how do you combine deterministic extraction, caching, and structured output validation to make it production-safe?`;
  }
}

export async function generateInterviewFollowUp(params: {
  track: InterviewTrack;
  targetRole: string;
  history: Array<{ role: 'interviewer' | 'candidate'; content: string }>;
  candidateAnswer: string;
  finish?: boolean;
}): Promise<{
  reply: string;
  rubric?: { clarity: number; technicalDepth: number; problemSolving: number };
  overallScore?: number;
}> {
  const { track, targetRole, history, candidateAnswer, finish } = params;

  const prompt = finish
    ? `You are Koda, evaluating a ${track} mock interview for ${targetRole}.
Transcript:
${history.map((m) => `${m.role}: ${m.content}`).join('\n')}
candidate: ${candidateAnswer}

Give a concise final evaluation (max 120 words) highlighting 2 strengths and 1 concrete area to improve.`
    : `You are Koda, conducting a ${track} mock interview for ${targetRole}.
Last candidate answer: "${candidateAnswer}"
Respond concisely (under 90 words): acknowledge one specific point they made and ask a sharper follow-up question probing edge cases, trade-offs, or metrics.`;

  const aiReply = await callGemini(prompt);

  if (finish) {
    const wordCount = history.reduce((acc, m) => acc + (m.role === 'candidate' ? m.content.split(/\s+/).length : 0), 0) + candidateAnswer.split(/\s+/).length;
    const base = Math.min(92, Math.max(58, 52 + Math.round(wordCount / 6)));
    const rubric = {
      clarity: Math.min(95, base + 3),
      technicalDepth: base,
      problemSolving: Math.min(95, base - 2),
    };
    const overallScore = Math.round((rubric.clarity + rubric.technicalDepth + rubric.problemSolving) / 3);
    return {
      reply:
        aiReply ||
        `Strong effort on this ${track} session. Your explanations covered core mechanics clearly; to push from ${overallScore}% to 90%+, quantify concrete bottlenecks (latency, memory, indexes) and proactively mention failure modes.`,
      rubric,
      overallScore,
    };
  }

  return {
    reply:
      aiReply ||
      'Good breakdown. Let us go deeper: what happens if traffic spikes 10x or a downstream dependency slows down—how would your design prevent cascading failures while keeping latency predictable?',
  };
}
