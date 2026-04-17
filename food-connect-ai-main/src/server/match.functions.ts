import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const InputSchema = z.object({ listingId: z.string().uuid() });

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const matchListing = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;

    if (!SUPABASE_URL || !SERVICE_KEY) {
      return { ok: false, error: "Server misconfigured" as const };
    }

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    const { data: listing, error: lerr } = await admin
      .from("food_listings")
      .select("*")
      .eq("id", data.listingId)
      .single();
    if (lerr || !listing) return { ok: false, error: "Listing not found" as const };

    const { data: ngos } = await admin
      .from("profiles")
      .select("user_id, organization_name, latitude, longitude, people_capacity, address")
      .eq("role", "ngo");

    const candidates = (ngos ?? [])
      .filter((n) => n.latitude != null && n.longitude != null)
      .map((n) => {
        const dist = haversineKm(listing.latitude, listing.longitude, n.latitude!, n.longitude!);
        return {
          user_id: n.user_id,
          organization_name: n.organization_name,
          people_capacity: n.people_capacity ?? 0,
          distance_km: Math.round(dist * 10) / 10,
          address: n.address,
        };
      })
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, 10);

    if (candidates.length === 0) {
      return { ok: true, recommendation: null, reasoning: "No NGOs with location data are registered yet." };
    }

    const minutesLeft = Math.max(0, Math.round((new Date(listing.expires_at).getTime() - Date.now()) / 60000));

    if (!LOVABLE_API_KEY) {
      // Fallback: heuristic scoring
      const scored = candidates
        .map((c) => ({ ...c, score: 1 / (c.distance_km + 1) + Math.min(c.people_capacity, listing.quantity_servings) / 100 }))
        .sort((a, b) => b.score - a.score);
      const top = scored[0];
      const reasoning = `Selected ${top.organization_name} — closest match (${top.distance_km}km) able to serve ${top.people_capacity} people. Food expires in ${minutesLeft} minutes.`;
      await admin.from("food_listings").update({ ai_recommended_ngo_id: top.user_id, ai_reasoning: reasoning }).eq("id", listing.id);
      return { ok: true, recommendation: top, reasoning };
    }

    const systemPrompt = `You match surplus food to NGOs. Pick the single best NGO based on:
1. URGENCY: minutes until expiry (lower = more urgent)
2. NEED: NGO's people capacity vs servings available (closer match preferred, but capacity must be enough or close)
3. DISTANCE: shorter is better (food must arrive before expiry)
Always pick exactly one. Be concise but specific in reasoning.`;

    const userPrompt = `Food listing:
- Type: ${listing.food_type}
- Servings: ${listing.quantity_servings}
- Expires in: ${minutesLeft} minutes
- Pickup: ${listing.pickup_address}

Candidate NGOs (sorted by distance):
${candidates.map((c, i) => `${i + 1}. ${c.organization_name} | capacity: ${c.people_capacity} people | distance: ${c.distance_km} km | id: ${c.user_id}`).join("\n")}

Pick the best NGO.`;

    try {
      const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          tools: [{
            type: "function",
            function: {
              name: "select_ngo",
              description: "Select the best NGO for this food listing.",
              parameters: {
                type: "object",
                properties: {
                  ngo_user_id: { type: "string", description: "The user_id of the chosen NGO" },
                  reasoning: { type: "string", description: "Concise 1-2 sentence justification mentioning urgency, need, and distance." },
                },
                required: ["ngo_user_id", "reasoning"],
                additionalProperties: false,
              },
            },
          }],
          tool_choice: { type: "function", function: { name: "select_ngo" } },
        }),
      });

      if (!resp.ok) {
        if (resp.status === 429) return { ok: false, error: "AI rate limit hit. Try again in a moment." as const };
        if (resp.status === 402) return { ok: false, error: "AI credits exhausted. Add funds in Settings → Workspace → Usage." as const };
        return { ok: false, error: "AI service error" as const };
      }

      const json = await resp.json();
      const toolCall = json.choices?.[0]?.message?.tool_calls?.[0];
      const args = toolCall ? JSON.parse(toolCall.function.arguments) : null;
      if (!args?.ngo_user_id) return { ok: false, error: "AI returned no selection" as const };

      const chosen = candidates.find((c) => c.user_id === args.ngo_user_id) ?? candidates[0];
      const reasoning: string = args.reasoning || "Selected by AI.";

      await admin
        .from("food_listings")
        .update({ ai_recommended_ngo_id: chosen.user_id, ai_reasoning: reasoning })
        .eq("id", listing.id);

      return { ok: true, recommendation: chosen, reasoning };
    } catch (e) {
      console.error("AI matching error:", e);
      return { ok: false, error: "AI request failed" as const };
    }
  });
