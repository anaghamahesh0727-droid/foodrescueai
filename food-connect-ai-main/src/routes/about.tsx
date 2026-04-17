import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — FoodRescue AI" },
      { name: "description", content: "Why FoodRescue AI exists, how it works, and the technology behind smart surplus food redistribution." },
      { property: "og:title", content: "About — FoodRescue AI" },
      { property: "og:description", content: "Solving food waste with location-aware AI matching." },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div className="container mx-auto px-4 py-16 max-w-3xl">
      <h1 className="font-display text-5xl font-bold">About FoodRescue AI</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        The issue isn't food shortage — it's distribution. Every day, restaurants, hostels and PGs throw away meals while people nearby go hungry. FoodRescue AI closes that gap with smart, real-time matching.
      </p>

      <div className="mt-12 space-y-6">
        <Section title="The problem">
          Surplus food has a clock. Without coordination it ends up in landfill within hours, while shelters and community kitchens scramble for resources.
        </Section>
        <Section title="The approach">
          Providers post surplus in seconds. Our AI scores every nearby NGO on three signals — urgency (time to expiry), need (people served vs servings available), and distance — and recommends the best single match. NGOs claim, pickup, and the cycle closes.
        </Section>
        <Section title="The tech">
          Built on Lovable Cloud (realtime database + auth), Lovable AI Gateway (Gemini for ranking), and OpenStreetMap for location intelligence. No external accounts, no server to maintain, fully serverless.
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-6">
      <h2 className="font-display text-2xl font-semibold mb-2">{title}</h2>
      <p className="text-muted-foreground">{children}</p>
    </Card>
  );
}
