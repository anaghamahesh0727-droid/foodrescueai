import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { LocationPicker } from "@/components/MapPicker";
import { matchListing } from "@/server/match.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/listings/new")({
  head: () => ({
    meta: [
      { title: "Post surplus food — FoodRescue AI" },
      { name: "description", content: "List surplus food and get an instant AI-matched NGO." },
    ],
  }),
  component: NewListing,
});

function NewListing() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && (!user || profile?.role !== "provider")) navigate({ to: "/dashboard" });
  }, [loading, user, profile, navigate]);

  const [foodType, setFoodType] = useState("");
  const [description, setDescription] = useState("");
  const [servings, setServings] = useState("");
  const [hours, setHours] = useState("3");
  const [address, setAddress] = useState(profile?.address ?? "");
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(
    profile?.latitude && profile?.longitude ? { lat: profile.latitude, lng: profile.longitude } : null
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile?.address && !address) setAddress(profile.address);
    if (profile?.latitude && profile?.longitude && !loc) setLoc({ lat: profile.latitude, lng: profile.longitude });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !loc) { toast.error("Pick a pickup location"); return; }
    setBusy(true);
    const expiresAt = new Date(Date.now() + Number(hours) * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("food_listings")
      .insert({
        provider_id: user.id,
        food_type: foodType,
        description: description || null,
        quantity_servings: Number(servings),
        expires_at: expiresAt,
        pickup_address: address,
        latitude: loc.lat,
        longitude: loc.lng,
      })
      .select("id")
      .single();

    if (error || !data) {
      setBusy(false);
      toast.error(error?.message ?? "Failed to create listing");
      return;
    }

    toast.success("Listing posted. Asking AI for the best match…");
    try {
      const result = await matchListing({ data: { listingId: data.id } });
      if (result.ok && result.recommendation) {
        toast.success(`AI recommends ${result.recommendation.organization_name}`);
      } else if (result.ok) {
        toast.info(result.reasoning ?? "Listing live, no NGOs nearby yet.");
      } else {
        toast.warning(result.error ?? "AI matching skipped.");
      }
    } catch {
      toast.warning("Listing posted but AI match failed. Try again from the dashboard.");
    }
    setBusy(false);
    navigate({ to: "/dashboard" });
  };

  if (loading || !profile) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">Loading…</div>;

  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <h1 className="font-display text-4xl font-bold mb-2">Post surplus food</h1>
      <p className="text-muted-foreground mb-8">Our AI will match the most suitable NGO based on urgency, need and distance.</p>
      <Card className="p-6">
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="ft">Food type</Label>
            <Input id="ft" required placeholder="e.g. Vegetable Biryani" value={foodType} onChange={(e) => setFoodType(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="srv">Servings</Label>
              <Input id="srv" type="number" min={1} required value={servings} onChange={(e) => setServings(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="hrs">Expires in (hours)</Label>
              <Input id="hrs" type="number" min={1} max={24} required value={hours} onChange={(e) => setHours(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="desc">Notes (optional)</Label>
            <Textarea id="desc" placeholder="Allergens, packaging info, etc." value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="addr">Pickup address</Label>
            <Input id="addr" required value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div>
            <Label>Pickup location (click the map)</Label>
            <LocationPicker value={loc} onChange={setLoc} />
          </div>
          <Button type="submit" className="w-full" disabled={busy} size="lg">
            {busy ? "Posting & matching…" : "Post & find best NGO"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
