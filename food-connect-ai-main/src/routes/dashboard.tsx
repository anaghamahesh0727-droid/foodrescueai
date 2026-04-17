import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

type Listing = {
  id: string;
  food_type: string;
  description: string | null;
  quantity_servings: number;
  expires_at: string;
  pickup_address: string;
  status: "available" | "claimed" | "picked_up" | "expired";
  claimed_at: string | null;
  picked_up_at: string | null;
  ai_reasoning: string | null;
  ai_recommended_ngo_id: string | null;
  provider_id: string;
  claimed_by: string | null;
  created_at: string;
};

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — FoodRescue AI" },
      { name: "description", content: "Manage food listings and rescue activity." },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading || !user || !profile) {
    return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
        <div>
          <Badge variant="secondary" className="mb-2 capitalize">{profile.role}</Badge>
          <h1 className="font-display text-4xl font-bold">Hi, {profile.organization_name}</h1>
          <p className="text-muted-foreground mt-1">{profile.address}</p>
        </div>
        {profile.role === "provider" && (
          <Link to="/listings/new"><Button size="lg">+ Post surplus food</Button></Link>
        )}
        {profile.role === "ngo" && (
          <Link to="/listings"><Button size="lg">Browse available food</Button></Link>
        )}
      </div>

      {profile.role === "provider" ? <ProviderView userId={user.id} /> : <NgoView userId={user.id} />}
    </div>
  );
}

function ProviderView({ userId }: { userId: string }) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [stats, setStats] = useState({ total: 0, saved: 0, servings: 0 });

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("food_listings")
        .select("*")
        .eq("provider_id", userId)
        .order("created_at", { ascending: false });
      const items = (data ?? []) as Listing[];
      setListings(items);
      const saved = items.filter((l) => l.status === "picked_up");
      setStats({
        total: items.length,
        saved: saved.length,
        servings: saved.reduce((s, l) => s + l.quantity_servings, 0),
      });
    };
    load();
    const ch = supabase
      .channel("provider-listings")
      .on("postgres_changes", { event: "*", schema: "public", table: "food_listings", filter: `provider_id=eq.${userId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId]);

  return (
    <>
      <div className="grid grid-cols-3 gap-4 mb-8">
        <StatCard label="Listings posted" value={stats.total} />
        <StatCard label="Meals rescued" value={stats.saved} />
        <StatCard label="Servings saved" value={stats.servings} />
      </div>
      <h2 className="font-display text-2xl font-semibold mb-4">Your listings</h2>
      {listings.length === 0 ? (
        <EmptyState text="No listings yet. Post your first surplus food to get an instant AI match." />
      ) : (
        <div className="grid gap-4">
          {listings.map((l) => <ListingCard key={l.id} listing={l} />)}
        </div>
      )}
    </>
  );
}

function NgoView({ userId }: { userId: string }) {
  const [claimed, setClaimed] = useState<Listing[]>([]);
  const [stats, setStats] = useState({ claims: 0, pickedUp: 0, peopleFed: 0 });

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("food_listings")
        .select("*")
        .eq("claimed_by", userId)
        .order("claimed_at", { ascending: false });
      const items = (data ?? []) as Listing[];
      setClaimed(items);
      const done = items.filter((l) => l.status === "picked_up");
      setStats({ claims: items.length, pickedUp: done.length, peopleFed: done.reduce((s, l) => s + l.quantity_servings, 0) });
    };
    load();
    const ch = supabase
      .channel("ngo-claims")
      .on("postgres_changes", { event: "*", schema: "public", table: "food_listings", filter: `claimed_by=eq.${userId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId]);

  const markPickedUp = async (id: string) => {
    const { error } = await supabase
      .from("food_listings")
      .update({ status: "picked_up", picked_up_at: new Date().toISOString() })
      .eq("id", id);
    if (error) toast.error(error.message);
    else toast.success("Marked as picked up. Thank you!");
  };

  return (
    <>
      <div className="grid grid-cols-3 gap-4 mb-8">
        <StatCard label="Total claims" value={stats.claims} />
        <StatCard label="Picked up" value={stats.pickedUp} />
        <StatCard label="People fed" value={stats.peopleFed} />
      </div>
      <h2 className="font-display text-2xl font-semibold mb-4">Your claims</h2>
      {claimed.length === 0 ? (
        <EmptyState text="No claims yet. Browse the listings page to find food near you." />
      ) : (
        <div className="grid gap-4">
          {claimed.map((l) => (
            <ListingCard key={l.id} listing={l} action={
              l.status === "claimed" ? (
                <Button size="sm" onClick={() => markPickedUp(l.id)}>Mark picked up</Button>
              ) : null
            } />
          ))}
        </div>
      )}
    </>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-5">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-display text-3xl font-bold mt-1">{value}</div>
    </Card>
  );
}

function EmptyState({ text }: { text: string }) {
  return <Card className="p-10 text-center text-muted-foreground">{text}</Card>;
}

function ListingCard({ listing, action }: { listing: Listing; action?: React.ReactNode }) {
  const status = listing.status;
  const statusColors: Record<string, string> = {
    available: "bg-success/15 text-success",
    claimed: "bg-warning/15 text-warning-foreground",
    picked_up: "bg-primary/15 text-primary",
    expired: "bg-destructive/15 text-destructive",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusColors[status]}`}>
              {status.replace("_", " ")}
            </span>
            <span className="text-xs text-muted-foreground">
              expires {formatDistanceToNow(new Date(listing.expires_at), { addSuffix: true })}
            </span>
          </div>
          <h3 className="font-display text-lg font-semibold">{listing.food_type} — {listing.quantity_servings} servings</h3>
          <p className="text-sm text-muted-foreground">{listing.pickup_address}</p>
          {listing.description && <p className="text-sm mt-2">{listing.description}</p>}
          {listing.ai_reasoning && (
            <div className="mt-3 p-3 rounded-lg bg-secondary/40 border border-border/60 text-xs">
              <span className="font-semibold text-primary">AI match: </span>
              <span className="italic text-foreground/80">{listing.ai_reasoning}</span>
            </div>
          )}
        </div>
        {action}
      </div>
    </Card>
  );
}
