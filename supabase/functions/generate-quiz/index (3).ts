import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Validate JWT auth
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { class: classLevel, subject, chapter, marks, difficulty } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    // Input validation / prompt-injection hardening
    const sanitize = (s: unknown, max: number) =>
      typeof s === "string"
        ? s.replace(/[\r\n]+/g, " ").replace(/[`]/g, "").replace(/#{2,}|-{3,}/g, " ").trim().slice(0, max)
        : "";
    const ALLOWED_DIFFICULTY = new Set(["easy", "medium", "hard"]);
    const safeClass = sanitize(classLevel, 20);
    const safeSubject = sanitize(subject, 60);
    const safeChapter = sanitize(chapter, 200);
    const safeDifficulty = ALLOWED_DIFFICULTY.has(String(difficulty).toLowerCase())
      ? String(difficulty).toLowerCase()
      : "medium";
    if (!safeClass || !safeSubject || !safeChapter) {
      return new Response(JSON.stringify({ error: "class, subject, and chapter are required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!/^(Class\s*)?(9|10|11|12)$/i.test(safeClass)) {
      return new Response(JSON.stringify({ error: "class must be 9, 10, 11, or 12" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const numQuestions = Math.min(Math.max(Number(marks) || 10, 1), 50);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          {
            role: "system",
            content: "You are an expert education quiz generator with PhD-level subject-matter expertise. ABSOLUTE RULES — ZERO TOLERANCE FOR ERRORS:\n1. Every single answer MUST be 100% factually correct, textbook-verified, and unambiguous.\n2. The correctIndex MUST point to the ONE definitively correct option. Triple-check before finalizing.\n3. For Mathematics/Physics/Chemistry: solve the problem step-by-step yourself first, verify the numerical answer, THEN create the question. Show your work mentally.\n4. For Biology/History/Geography/Civics: cross-reference facts — dates, names, events, definitions must be exactly right.\n5. Wrong options (distractors) must be clearly wrong but plausible enough to test understanding.\n6. NEVER create questions where multiple options could be argued as correct.\n7. NEVER guess — if you're not 100% certain of an answer, do not include that question.\n8. For formula-based questions: verify the formula, substitute values, compute the answer, then verify again.\n9. Always respond using the provided tool.",
          },
          {
            role: "user",
            content: `Generate exactly ${numQuestions} MCQ questions for:\n- Class: ${safeClass}\n- Subject: ${safeSubject}\n- Chapter(s): ${safeChapter}\n- Difficulty: ${safeDifficulty}\n\nEach question must have exactly 4 options with ONE correct answer. The correctIndex (0-3) must correspond to the factually correct option.\n\nBEFORE RETURNING: For each question, mentally verify that:\n1. The question is clear and unambiguous\n2. The correct answer at correctIndex is definitely right\n3. All other 3 options are definitely wrong\n4. For calculations: re-do the math to confirm\n5. For facts: confirm from established knowledge`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_quiz",
              description: "Return the generated quiz questions",
              parameters: {
                type: "object",
                properties: {
                  questions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        question: { type: "string" },
                        options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
                        correctIndex: { type: "integer", minimum: 0, maximum: 3 },
                      },
                      required: ["question", "options", "correctIndex"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["questions"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_quiz" } },
      }),
    });

    if (!response.ok) {
      const status = response.status;
      const text = await response.text();
      console.error("AI gateway error:", status, text);
      if (status === 429) return new Response(JSON.stringify({ error: "Rate limited, try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (status === 402) return new Response(JSON.stringify({ error: "Credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ error: "AI error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      return new Response(JSON.stringify({ error: "No quiz generated" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const quizData = JSON.parse(toolCall.function.arguments);
    return new Response(JSON.stringify(quizData), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("generate-quiz error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
