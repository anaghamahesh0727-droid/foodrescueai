import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ListingsMap } from "@/components/MapPicker";
import { formatDistanceToNow } from "date-fns";
import { haversineKm } from "@/lib/distance";
import { toast } from "sonner";

type Listing = {
  id: string;
  food_type: string;
  description: string | null;
  quantity_servings: number;
  expires_at: string;
  pickup_address: string;
  latitude: number;
  longitude: number;
  status: "available" | "claimed" | "picked_up" | "expired";
  ai_recommended_ngo_id: string | null;
  ai_reasoning: string | null;
  provider_id: string;
  claimed_by: string | null;
};

export const Route = createFileRoute("/listings")({
  head: () => ({
    meta: [
      { title: "Live food listings — FoodRescue AI" },
      { name: "description", content: "Browse available surplus food near you. Real-time updates, AI-matched recommendations." },
      { property: "og:title", content: "Live food listings — FoodRescue AI" },
      { property: "og:description", content: "Real-time surplus food near you, ready for rescue." },
    ],
  }),
  component: ListingsPage,
});

function ListingsPage() {
  const { user, profile } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("food_listings")
        .select("*")
        .eq("status", "available")
        .gt("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: true });
      setListings((data ?? []) as Listing[]);
    };
    load();
    const ch = supabase
      .channel("listings-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "food_listings" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const sorted = useMemo(() => {
    if (!profile?.latitude || !profile?.longitude) return listings;
    return [...listings].sort((a, b) =>
      haversineKm(profile.latitude!, profile.longitude!, a.latitude, a.longitude) -
      haversineKm(profile.latitude!, profile.longitude!, b.latitude, b.longitude)
    );
  }, [listings, profile]);

  const claim = async (id: string) => {
    if (!user) { toast.error("Sign in as an NGO to claim"); return; }
    if (profile?.role !== "ngo") { toast.error("Only NGO accounts can claim food"); return; }
    const { error } = await supabase
      .from("food_listings")
      .update({ status: "claimed", claimed_by: user.id, claimed_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "available");
    if (error) toast.error(error.message);
    else toast.success("Claimed! Coordinate pickup with the provider.");
  };

  const points = sorted.map((l) => ({
    id: l.id, lat: l.latitude, lng: l.longitude,
    title: l.food_type, subtitle: `${l.quantity_servings} servings`
  }));

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="flex items-end justify-between flex-wrap gap-4 mb-8">
        <div>
          <h1 className="font-display text-4xl font-bold">Live food listings</h1>
          <p className="text-muted-foreground mt-1">{sorted.length} available · sorted by distance from you</p>
        </div>
        <Badge variant="secondary" className="gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Real-time</Badge>
      </div>

      {sorted.length > 0 && (
        <div className="mb-8">
          <ListingsMap points={points} />
        </div>
      )}

      {sorted.length === 0 ? (
        <Card className="p-12 text-center text-muted-foreground">
          No available listings right now. Check back soon.
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {sorted.map((l) => {
            const dist = profile?.latitude && profile?.longitude
              ? haversineKm(profile.latitude, profile.longitude, l.latitude, l.longitude)
              : null;
            const isAiPick = profile?.role === "ngo" && l.ai_recommended_ngo_id === user?.id;
            return (
              <Card key={l.id} className={`p-5 ${isAiPick ? "ring-2 ring-accent" : ""}`}>
                {isAiPick && (
                  <Badge className="mb-2 bg-accent text-accent-foreground hover:bg-accent">⭐ AI recommended for you</Badge>
                )}
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <h3 className="font-display text-xl font-semibold">{l.food_type}</h3>
                  <span className="text-xs text-muted-foreground">
                    expires {formatDistanceToNow(new Date(l.expires_at), { addSuffix: true })}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {l.quantity_servings} servings · {l.pickup_address}
                  {dist != null && <> · <span className="font-medium text-foreground">{dist.toFixed(1)} km away</span></>}
                </p>
                {l.description && <p className="text-sm mt-2">{l.description}</p>}
                {l.ai_reasoning && isAiPick && (
                  <p className="text-xs italic mt-3 p-3 rounded-md bg-secondary/40 border border-border/60">{l.ai_reasoning}</p>
                )}
                <div className="mt-4 flex gap-2">
                  <Button onClick={() => claim(l.id)} disabled={!user || profile?.role !== "ngo"}>
                    {profile?.role === "ngo" ? "Claim this food" : user ? "NGOs only" : "Sign in to claim"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
