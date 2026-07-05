import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Missing authorization" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { examName, targetDate, dailyHours } = await req.json();
    if (!examName || typeof examName !== "string") {
      return new Response(JSON.stringify({ error: "examName required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    // Input validation / prompt-injection hardening
    const sanitize = (s: string, max: number) =>
      s.replace(/[\r\n]+/g, " ").replace(/[`]/g, "").replace(/#{2,}|-{3,}/g, " ").trim().slice(0, max);
    const safeExamName = sanitize(examName, 100);
    if (safeExamName.length < 2) {
      return new Response(JSON.stringify({ error: "examName invalid" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    let safeTargetDate: string | null = null;
    if (targetDate != null) {
      if (typeof targetDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return new Response(JSON.stringify({ error: "targetDate must be YYYY-MM-DD" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      safeTargetDate = targetDate;
    }
    let safeDailyHours = 6;
    if (dailyHours != null) {
      const n = Number(dailyHours);
      if (!Number.isFinite(n) || n < 1 || n > 18) {
        return new Response(JSON.stringify({ error: "dailyHours must be 1-18" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      safeDailyHours = Math.round(n);
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          { role: "system", content: "You are an elite exam-prep coach. Build a complete, accurate, prioritized syllabus for any competitive exam. Cover ALL major subjects. Each subject must list its real chapters in study order. Use exact official names. Always respond via the tool." },
          { role: "user", content: `Build the full syllabus for "${safeExamName}". Target date: ${safeTargetDate || "unspecified"}. Daily hours: ${safeDailyHours}. Return 3-7 subjects, each with 6-15 ordered chapters, prioritized for high-yield first.` },
        ],
        tools: [{
          type: "function",
          function: {
            name: "return_syllabus",
            description: "Return the structured syllabus",
            parameters: {
              type: "object",
              properties: {
                subjects: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      subjectName: { type: "string" },
                      chapters: { type: "array", items: { type: "string" } },
                    },
                    required: ["subjectName", "chapters"],
                  },
                },
              },
              required: ["subjects"],
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "return_syllabus" } },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("AI gateway error:", response.status, text);
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited, try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "Credits exhausted." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ error: "AI service error, please try again." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No tool call returned");
    const args = JSON.parse(toolCall.function.arguments);
    return new Response(JSON.stringify(args), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    console.error("generate-competitive-syllabus error:", e);
    return new Response(JSON.stringify({ error: "Unexpected server error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});