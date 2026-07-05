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
    const totalMarks = Math.min(Math.max(Number(marks) || 25, 25), 100);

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
            content: `You are an expert education question paper generator with PhD-level subject expertise. ABSOLUTE RULES:\n1. Every question and model answer MUST be 100% factually correct and textbook-verified.\n2. Model answers must be comprehensive, accurate, and appropriate for the question type and mark allocation.\n3. For calculations: solve step-by-step and verify the final answer before including.\n4. For definitions/facts: ensure they match established textbook content exactly.\n5. NEVER include incorrect or partially correct model answers.\n6. Always respond using the provided tool.`,
          },
          {
            role: "user",
            content: `Generate a question paper for:\n- Class: ${safeClass}\n- Subject: ${safeSubject}\n- Chapter(s): ${safeChapter}\n- Total Marks: ${totalMarks}\n- Difficulty: ${safeDifficulty}\n\nCreate a mix of question types:\n1. Very Short Answer (1-2 marks each) - about 20% of total marks\n2. Short Answer (2-3 marks each) - about 30% of total marks\n3. Long Answer (5 marks each) - about 30% of total marks\n4. Case-Based Questions (4-5 marks each, with sub-parts) - about 20% of total marks\n\nEach question MUST have a correct, verified model answer. Ensure total marks add up to exactly ${totalMarks}.\n\nBEFORE RETURNING: Verify every model answer is factually correct and complete.`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_question_paper",
              description: "Return the generated question paper",
              parameters: {
                type: "object",
                properties: {
                  title: { type: "string", description: "Title of the question paper" },
                  totalMarks: { type: "integer" },
                  sections: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        sectionName: { type: "string", description: "e.g. Section A - Very Short Answer" },
                        sectionType: { type: "string", enum: ["very_short", "short", "long", "case_based"] },
                        questions: {
                          type: "array",
                          items: {
                            type: "object",
                            properties: {
                              questionNumber: { type: "integer" },
                              question: { type: "string" },
                              marks: { type: "integer" },
                              modelAnswer: { type: "string" },
                              subParts: {
                                type: "array",
                                items: {
                                  type: "object",
                                  properties: {
                                    part: { type: "string" },
                                    question: { type: "string" },
                                    marks: { type: "integer" },
                                    modelAnswer: { type: "string" },
                                  },
                                  required: ["part", "question", "marks", "modelAnswer"],
                                  additionalProperties: false,
                                },
                              },
                            },
                            required: ["questionNumber", "question", "marks", "modelAnswer"],
                            additionalProperties: false,
                          },
                        },
                      },
                      required: ["sectionName", "sectionType", "questions"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["title", "totalMarks", "sections"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_question_paper" } },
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
      return new Response(JSON.stringify({ error: "No question paper generated" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const paperData = JSON.parse(toolCall.function.arguments);
    return new Response(JSON.stringify(paperData), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("generate-question-paper error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
