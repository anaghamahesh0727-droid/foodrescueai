import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FoodRescue AI — Rescue surplus food. Feed your community." },
      { name: "description", content: "Smart AI matches surplus food from restaurants, hostels & PGs with the NGOs who need it most — before it expires." },
      { property: "og:title", content: "FoodRescue AI — Rescue surplus food. Feed your community." },
      { property: "og:description", content: "AI-matched food rescue. Real-time. Location-aware. Zero waste." },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="container mx-auto px-4 pt-16 pb-24 md:pt-28 md:pb-36">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full bg-secondary text-secondary-foreground text-xs font-medium px-3 py-1.5 mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                Live AI matching · OpenStreetMap powered
              </span>
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold leading-[1.05] text-foreground">
                Rescue surplus food.
                <br />
                <span className="text-primary">Feed</span> your community.
              </h1>
              <p className="mt-6 text-lg text-muted-foreground max-w-xl">
                FoodRescue AI connects restaurants, hostels and PGs with nearby NGOs in seconds. Our AI ranks every match by urgency, need, and distance — so food reaches the right people before it expires.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Link to="/auth"><Button size="lg" className="w-full sm:w-auto">Get started — it's free</Button></Link>
                <Link to="/listings"><Button size="lg" variant="outline" className="w-full sm:w-auto">Browse live listings</Button></Link>
              </div>
              <div className="mt-10 flex flex-wrap gap-8 text-sm">
                <Stat label="Smart matching" value="AI-ranked" />
                <Stat label="Updates" value="Real-time" />
                <Stat label="Setup" value="Zero config" />
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative">
                <div className="absolute -inset-4 bg-gradient-to-br from-accent/30 via-moss/20 to-transparent blur-3xl rounded-full" />
                <Card className="relative p-6 shadow-xl border-border/60 bg-card/80 backdrop-blur">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-medium text-muted-foreground">Live AI Match</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-success/15 text-success">Matched in 1.2s</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold">Vegetable Biryani — 40 servings</h3>
                  <p className="text-sm text-muted-foreground">Expires in 90 minutes · Hotel Greenleaf</p>
                  <div className="mt-4 p-4 rounded-lg bg-secondary/60 border border-border/60">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-primary text-primary-foreground grid place-items-center font-display font-bold text-sm">AS</div>
                      <div className="flex-1">
                        <p className="font-semibold text-sm">Asha Shelter</p>
                        <p className="text-xs text-muted-foreground">2.3 km away · serves 50 people daily</p>
                        <p className="mt-2 text-xs italic text-foreground/80">
                          "Closest match with capacity for the full quantity. Tight expiry window favors short-distance pickup."
                        </p>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="container mx-auto px-4 py-20">
        <div className="max-w-2xl mb-12">
          <h2 className="font-display text-4xl font-bold">How it works</h2>
          <p className="mt-3 text-muted-foreground">Four steps from surplus to served.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          <Step n="01" title="Provider posts" body="Restaurant, hostel or PG lists food: type, quantity, expiry, location." />
          <Step n="02" title="AI ranks NGOs" body="Urgency, need-fit, and distance scored — the best NGO is recommended instantly." />
          <Step n="03" title="NGO claims" body="Real-time updates prevent duplicate claims. Status syncs everywhere." />
          <Step n="04" title="Pickup & track" body="Mark picked-up. We tally meals saved and people fed." />
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-20">
        <Card className="p-10 md:p-16 text-center bg-primary text-primary-foreground border-none shadow-xl">
          <h2 className="font-display text-3xl md:text-5xl font-bold">Every meal matters.</h2>
          <p className="mt-4 max-w-xl mx-auto text-primary-foreground/80">
            Join the network reducing food waste, one rescue at a time.
          </p>
          <div className="mt-8">
            <Link to="/auth">
              <Button size="lg" variant="secondary" className="bg-cream text-primary hover:bg-cream/90">
                Create your free account
              </Button>
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="font-display text-2xl font-bold text-foreground">{value}</div>
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <Card className="p-6 hover:shadow-md transition-shadow border-border/60">
      <div className="text-xs font-mono text-accent font-bold mb-3">{n}</div>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </Card>
  );
}
