/**
 * LLM Integration Module
 * Conforms strictly to PRD Section 3.5 (FR-20, FR-21, FR-22, FR-23) and Section 6.
 */

export interface PreVisitAnalysis {
  urgency_level: 'LOW' | 'MEDIUM' | 'HIGH';
  chief_complaint: string;
  suggested_questions: string[];
  raw_response?: string;
  source: 'LLM_CLAUDE' | 'LLM_OPENAI' | 'LLM_GEMINI' | 'FALLBACK_HEURISTIC';
}

export interface PostVisitSummary {
  summary: string;
  explanation: string;
  medication_schedule: string;
  follow_up_steps: string;
  raw_response?: string;
  source: 'LLM_CLAUDE' | 'LLM_OPENAI' | 'LLM_GEMINI' | 'FALLBACK_HEURISTIC';
}

/**
 * Heuristic fallback for pre-visit symptom analysis
 */
function generatePreVisitFallback(symptoms: string): PreVisitAnalysis {
  const lower = symptoms.toLowerCase();
  
  // Urgency detection heuristics
  let urgency: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
  if (
    lower.includes('chest pain') ||
    lower.includes('shortness of breath') ||
    lower.includes('difficulty breathing') ||
    lower.includes('severe bleeding') ||
    lower.includes('unconscious') ||
    lower.includes('stroke') ||
    lower.includes('head trauma') ||
    lower.includes('high fever') ||
    lower.includes('acute')
  ) {
    urgency = 'HIGH';
  } else if (
    lower.includes('fever') ||
    lower.includes('vomiting') ||
    lower.includes('dizziness') ||
    lower.includes('persistent pain') ||
    lower.includes('infection') ||
    lower.includes('migraine') ||
    lower.includes('rash')
  ) {
    urgency = 'MEDIUM';
  }

  // Chief complaint summary
  const firstSentence = symptoms.split(/[.\n]/)[0].trim();
  const chiefComplaint = firstSentence.length > 5 ? firstSentence : symptoms.slice(0, 100);

  return {
    urgency_level: urgency,
    chief_complaint: chiefComplaint || 'Patient-reported general health consultation',
    suggested_questions: [
      'When did these symptoms first begin, and how have they progressed over time?',
      'Are you currently taking any prescription medications or over-the-counter remedies for this?',
      'Have you experienced any related triggers, previous episodes, or underlying health conditions?',
    ],
    raw_response: `Urgency Level: ${urgency}\nChief Complaint: ${chiefComplaint}`,
    source: 'FALLBACK_HEURISTIC',
  };
}

/**
 * Heuristic fallback for post-visit clinical summary
 */
function generatePostVisitFallback(notes: string, prescription?: string): PostVisitSummary {
  return {
    summary: 'Summary unavailable — please review notes directly',
    explanation: notes || 'Clinical consultation completed. Please review provider instructions.',
    medication_schedule: prescription
      ? `Prescription provided: ${prescription}. Follow dosage instructions carefully.`
      : 'No ongoing prescription medications recorded for this visit.',
    follow_up_steps: 'Contact clinic if symptoms persist or worsen. Schedule a follow-up if advised by your physician.',
    raw_response: notes,
    source: 'FALLBACK_HEURISTIC',
  };
}

/**
 * Pre-visit symptom analysis
 * Exact PRD prompt: "Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>"
 */
export async function analyzePreVisitSymptoms(symptoms: string): Promise<PreVisitAnalysis> {
  if (!symptoms || symptoms.trim().length === 0) {
    return generatePreVisitFallback('General checkup request');
  }

  const prompt = `Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: ${symptoms}

Please respond strictly in JSON format with the following keys:
{
  "urgency_level": "Low" | "Medium" | "High",
  "chief_complaint": "brief 1-2 sentence summary of core complaint",
  "suggested_questions": ["Question 1?", "Question 2?", "Question 3?"]
}`;

  try {
    // 1. Try Claude API (Anthropic) if ANTHROPIC_API_KEY is configured
    if (process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.startsWith('sk-ant')) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          max_tokens: 500,
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const text = data.content?.[0]?.text || '';
        const parsed = parsePreVisitResponse(text);
        if (parsed) return { ...parsed, source: 'LLM_CLAUDE' };
      }
    }

    // 2. Try OpenAI API if OPENAI_API_KEY is configured
    if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.startsWith('sk-')) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.2,
          response_format: { type: 'json_object' },
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || '';
        const parsed = parsePreVisitResponse(text);
        if (parsed) return { ...parsed, source: 'LLM_OPENAI' };
      }
    }

    // 3. Try Google Gemini API if GEMINI_API_KEY is configured
    if (process.env.GEMINI_API_KEY) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          }
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = parsePreVisitResponse(text);
        if (parsed) return { ...parsed, source: 'LLM_GEMINI' };
      }
    }
  } catch (error) {
    console.warn('[LLM] External API failed or timed out. Gracefully falling back:', error);
  }

  // Graceful Fallback (FR-23)
  return generatePreVisitFallback(symptoms);
}

/**
 * Post-visit clinical summary
 * Exact PRD prompt: "Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: <notes>"
 */
export async function generatePostVisitSummary(
  notes: string,
  prescriptionJson?: string
): Promise<PostVisitSummary> {
  if (!notes || notes.trim().length === 0) {
    return generatePostVisitFallback('Routine follow-up consultation completed.', prescriptionJson);
  }

  const prompt = `Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: ${notes}
${prescriptionJson ? `\nPrescription details: ${prescriptionJson}` : ''}

Please respond strictly in JSON format with the following keys:
{
  "summary": "Clear, jargon-free summary for the patient explaining diagnosis and care plan in plain language",
  "explanation": "Detailed plain-English explanation of the doctor's findings and rationale",
  "medication_schedule": "Clear bullet points or schedule for when and how to take prescribed medications",
  "follow_up_steps": "Actionable next steps, warning signs to watch for, and follow-up timeline"
}`;

  try {
    // 1. Try Claude API (Anthropic)
    if (process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.startsWith('sk-ant')) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          max_tokens: 800,
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const text = data.content?.[0]?.text || '';
        const parsed = parsePostVisitResponse(text);
        if (parsed) return { ...parsed, source: 'LLM_CLAUDE' };
      }
    }

    // 2. Try OpenAI API
    if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.startsWith('sk-')) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.3,
          response_format: { type: 'json_object' },
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || '';
        const parsed = parsePostVisitResponse(text);
        if (parsed) return { ...parsed, source: 'LLM_OPENAI' };
      }
    }

    // 3. Try Google Gemini API
    if (process.env.GEMINI_API_KEY) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          }
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = parsePostVisitResponse(text);
        if (parsed) return { ...parsed, source: 'LLM_GEMINI' };
      }
    }
  } catch (error) {
    console.warn('[LLM] External API failed or timed out. Gracefully falling back:', error);
  }

  // Graceful Fallback (FR-23)
  return generatePostVisitFallback(notes, prescriptionJson);
}

function parsePreVisitResponse(text: string): PreVisitAnalysis | null {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const json = JSON.parse(jsonMatch[0]);

    let urgency: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
    const urgencyRaw = String(json.urgency_level || '').toUpperCase();
    if (urgencyRaw.includes('HIGH')) urgency = 'HIGH';
    else if (urgencyRaw.includes('MED')) urgency = 'MEDIUM';

    return {
      urgency_level: urgency,
      chief_complaint: json.chief_complaint || 'Consultation request',
      suggested_questions: Array.isArray(json.suggested_questions)
        ? json.suggested_questions.slice(0, 3)
        : [],
      raw_response: text,
      source: 'LLM_CLAUDE',
    };
  } catch {
    return null;
  }
}

function parsePostVisitResponse(text: string): PostVisitSummary | null {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const json = JSON.parse(jsonMatch[0]);

    return {
      summary: json.summary || json.explanation || 'Patient summary generated',
      explanation: json.explanation || '',
      medication_schedule: json.medication_schedule || 'Follow doctor prescription instructions',
      follow_up_steps: json.follow_up_steps || 'Contact clinic if needed',
      raw_response: text,
      source: 'LLM_CLAUDE',
    };
  } catch {
    return null;
  }
}
