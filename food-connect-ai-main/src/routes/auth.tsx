import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { LocationPicker } from "@/components/MapPicker";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — FoodRescue AI" },
      { name: "description", content: "Sign in or create your FoodRescue AI account as a food provider or NGO." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard" });
  }, [loading, user, navigate]);

  return (
    <div className="container mx-auto px-4 py-16 flex justify-center">
      <Card className="w-full max-w-lg p-8">
        <h1 className="font-display text-3xl font-bold mb-1">Welcome</h1>
        <p className="text-sm text-muted-foreground mb-6">Sign in or create an account to get started.</p>
        <Tabs defaultValue="signin">
          <TabsList className="grid grid-cols-2 w-full mb-6">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>
          <TabsContent value="signin"><SignInForm /></TabsContent>
          <TabsContent value="signup"><SignUpForm /></TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}

function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Welcome back!");
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <Label htmlFor="si-email">Email</Label>
        <Input id="si-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="si-pwd">Password</Label>
        <Input id="si-pwd" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</Button>
    </form>
  );
}

function SignUpForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [role, setRole] = useState<"provider" | "ngo">("provider");
  const [capacity, setCapacity] = useState("");
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loc) { toast.error("Pick your location on the map"); return; }
    setBusy(true);
    const redirectTo = `${window.location.origin}/dashboard`;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          organization_name: orgName,
          role,
          phone,
          address,
          latitude: String(loc.lat),
          longitude: String(loc.lng),
          people_capacity: role === "ngo" ? capacity : "",
        },
      },
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Account created! Welcome aboard.");
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <Label>I am a</Label>
        <RadioGroup value={role} onValueChange={(v) => setRole(v as "provider" | "ngo")} className="grid grid-cols-2 gap-3 mt-2">
          <label className={`flex items-center gap-2 rounded-lg border p-3 cursor-pointer transition-colors ${role === "provider" ? "border-primary bg-secondary/50" : "border-border"}`}>
            <RadioGroupItem value="provider" />
            <div>
              <div className="font-medium text-sm">Food Provider</div>
              <div className="text-xs text-muted-foreground">Restaurant, hostel, PG</div>
            </div>
          </label>
          <label className={`flex items-center gap-2 rounded-lg border p-3 cursor-pointer transition-colors ${role === "ngo" ? "border-primary bg-secondary/50" : "border-border"}`}>
            <RadioGroupItem value="ngo" />
            <div>
              <div className="font-medium text-sm">NGO / Recipient</div>
              <div className="text-xs text-muted-foreground">Shelter, community group</div>
            </div>
          </label>
        </RadioGroup>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="org">Organization name</Label>
          <Input id="org" required value={orgName} onChange={(e) => setOrgName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
      </div>

      <div>
        <Label htmlFor="addr">Address</Label>
        <Input id="addr" required value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>

      {role === "ngo" && (
        <div>
          <Label htmlFor="cap">People you serve daily</Label>
          <Input id="cap" type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        </div>
      )}

      <div>
        <Label>Pin your location (click on the map)</Label>
        <LocationPicker value={loc} onChange={setLoc} />
        {loc && <p className="text-xs text-muted-foreground mt-1">Pinned: {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="su-email">Email</Label>
          <Input id="su-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="su-pwd">Password</Label>
          <Input id="su-pwd" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating..." : "Create account"}</Button>
    </form>
  );
}
