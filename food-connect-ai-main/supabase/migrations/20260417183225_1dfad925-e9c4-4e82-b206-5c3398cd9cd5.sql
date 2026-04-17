-- Roles enum + table (separate to prevent privilege escalation)
CREATE TYPE public.app_role AS ENUM ('provider', 'ngo', 'admin');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users view their own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_name TEXT NOT NULL,
  role app_role NOT NULL,
  phone TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  people_capacity INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Food listings
CREATE TYPE public.listing_status AS ENUM ('available', 'claimed', 'picked_up', 'expired');

CREATE TABLE public.food_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  food_type TEXT NOT NULL,
  description TEXT,
  quantity_servings INTEGER NOT NULL CHECK (quantity_servings > 0),
  expires_at TIMESTAMPTZ NOT NULL,
  pickup_address TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  status listing_status NOT NULL DEFAULT 'available',
  claimed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  ai_recommended_ngo_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ai_reasoning TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.food_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated view all listings" ON public.food_listings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Providers create listings" ON public.food_listings
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = provider_id AND public.has_role(auth.uid(), 'provider'));
CREATE POLICY "Providers update own listings" ON public.food_listings
  FOR UPDATE TO authenticated USING (auth.uid() = provider_id);
CREATE POLICY "NGOs claim/update claimed listings" ON public.food_listings
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'ngo') AND (status = 'available' OR claimed_by = auth.uid()));
CREATE POLICY "Providers delete own listings" ON public.food_listings
  FOR DELETE TO authenticated USING (auth.uid() = provider_id);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE TRIGGER set_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER set_food_listings_updated_at BEFORE UPDATE ON public.food_listings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create profile + role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role app_role;
  v_org TEXT;
BEGIN
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'provider');
  v_org := COALESCE(NEW.raw_user_meta_data->>'organization_name', split_part(NEW.email, '@', 1));

  INSERT INTO public.profiles (user_id, organization_name, role, phone, address, latitude, longitude, people_capacity)
  VALUES (
    NEW.id,
    v_org,
    v_role,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'address',
    NULLIF(NEW.raw_user_meta_data->>'latitude','')::DOUBLE PRECISION,
    NULLIF(NEW.raw_user_meta_data->>'longitude','')::DOUBLE PRECISION,
    NULLIF(NEW.raw_user_meta_data->>'people_capacity','')::INTEGER
  );

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, v_role);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Realtime
ALTER TABLE public.food_listings REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.food_listings;