-- Upgrade for the Supabase project that was set up on 20 November 2026.
--
-- A new, empty project does not need this file: run supabase/migrations instead.
--
-- What it does:
--   * keeps categories, subcategories, districts and cities, with their rows and ids
--   * removes the other 16 tables, which must be empty, and creates them again correctly
--   * adds the access rules, functions, triggers and file storage
--
-- It is one transaction. If anything is not as expected it stops and changes nothing.

BEGIN;

DO $$
DECLARE
    t TEXT;
    has_rows BOOLEAN;
    replaced TEXT[] := ARRAY['profiles', 'provider_profiles', 'provider_categories', 'service_listings', 'listing_images', 
        'service_areas', 'saved_providers', 'job_requests', 'quotations', 'enquiries', 
        'conversations', 'messages', 'reviews', 'reports', 'notifications', 
        'admin_audit_logs'];
BEGIN
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'private') THEN
        RAISE EXCEPTION 'This upgrade has already been applied. Nothing was changed.';
    END IF;
    -- Keep anyone from signing up or adding rows between the check and the change.
    LOCK TABLE auth.users IN SHARE ROW EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'This project already has user accounts. Nothing was changed.';
    END IF;
    FOREACH t IN ARRAY replaced LOOP
        IF to_regclass('public.' || t) IS NOT NULL THEN
            EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', t);
            EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', t) INTO has_rows;
            IF has_rows THEN
                RAISE EXCEPTION 'Table % is not empty. Nothing was changed.', t;
            END IF;
        END IF;
    END LOOP;
    -- No CASCADE: if something unexpected depends on these tables, stop.
    SELECT string_agg(format('public.%I', x), ', ') INTO t
    FROM unnest(replaced) AS x WHERE to_regclass('public.' || x) IS NOT NULL;
    IF t IS NOT NULL THEN
        EXECUTE 'DROP TABLE ' || t;
    END IF;
END;
$$;

-- The tables that stay.
ALTER TABLE cities ADD UNIQUE (district_id, name);
ALTER TABLE categories ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE subcategories ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE cities ALTER COLUMN id SET DEFAULT gen_random_uuid();

-- WorkFind Database Schema
-- Initial migration for the Sri Lankan Service Provider Marketplace

-- array_to_string() is not IMMUTABLE, so it can't be used in a generated column directly.
CREATE FUNCTION immutable_join(parts TEXT[]) RETURNS TEXT
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
AS $$ SELECT pg_catalog.array_to_string(parts, ' ') $$;

-- ============================================
-- PROFILES TABLE (extends Supabase auth.users)
-- ============================================
CREATE TABLE profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    full_name TEXT,
    avatar_url TEXT,
    role TEXT NOT NULL CHECK (role IN ('customer', 'provider', 'admin')) DEFAULT 'customer',
    status TEXT NOT NULL CHECK (status IN ('active', 'suspended', 'pending_verification', 'banned')) DEFAULT 'active',
    phone TEXT,
    whatsapp TEXT,
    email TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_user_id ON profiles(user_id);
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_status ON profiles(status);





-- ============================================
-- PROVIDER PROFILES TABLE
-- ============================================
CREATE TABLE provider_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL UNIQUE,
    business_name TEXT NOT NULL,
    business_logo_url TEXT,
    cover_image_url TEXT,
    short_intro TEXT,
    description TEXT,
    main_category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    years_experience INTEGER,
    languages TEXT[] NOT NULL DEFAULT '{}',
    availability JSONB NOT NULL DEFAULT '{"monday":{"is_available":true,"start_time":"09:00","end_time":"17:00"},"tuesday":{"is_available":true,"start_time":"09:00","end_time":"17:00"},"wednesday":{"is_available":true,"start_time":"09:00","end_time":"17:00"},"thursday":{"is_available":true,"start_time":"09:00","end_time":"17:00"},"friday":{"is_available":true,"start_time":"09:00","end_time":"17:00"},"saturday":{"is_available":true,"start_time":"09:00","end_time":"13:00"},"sunday":{"is_available":false,"start_time":null,"end_time":null}}',
    service_delivery_types TEXT[] NOT NULL DEFAULT '{}',
    verification_status TEXT NOT NULL CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')) DEFAULT 'unverified',
    verified_at TIMESTAMPTZ,
    verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    rating NUMERIC(3,2) NOT NULL DEFAULT 0.00,
    review_count INTEGER NOT NULL DEFAULT 0,
    profile_views INTEGER NOT NULL DEFAULT 0,
    district TEXT,
    city TEXT,
    phone TEXT,
    whatsapp TEXT,
    email TEXT,
    service_coverage TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_provider_profiles_user_id ON provider_profiles(user_id);
CREATE INDEX idx_provider_profiles_main_category ON provider_profiles(main_category_id);
CREATE INDEX idx_provider_profiles_district ON provider_profiles(district);
CREATE INDEX idx_provider_profiles_city ON provider_profiles(city);
CREATE INDEX idx_provider_profiles_verification ON provider_profiles(verification_status);
CREATE INDEX idx_provider_profiles_rating ON provider_profiles(rating DESC);

-- ============================================
-- PROVIDER CATEGORIES TABLE (many-to-many)
-- ============================================
CREATE TABLE provider_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id UUID REFERENCES provider_profiles(id) ON DELETE CASCADE NOT NULL,
    category_id UUID REFERENCES categories(id) ON DELETE CASCADE NOT NULL,
    subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE NULLS NOT DISTINCT (provider_id, category_id, subcategory_id)
);

CREATE INDEX idx_provider_categories_provider_id ON provider_categories(provider_id);
CREATE INDEX idx_provider_categories_category_id ON provider_categories(category_id);

-- ============================================
-- SERVICE LISTINGS TABLE
-- ============================================
CREATE TABLE service_listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id UUID REFERENCES provider_profiles(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT NOT NULL,
    category_id UUID REFERENCES categories(id) ON DELETE RESTRICT NOT NULL,
    subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
    main_image_url TEXT,
    pricing_type TEXT NOT NULL CHECK (pricing_type IN ('fixed', 'starting_from', 'hourly', 'daily', 'negotiable', 'quotation')),
    price_amount NUMERIC(12,2),
    price_currency TEXT NOT NULL DEFAULT 'LKR',
    location_type TEXT NOT NULL CHECK (location_type IN ('business_location', 'customer_location', 'remote', 'multiple_locations')),
    district TEXT,
    city TEXT,
    service_coverage TEXT[] NOT NULL DEFAULT '{}',
    experience_required TEXT,
    tags TEXT[] NOT NULL DEFAULT '{}',
    status TEXT NOT NULL CHECK (status IN ('draft', 'pending_approval', 'published', 'rejected', 'suspended', 'archived')) DEFAULT 'draft',
    rejection_reason TEXT,
    published_at TIMESTAMPTZ,
    view_count INTEGER NOT NULL DEFAULT 0,
    enquiry_count INTEGER NOT NULL DEFAULT 0,
    fts TSVECTOR GENERATED ALWAYS AS (
        to_tsvector('english', title || ' ' || description || ' ' || COALESCE(experience_required, '') || ' ' || immutable_join(tags))
    ) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(provider_id, slug)
);

CREATE INDEX idx_service_listings_provider_id ON service_listings(provider_id);
CREATE INDEX idx_service_listings_category_id ON service_listings(category_id);
CREATE INDEX idx_service_listings_subcategory_id ON service_listings(subcategory_id);
CREATE INDEX idx_service_listings_status ON service_listings(status);
CREATE INDEX idx_service_listings_district ON service_listings(district);
CREATE INDEX idx_service_listings_city ON service_listings(city);
CREATE INDEX idx_service_listings_pricing_type ON service_listings(pricing_type);
CREATE INDEX idx_service_listings_published_at ON service_listings(published_at DESC);

-- Full-text search index
CREATE INDEX idx_service_listings_fts ON service_listings USING GIN (fts);

-- ============================================
-- LISTING IMAGES TABLE
-- ============================================
CREATE TABLE listing_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID REFERENCES service_listings(id) ON DELETE CASCADE NOT NULL,
    image_url TEXT NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_main BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_listing_images_listing_id ON listing_images(listing_id);

-- ============================================
-- SERVICE AREAS TABLE
-- ============================================
CREATE TABLE service_areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id UUID REFERENCES provider_profiles(id) ON DELETE CASCADE NOT NULL,
    district TEXT NOT NULL,
    city TEXT,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE NULLS NOT DISTINCT (provider_id, district, city)
);

CREATE INDEX idx_service_areas_provider_id ON service_areas(provider_id);
CREATE INDEX idx_service_areas_district ON service_areas(district);

-- ============================================
-- SAVED PROVIDERS TABLE
-- ============================================
CREATE TABLE saved_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    provider_id UUID REFERENCES provider_profiles(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(customer_id, provider_id)
);

CREATE INDEX idx_saved_providers_customer_id ON saved_providers(customer_id);
CREATE INDEX idx_saved_providers_provider_id ON saved_providers(provider_id);

-- ============================================
-- JOB REQUESTS TABLE
-- ============================================
CREATE TABLE job_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category_id UUID REFERENCES categories(id) ON DELETE RESTRICT NOT NULL,
    subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
    required_service TEXT NOT NULL,
    district TEXT NOT NULL,
    city TEXT,
    budget_min NUMERIC(12,2),
    budget_max NUMERIC(12,2),
    budget_currency TEXT NOT NULL DEFAULT 'LKR',
    preferred_date TIMESTAMPTZ,
    urgency TEXT NOT NULL CHECK (urgency IN ('low', 'normal', 'high', 'urgent')) DEFAULT 'normal',
    reference_images TEXT[] NOT NULL DEFAULT '{}',
    contact_preferences TEXT[] NOT NULL DEFAULT '{}',
    status TEXT NOT NULL CHECK (status IN ('open', 'receiving_offers', 'in_progress', 'completed', 'cancelled')) DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_job_requests_customer_id ON job_requests(customer_id);
CREATE INDEX idx_job_requests_category_id ON job_requests(category_id);
CREATE INDEX idx_job_requests_district ON job_requests(district);
CREATE INDEX idx_job_requests_status ON job_requests(status);
CREATE INDEX idx_job_requests_created_at ON job_requests(created_at DESC);

-- Full-text search index
CREATE INDEX idx_job_requests_fts ON job_requests USING GIN (
    to_tsvector('english', title || ' ' || description || ' ' || required_service)
);

-- ============================================
-- QUOTATIONS TABLE
-- ============================================
CREATE TABLE quotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_request_id UUID REFERENCES job_requests(id) ON DELETE CASCADE NOT NULL,
    provider_id UUID REFERENCES provider_profiles(id) ON DELETE CASCADE NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'LKR',
    description TEXT NOT NULL,
    estimated_duration TEXT,
    valid_until TIMESTAMPTZ,
    status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn', 'expired')) DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(job_request_id, provider_id)
);

CREATE INDEX idx_quotations_job_request_id ON quotations(job_request_id);
CREATE INDEX idx_quotations_provider_id ON quotations(provider_id);
CREATE INDEX idx_quotations_status ON quotations(status);
-- A job has one accepted quotation at most.
CREATE UNIQUE INDEX idx_quotations_one_accepted ON quotations(job_request_id) WHERE status = 'accepted';

-- ============================================
-- ENQUIRIES TABLE
-- ============================================
CREATE TABLE enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    provider_id UUID REFERENCES provider_profiles(id) ON DELETE CASCADE NOT NULL,
    listing_id UUID REFERENCES service_listings(id) ON DELETE SET NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    contact_method TEXT NOT NULL CHECK (contact_method IN ('call', 'whatsapp', 'email', 'in_app')),
    status TEXT NOT NULL CHECK (status IN ('new', 'read', 'replied', 'closed')) DEFAULT 'new',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_enquiries_customer_id ON enquiries(customer_id);
CREATE INDEX idx_enquiries_provider_id ON enquiries(provider_id);
CREATE INDEX idx_enquiries_listing_id ON enquiries(listing_id);
CREATE INDEX idx_enquiries_status ON enquiries(status);

-- ============================================
-- CONVERSATIONS TABLE
-- ============================================
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_1_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    participant_2_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    listing_id UUID REFERENCES service_listings(id) ON DELETE SET NULL,
    job_request_id UUID REFERENCES job_requests(id) ON DELETE SET NULL,
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (participant_1_id <> participant_2_id),
    UNIQUE NULLS NOT DISTINCT (participant_1_id, participant_2_id, listing_id, job_request_id)
);

CREATE INDEX idx_conversations_participant_1 ON conversations(participant_1_id);
CREATE INDEX idx_conversations_participant_2 ON conversations(participant_2_id);
CREATE INDEX idx_conversations_listing_id ON conversations(listing_id);
CREATE INDEX idx_conversations_job_request_id ON conversations(job_request_id);
CREATE INDEX idx_conversations_last_message ON conversations(last_message_at DESC);

-- ============================================
-- MESSAGES TABLE
-- ============================================
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE NOT NULL,
    sender_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    content TEXT NOT NULL,
    message_type TEXT NOT NULL CHECK (message_type IN ('text', 'image', 'file', 'system')) DEFAULT 'text',
    reply_to_id UUID REFERENCES messages(id) ON DELETE SET NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_messages_reply_to_id ON messages(reply_to_id);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);
CREATE INDEX idx_messages_created_at ON messages(created_at);

-- ============================================
-- REVIEWS TABLE
-- ============================================
CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    provider_id UUID REFERENCES provider_profiles(id) ON DELETE CASCADE NOT NULL,
    job_request_id UUID REFERENCES job_requests(id) ON DELETE SET NULL,
    listing_id UUID REFERENCES service_listings(id) ON DELETE SET NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT,
    content TEXT NOT NULL,
    images TEXT[] NOT NULL DEFAULT '{}',
    is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'published', 'hidden', 'flagged')) DEFAULT 'pending',
    moderation_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(customer_id, provider_id, job_request_id)
);

CREATE INDEX idx_reviews_customer_id ON reviews(customer_id);
CREATE INDEX idx_reviews_provider_id ON reviews(provider_id);
CREATE INDEX idx_reviews_job_request_id ON reviews(job_request_id);
CREATE INDEX idx_reviews_listing_id ON reviews(listing_id);
CREATE INDEX idx_reviews_status ON reviews(status);
CREATE INDEX idx_reviews_rating ON reviews(rating);

-- ============================================
-- REPORTS TABLE
-- ============================================
CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    reported_type TEXT NOT NULL CHECK (reported_type IN ('user', 'listing', 'review', 'message')),
    reported_id UUID NOT NULL,
    reason TEXT NOT NULL CHECK (reason IN ('inappropriate_content', 'spam', 'fake_profile', 'misleading_information', 'harassment', 'fraud', 'poor_service', 'other')),
    description TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'under_review', 'resolved', 'dismissed')) DEFAULT 'pending',
    moderator_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    moderation_note TEXT,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reports_reporter_id ON reports(reporter_id);
CREATE INDEX idx_reports_reported ON reports(reported_type, reported_id);
CREATE INDEX idx_reports_status ON reports(status);

-- ============================================
-- NOTIFICATIONS TABLE
-- ============================================
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('new_enquiry', 'new_message', 'new_quotation', 'quotation_accepted', 'quotation_rejected', 'listing_approved', 'listing_rejected', 'listing_suspended', 'review_received', 'account_suspended', 'account_reinstated', 'report_filed', 'report_resolved')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    reference_id UUID,
    reference_type TEXT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);

-- ============================================
-- ADMIN AUDIT LOGS TABLE
-- ============================================
CREATE TABLE admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES profiles(user_id) ON DELETE CASCADE NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id UUID NOT NULL,
    details JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admin_audit_logs_admin_id ON admin_audit_logs(admin_id);
CREATE INDEX idx_admin_audit_logs_target ON admin_audit_logs(target_type, target_id);
CREATE INDEX idx_admin_audit_logs_created_at ON admin_audit_logs(created_at DESC);




-- ============================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = pg_catalog.now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = '';

-- Apply updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_provider_profiles_updated_at BEFORE UPDATE ON provider_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_service_listings_updated_at BEFORE UPDATE ON service_listings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_job_requests_updated_at BEFORE UPDATE ON job_requests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_quotations_updated_at BEFORE UPDATE ON quotations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_enquiries_updated_at BEFORE UPDATE ON enquiries FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON reviews FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- WorkFind Row Level Security
--
-- Policies decide which rows a person can touch. The "guard" triggers below
-- decide which columns they can change, because a policy alone would let
-- people edit every column of a row they own (their own role, for example).
--
-- To make the first administrator, run this in the Supabase SQL editor:
--   UPDATE profiles SET role = 'admin' WHERE email = '<their email>';

-- ============================================
-- HELPERS
-- ============================================
-- These live in a schema the API does not expose. They are SECURITY DEFINER so
-- that policies can look at other tables without triggering those tables'
-- policies, which would recurse.
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;

CREATE FUNCTION private.is_admin() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'admin' AND status = 'active'
  )
$$;

CREATE FUNCTION private.is_active_user() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND status = 'active')
$$;

CREATE FUNCTION private.my_provider_id() RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT id FROM public.provider_profiles WHERE user_id = auth.uid()
$$;

-- The provider's account has not been suspended or banned.
CREATE FUNCTION private.provider_is_active(p_provider_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.provider_profiles pp
    JOIN public.profiles p ON p.user_id = pp.user_id
    WHERE pp.id = p_provider_id AND p.status = 'active'
  )
$$;

CREATE FUNCTION private.provider_has_listing(p_provider_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.service_listings WHERE provider_id = p_provider_id AND status = 'published'
  )
$$;

CREATE FUNCTION private.provider_is_public(p_provider_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT private.provider_is_active(p_provider_id) AND (
    private.provider_has_listing(p_provider_id)
    OR EXISTS (
      SELECT 1 FROM public.provider_profiles
      WHERE id = p_provider_id AND verification_status IN ('verified', 'pending')
    )
  )
$$;

CREATE FUNCTION private.owns_listing(p_listing_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.service_listings
    WHERE id = p_listing_id AND provider_id = private.my_provider_id()
  )
$$;

CREATE FUNCTION private.owns_job(p_job_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.job_requests WHERE id = p_job_id AND customer_id = auth.uid())
$$;

-- The signed-in person is a verified, active provider in this category.
CREATE FUNCTION private.serves_category(p_category_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.provider_profiles pp
    WHERE pp.user_id = auth.uid()
      AND pp.verification_status = 'verified'
      AND private.is_active_user()
      AND (
        pp.main_category_id = p_category_id
        OR EXISTS (
          SELECT 1 FROM public.provider_categories pc
          WHERE pc.provider_id = pp.id AND pc.category_id = p_category_id
        )
      )
  )
$$;

CREATE FUNCTION private.has_quoted(p_job_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.quotations
    WHERE job_request_id = p_job_id AND provider_id = private.my_provider_id()
  )
$$;

CREATE FUNCTION private.can_quote(p_job_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.job_requests
    WHERE id = p_job_id
      AND status IN ('open', 'receiving_offers')
      AND customer_id <> auth.uid()
      AND private.serves_category(category_id)
  )
$$;

-- The signed-in customer's completed job was done by this provider.
CREATE FUNCTION private.hired_for(p_job_id UUID, p_provider_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.job_requests j
    JOIN public.quotations q ON q.job_request_id = j.id
    WHERE j.id = p_job_id AND j.customer_id = auth.uid() AND j.status = 'completed'
      AND q.provider_id = p_provider_id AND q.status = 'accepted'
  )
$$;

CREATE FUNCTION private.in_conversation(p_conversation_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversations
    WHERE id = p_conversation_id AND auth.uid() IN (participant_1_id, participant_2_id)
  )
$$;

-- Two people who share a conversation, enquiry or quotation can see each
-- other's contact details. Nobody else can.
CREATE FUNCTION private.deals_with(p_user_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversations
    WHERE (participant_1_id = auth.uid() AND participant_2_id = p_user_id)
       OR (participant_2_id = auth.uid() AND participant_1_id = p_user_id)
  ) OR EXISTS (
    SELECT 1 FROM public.enquiries e
    JOIN public.provider_profiles pp ON pp.id = e.provider_id
    WHERE (e.customer_id = p_user_id AND pp.user_id = auth.uid())
       OR (e.customer_id = auth.uid() AND pp.user_id = p_user_id)
  ) OR EXISTS (
    SELECT 1 FROM public.quotations q
    JOIN public.job_requests j ON j.id = q.job_request_id
    JOIN public.provider_profiles pp ON pp.id = q.provider_id
    WHERE (j.customer_id = p_user_id AND pp.user_id = auth.uid())
       OR (j.customer_id = auth.uid() AND pp.user_id = p_user_id)
  )
$$;

-- ============================================
-- ENABLE RLS ON ALL TABLES
-- ============================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;

-- Newer Supabase projects do not open new tables to the API by themselves, so
-- say it here. The policies below still decide which rows anyone can reach.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- ============================================
-- PROFILES
-- ============================================
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (user_id = (SELECT auth.uid()));
CREATE POLICY "People who deal with each other can view profiles" ON profiles
    FOR SELECT TO authenticated USING (private.deals_with(user_id));
CREATE POLICY "Users can insert own profile" ON profiles
    FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()) AND role IN ('customer', 'provider') AND status = 'active');
CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Admins can view all profiles" ON profiles
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));
CREATE POLICY "Admins can update any profile" ON profiles
    FOR UPDATE TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- CATEGORIES, SUBCATEGORIES, DISTRICTS, CITIES
-- ============================================
CREATE POLICY "Everyone can view active categories" ON categories FOR SELECT USING (is_active);
CREATE POLICY "Everyone can view active subcategories" ON subcategories FOR SELECT USING (is_active);
CREATE POLICY "Everyone can view districts" ON districts FOR SELECT USING (true);
CREATE POLICY "Everyone can view cities" ON cities FOR SELECT USING (true);

CREATE POLICY "Admins can manage categories" ON categories
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));
CREATE POLICY "Admins can manage subcategories" ON subcategories
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));
CREATE POLICY "Admins can manage districts" ON districts
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));
CREATE POLICY "Admins can manage cities" ON cities
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- PROVIDER PROFILES
-- ============================================
CREATE POLICY "Public can view providers" ON provider_profiles
    FOR SELECT USING (private.provider_is_public(id));
CREATE POLICY "Providers can view own profile" ON provider_profiles
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Providers can insert own profile" ON provider_profiles
    FOR INSERT TO authenticated WITH CHECK (
        user_id = (SELECT auth.uid())
        AND EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = (SELECT auth.uid()) AND p.role = 'provider')
        AND verification_status IN ('unverified', 'pending')
        AND verified_at IS NULL AND verified_by IS NULL
        AND rating = 0 AND review_count = 0 AND profile_views = 0
    );
CREATE POLICY "Providers can update own profile" ON provider_profiles
    FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Admins can view all provider profiles" ON provider_profiles
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));
CREATE POLICY "Admins can update any provider profile" ON provider_profiles
    FOR UPDATE TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- PROVIDER CATEGORIES AND SERVICE AREAS
-- ============================================
CREATE POLICY "Public can view provider categories" ON provider_categories
    FOR SELECT USING (private.provider_is_public(provider_id));
CREATE POLICY "Providers can manage own categories" ON provider_categories
    FOR ALL TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Admins can manage provider categories" ON provider_categories
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));

CREATE POLICY "Public can view service areas" ON service_areas
    FOR SELECT USING (private.provider_is_public(provider_id));
CREATE POLICY "Providers can manage own service areas" ON service_areas
    FOR ALL TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Admins can manage service areas" ON service_areas
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- SERVICE LISTINGS AND THEIR IMAGES
-- ============================================
CREATE POLICY "Public can view published listings" ON service_listings
    FOR SELECT USING (status = 'published' AND private.provider_is_active(provider_id));
CREATE POLICY "Providers can view own listings" ON service_listings
    FOR SELECT TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Providers can create own listings" ON service_listings
    FOR INSERT TO authenticated WITH CHECK (
        provider_id = (SELECT private.my_provider_id())
        AND status IN ('draft', 'pending_approval')
        AND published_at IS NULL AND view_count = 0 AND enquiry_count = 0
    );
CREATE POLICY "Providers can update own listings" ON service_listings
    FOR UPDATE TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Providers can delete own listings" ON service_listings
    FOR DELETE TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Admins can manage listings" ON service_listings
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));

CREATE POLICY "Public can view listing images" ON listing_images
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM service_listings sl WHERE sl.id = listing_images.listing_id)
    );
CREATE POLICY "Providers can manage listing images" ON listing_images
    FOR ALL TO authenticated USING (private.owns_listing(listing_id));
CREATE POLICY "Admins can manage listing images" ON listing_images
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- SAVED PROVIDERS
-- ============================================
CREATE POLICY "Customers can manage saved providers" ON saved_providers
    FOR ALL TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Providers can view their savers" ON saved_providers
    FOR SELECT TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Admins can view saved providers" ON saved_providers
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- JOB REQUESTS
-- ============================================
CREATE POLICY "Customers can view own job requests" ON job_requests
    FOR SELECT TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Customers can create job requests" ON job_requests
    FOR INSERT TO authenticated WITH CHECK (customer_id = (SELECT auth.uid()) AND status = 'open');
CREATE POLICY "Customers can update own job requests" ON job_requests
    FOR UPDATE TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Customers can delete own job requests" ON job_requests
    FOR DELETE TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Providers can view job requests in their trade" ON job_requests
    FOR SELECT TO authenticated USING (
        (status IN ('open', 'receiving_offers') AND private.serves_category(category_id))
        OR private.has_quoted(id)
    );
CREATE POLICY "Admins can view all job requests" ON job_requests
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- QUOTATIONS
-- ============================================
CREATE POLICY "Providers can view own quotations" ON quotations
    FOR SELECT TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Providers can send quotations" ON quotations
    FOR INSERT TO authenticated WITH CHECK (
        provider_id = (SELECT private.my_provider_id())
        AND status = 'pending'
        AND private.can_quote(job_request_id)
    );
CREATE POLICY "Providers can update own quotations" ON quotations
    FOR UPDATE TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Customers can view quotations for their jobs" ON quotations
    FOR SELECT TO authenticated USING (private.owns_job(job_request_id));
CREATE POLICY "Customers can answer quotations for their jobs" ON quotations
    FOR UPDATE TO authenticated USING (private.owns_job(job_request_id));
CREATE POLICY "Admins can view all quotations" ON quotations
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- ENQUIRIES
-- ============================================
CREATE POLICY "Customers can view own enquiries" ON enquiries
    FOR SELECT TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Customers can send enquiries" ON enquiries
    FOR INSERT TO authenticated WITH CHECK (
        customer_id = (SELECT auth.uid())
        AND status = 'new'
        AND provider_id IS DISTINCT FROM (SELECT private.my_provider_id())
        AND private.provider_is_public(provider_id)
        AND (
            listing_id IS NULL
            OR EXISTS (SELECT 1 FROM service_listings sl WHERE sl.id = listing_id AND sl.provider_id = enquiries.provider_id)
        )
    );
CREATE POLICY "Customers can update own enquiries" ON enquiries
    FOR UPDATE TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Customers can delete own enquiries" ON enquiries
    FOR DELETE TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Providers can view own enquiries" ON enquiries
    FOR SELECT TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Providers can update enquiry status" ON enquiries
    FOR UPDATE TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Admins can view all enquiries" ON enquiries
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- CONVERSATIONS AND MESSAGES
-- ============================================
CREATE POLICY "Users can view own conversations" ON conversations
    FOR SELECT TO authenticated USING ((SELECT auth.uid()) IN (participant_1_id, participant_2_id));
CREATE POLICY "Users can create conversations" ON conversations
    FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) IN (participant_1_id, participant_2_id));
CREATE POLICY "Users can update own conversations" ON conversations
    FOR UPDATE TO authenticated USING ((SELECT auth.uid()) IN (participant_1_id, participant_2_id));
CREATE POLICY "Admins can view all conversations" ON conversations
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));

CREATE POLICY "Users can view own messages" ON messages
    FOR SELECT TO authenticated USING (private.in_conversation(conversation_id));
CREATE POLICY "Users can send messages" ON messages
    FOR INSERT TO authenticated WITH CHECK (
        sender_id = (SELECT auth.uid())
        AND message_type <> 'system'
        AND private.in_conversation(conversation_id)
    );
CREATE POLICY "Users can mark messages read" ON messages
    FOR UPDATE TO authenticated USING (
        sender_id <> (SELECT auth.uid()) AND private.in_conversation(conversation_id)
    );
CREATE POLICY "Users can delete messages they sent" ON messages
    FOR DELETE TO authenticated USING (sender_id = (SELECT auth.uid()));
CREATE POLICY "Admins can view all messages" ON messages
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- REVIEWS
-- ============================================
CREATE POLICY "Public can view published reviews" ON reviews FOR SELECT USING (status = 'published');
CREATE POLICY "Customers can view own reviews" ON reviews
    FOR SELECT TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Customers can review providers they hired" ON reviews
    FOR INSERT TO authenticated WITH CHECK (
        customer_id = (SELECT auth.uid()) AND private.hired_for(job_request_id, provider_id)
    );
CREATE POLICY "Customers can update own reviews" ON reviews
    FOR UPDATE TO authenticated USING (customer_id = (SELECT auth.uid()));
CREATE POLICY "Providers can view own reviews" ON reviews
    FOR SELECT TO authenticated USING (provider_id = (SELECT private.my_provider_id()));
CREATE POLICY "Admins can manage reviews" ON reviews
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));

-- ============================================
-- REPORTS, NOTIFICATIONS, AUDIT LOGS
-- ============================================
CREATE POLICY "Users can create reports" ON reports
    FOR INSERT TO authenticated WITH CHECK (
        reporter_id = (SELECT auth.uid()) AND status = 'pending'
        AND moderator_id IS NULL AND moderation_note IS NULL AND resolved_at IS NULL
    );
CREATE POLICY "Users can view own reports" ON reports
    FOR SELECT TO authenticated USING (reporter_id = (SELECT auth.uid()));
CREATE POLICY "Admins can manage reports" ON reports
    FOR ALL TO authenticated USING ((SELECT private.is_admin()));

-- Notifications are written by the database triggers, not by users.
CREATE POLICY "Users can view own notifications" ON notifications
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Users can update own notifications" ON notifications
    FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Admins can view all notifications" ON notifications
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));
CREATE POLICY "Admins can send notifications" ON notifications
    FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can view audit logs" ON admin_audit_logs
    FOR SELECT TO authenticated USING ((SELECT private.is_admin()));
CREATE POLICY "Admins can add their own audit logs" ON admin_audit_logs
    FOR INSERT TO authenticated WITH CHECK (admin_id = (SELECT auth.uid()) AND (SELECT private.is_admin()));

-- ============================================
-- SUSPENDED ACCOUNTS
-- ============================================
-- A suspended or banned person can still log in and read, but not add or
-- change anything that other people see.
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['provider_profiles', 'service_listings', 'listing_images', 'job_requests',
                             'quotations', 'enquiries', 'conversations', 'messages', 'reviews']
    LOOP
        EXECUTE format('CREATE POLICY "Only active accounts can add" ON %I AS RESTRICTIVE
            FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_active_user()))', t);
        EXECUTE format('CREATE POLICY "Only active accounts can change" ON %I AS RESTRICTIVE
            FOR UPDATE TO authenticated USING ((SELECT private.is_active_user()))', t);
    END LOOP;
END;
$$;

-- ============================================
-- COLUMN GUARDS
-- ============================================
-- True for changes made by a person through the API. Administrators, the
-- service role, the SQL editor and the SECURITY DEFINER triggers are exempt,
-- so these guard functions must stay SECURITY INVOKER.
CREATE FUNCTION private.is_restricted() RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT current_user IN ('anon', 'authenticated') AND NOT private.is_admin()
$$;

-- Usage: EXECUTE FUNCTION private.lock_columns('role', 'status')
CREATE FUNCTION private.lock_columns() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  col TEXT;
BEGIN
  IF private.is_restricted() THEN
    FOREACH col IN ARRAY TG_ARGV LOOP
      IF to_jsonb(NEW) -> col IS DISTINCT FROM to_jsonb(OLD) -> col THEN
        RAISE EXCEPTION 'You cannot change %.%', TG_TABLE_NAME, col USING ERRCODE = '42501';
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

-- Usage: EXECUTE FUNCTION private.allow_only_columns('read_at')
CREATE FUNCTION private.allow_only_columns() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF private.is_restricted()
     AND (to_jsonb(NEW) - TG_ARGV::TEXT[]) IS DISTINCT FROM (to_jsonb(OLD) - TG_ARGV::TEXT[]) THEN
    RAISE EXCEPTION 'You can only change these columns of %: %', TG_TABLE_NAME, array_to_string(TG_ARGV, ', ')
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_columns BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION private.lock_columns('id', 'user_id', 'role', 'status');
CREATE TRIGGER guard_columns BEFORE UPDATE ON provider_profiles
    FOR EACH ROW EXECUTE FUNCTION private.lock_columns('id', 'user_id', 'verified_at', 'verified_by', 'rating', 'review_count', 'profile_views');
CREATE TRIGGER guard_columns BEFORE UPDATE ON service_listings
    FOR EACH ROW EXECUTE FUNCTION private.lock_columns('id', 'provider_id', 'published_at', 'rejection_reason', 'view_count', 'enquiry_count');
CREATE TRIGGER guard_columns BEFORE UPDATE ON job_requests
    FOR EACH ROW EXECUTE FUNCTION private.lock_columns('id', 'customer_id');
CREATE TRIGGER guard_columns BEFORE UPDATE ON enquiries
    FOR EACH ROW EXECUTE FUNCTION private.allow_only_columns('status', 'updated_at');
CREATE TRIGGER guard_columns BEFORE UPDATE ON conversations
    FOR EACH ROW EXECUTE FUNCTION private.allow_only_columns('last_message_at', 'updated_at');
CREATE TRIGGER guard_columns BEFORE UPDATE ON messages
    FOR EACH ROW EXECUTE FUNCTION private.allow_only_columns('read_at');
CREATE TRIGGER guard_columns BEFORE UPDATE ON notifications
    FOR EACH ROW EXECUTE FUNCTION private.allow_only_columns('is_read', 'read_at');

-- Providers can ask to be verified, but not verify themselves.
CREATE FUNCTION private.guard_verification() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF private.is_restricted()
     AND NEW.verification_status <> OLD.verification_status
     AND NOT (OLD.verification_status IN ('unverified', 'rejected') AND NEW.verification_status = 'pending') THEN
    RAISE EXCEPTION 'Only an administrator can change verification' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_verification BEFORE UPDATE ON provider_profiles
    FOR EACH ROW EXECUTE FUNCTION private.guard_verification();

-- Only an administrator can publish. Rewriting a published listing sends it
-- back for approval; changing the price or area does not.
CREATE FUNCTION private.guard_listing_status() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT private.is_restricted() THEN
    RETURN NEW;
  END IF;
  IF NEW.status <> OLD.status THEN
    IF OLD.status = 'suspended' OR NEW.status NOT IN ('draft', 'pending_approval', 'archived') THEN
      RAISE EXCEPTION 'Only an administrator can make this change to a listing' USING ERRCODE = '42501';
    END IF;
  ELSIF OLD.status = 'published'
     AND (NEW.title, NEW.description, NEW.category_id, NEW.main_image_url)
         IS DISTINCT FROM (OLD.title, OLD.description, OLD.category_id, OLD.main_image_url) THEN
    NEW.status := 'pending_approval';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_listing_status BEFORE UPDATE ON service_listings
    FOR EACH ROW EXECUTE FUNCTION private.guard_listing_status();

-- While a quotation is pending, its provider can edit or withdraw it and the
-- customer can accept or reject it. After that it is settled.
CREATE FUNCTION private.guard_quotation() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT private.is_restricted() THEN
    RETURN NEW;
  END IF;
  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'This quotation has already been settled' USING ERRCODE = '42501';
  END IF;
  IF OLD.provider_id = private.my_provider_id() THEN
    IF NEW.status NOT IN ('pending', 'withdrawn')
       OR (NEW.id, NEW.job_request_id, NEW.provider_id) IS DISTINCT FROM (OLD.id, OLD.job_request_id, OLD.provider_id) THEN
      RAISE EXCEPTION 'Providers can only edit or withdraw a quotation' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NEW.status NOT IN ('accepted', 'rejected')
       OR (to_jsonb(NEW) - ARRAY['status', 'updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'updated_at']) THEN
      RAISE EXCEPTION 'Customers can only accept or reject a quotation' USING ERRCODE = '42501';
    END IF;
    IF NEW.status = 'accepted' AND NEW.valid_until < now() THEN
      RAISE EXCEPTION 'This quotation has expired' USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_quotation BEFORE UPDATE ON quotations
    FOR EACH ROW EXECUTE FUNCTION private.guard_quotation();

-- New and edited reviews wait for moderation.
CREATE FUNCTION private.guard_review() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT private.is_restricted() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.id, NEW.customer_id, NEW.provider_id, NEW.job_request_id, NEW.listing_id)
       IS DISTINCT FROM (OLD.id, OLD.customer_id, OLD.provider_id, OLD.job_request_id, OLD.listing_id) THEN
    RAISE EXCEPTION 'A review cannot be moved to another job or provider' USING ERRCODE = '42501';
  END IF;
  NEW.status := 'pending';
  NEW.moderation_note := NULL;
  -- The insert policy only accepts reviews of a provider the customer hired.
  NEW.is_verified_purchase := TRUE;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_review BEFORE INSERT OR UPDATE ON reviews
    FOR EACH ROW EXECUTE FUNCTION private.guard_review();

-- WorkFind functions and triggers
--
-- Functions in "public" can be called through the API. Anything that writes on
-- someone else's behalf lives in "private", where the API cannot reach it.

-- ============================================
-- NEW ACCOUNTS
-- ============================================
-- Creates the profile when someone signs up. The sign-up details are written
-- by the user, so any role other than "provider" becomes a customer.
CREATE FUNCTION private.handle_new_user() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  new_role TEXT := CASE WHEN NEW.raw_user_meta_data ->> 'role' = 'provider' THEN 'provider' ELSE 'customer' END;
  new_name TEXT := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1), 'User');
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, role)
  VALUES (NEW.id, new_name, COALESCE(NEW.email, ''), new_role)
  ON CONFLICT (user_id) DO NOTHING;

  IF new_role = 'provider' THEN
    INSERT INTO public.provider_profiles (user_id, business_name, languages, service_delivery_types)
    VALUES (NEW.id, new_name, ARRAY['English'], ARRAY['customer_location'])
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- ============================================
-- COUNTERS
-- ============================================
CREATE FUNCTION increment_profile_views(provider_id UUID) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.provider_profiles SET profile_views = profile_views + 1
  WHERE id = increment_profile_views.provider_id
$$;

CREATE FUNCTION increment_listing_views(listing_id UUID) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.service_listings SET view_count = view_count + 1
  WHERE id = increment_listing_views.listing_id AND status = 'published'
$$;

-- ============================================
-- SEARCH
-- ============================================
-- These run with the caller's own permissions, so the row policies apply.
CREATE FUNCTION search_service_listings(
  search_query TEXT DEFAULT NULL,
  category_slug TEXT DEFAULT NULL,
  subcategory_slug TEXT DEFAULT NULL,
  district_param TEXT DEFAULT NULL,
  city_param TEXT DEFAULT NULL,
  min_price NUMERIC DEFAULT NULL,
  max_price NUMERIC DEFAULT NULL,
  min_rating NUMERIC DEFAULT NULL,
  verified_only BOOLEAN DEFAULT FALSE,
  pricing_types TEXT[] DEFAULT NULL,
  service_delivery_types TEXT[] DEFAULT NULL,
  sort_by TEXT DEFAULT 'relevant',
  page_num INTEGER DEFAULT 1,
  limit_num INTEGER DEFAULT 12
)
RETURNS TABLE (
  id UUID, provider_id UUID, title TEXT, slug TEXT, description TEXT, category_id UUID, subcategory_id UUID,
  main_image_url TEXT, pricing_type TEXT, price_amount NUMERIC, price_currency TEXT, location_type TEXT,
  district TEXT, city TEXT, service_coverage TEXT[], experience_required TEXT, tags TEXT[], status TEXT,
  rejection_reason TEXT, published_at TIMESTAMPTZ, view_count INTEGER, enquiry_count INTEGER,
  created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ, total_count BIGINT
)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT
    sl.id, sl.provider_id, sl.title, sl.slug, sl.description, sl.category_id, sl.subcategory_id,
    sl.main_image_url, sl.pricing_type, sl.price_amount, sl.price_currency, sl.location_type,
    sl.district, sl.city, sl.service_coverage, sl.experience_required, sl.tags, sl.status,
    sl.rejection_reason, sl.published_at, sl.view_count, sl.enquiry_count,
    sl.created_at, sl.updated_at, COUNT(*) OVER ()
  FROM service_listings sl
  JOIN provider_profiles pp ON pp.id = sl.provider_id
  JOIN categories c ON c.id = sl.category_id
  LEFT JOIN subcategories sc ON sc.id = sl.subcategory_id
  WHERE sl.status = 'published'
    AND (category_slug IS NULL OR c.slug = category_slug)
    AND (subcategory_slug IS NULL OR sc.slug = subcategory_slug)
    AND (district_param IS NULL OR sl.district = district_param OR district_param = ANY (sl.service_coverage))
    AND (city_param IS NULL OR sl.city ILIKE city_param)
    AND (min_price IS NULL OR sl.price_amount >= min_price)
    AND (max_price IS NULL OR sl.price_amount <= max_price)
    AND (min_rating IS NULL OR pp.rating >= min_rating)
    AND (NOT COALESCE(verified_only, FALSE) OR pp.verification_status = 'verified')
    AND (COALESCE(cardinality(pricing_types), 0) = 0 OR sl.pricing_type = ANY (pricing_types))
    AND (
      COALESCE(cardinality(search_service_listings.service_delivery_types), 0) = 0
      OR sl.location_type = ANY (search_service_listings.service_delivery_types)
    )
    AND (COALESCE(search_query, '') = '' OR sl.fts @@ websearch_to_tsquery('english', search_query))
  ORDER BY
    CASE WHEN sort_by = 'rating' THEN pp.rating END DESC NULLS LAST,
    CASE WHEN sort_by = 'reviews' THEN pp.review_count END DESC NULLS LAST,
    CASE WHEN sort_by = 'newest' THEN sl.published_at END DESC NULLS LAST,
    CASE WHEN sort_by = 'price_low' THEN sl.price_amount END ASC NULLS LAST,
    CASE WHEN sort_by = 'price_high' THEN sl.price_amount END DESC NULLS LAST,
    sl.view_count DESC, sl.id
  LIMIT LEAST(GREATEST(limit_num, 1), 50)
  OFFSET (GREATEST(page_num, 1) - 1) * LEAST(GREATEST(limit_num, 1), 50)
$$;

CREATE FUNCTION search_providers(
  category_slug TEXT DEFAULT NULL,
  district_param TEXT DEFAULT NULL,
  city_param TEXT DEFAULT NULL,
  min_rating NUMERIC DEFAULT NULL,
  verified_only BOOLEAN DEFAULT TRUE,
  search_query TEXT DEFAULT NULL,
  sort_by TEXT DEFAULT 'rating',
  page_num INTEGER DEFAULT 1,
  limit_num INTEGER DEFAULT 12
)
RETURNS TABLE (
  id UUID, user_id UUID, business_name TEXT, business_logo_url TEXT, cover_image_url TEXT, short_intro TEXT,
  description TEXT, main_category_id UUID, years_experience INTEGER, languages TEXT[], availability JSONB,
  service_delivery_types TEXT[], verification_status TEXT, verified_at TIMESTAMPTZ, verified_by UUID,
  rating NUMERIC, review_count INTEGER, profile_views INTEGER, district TEXT, city TEXT, phone TEXT,
  whatsapp TEXT, email TEXT, service_coverage TEXT[], created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT
    pp.id, pp.user_id, pp.business_name, pp.business_logo_url, pp.cover_image_url, pp.short_intro,
    pp.description, pp.main_category_id, pp.years_experience, pp.languages, pp.availability,
    pp.service_delivery_types, pp.verification_status, pp.verified_at, pp.verified_by,
    pp.rating, pp.review_count, pp.profile_views, pp.district, pp.city, pp.phone,
    pp.whatsapp, pp.email, pp.service_coverage, pp.created_at, pp.updated_at, COUNT(*) OVER ()
  FROM provider_profiles pp
  LEFT JOIN categories c ON c.id = pp.main_category_id
  WHERE (NOT COALESCE(verified_only, TRUE) OR pp.verification_status = 'verified')
    AND (category_slug IS NULL OR c.slug = category_slug)
    AND (district_param IS NULL OR pp.district = district_param OR district_param = ANY (pp.service_coverage))
    AND (city_param IS NULL OR pp.city ILIKE city_param)
    AND (min_rating IS NULL OR pp.rating >= min_rating)
    AND (
      COALESCE(search_query, '') = ''
      OR concat_ws(' ', pp.business_name, pp.short_intro, pp.description) ILIKE '%' || search_query || '%'
    )
  ORDER BY
    CASE WHEN sort_by = 'reviews' THEN pp.review_count END DESC NULLS LAST,
    CASE WHEN sort_by = 'newest' THEN pp.created_at END DESC NULLS LAST,
    CASE WHEN sort_by = 'views' THEN pp.profile_views END DESC NULLS LAST,
    pp.rating DESC, pp.review_count DESC, pp.id
  LIMIT LEAST(GREATEST(limit_num, 1), 50)
  OFFSET (GREATEST(page_num, 1) - 1) * LEAST(GREATEST(limit_num, 1), 50)
$$;

-- Verified providers who do this kind of work in this district. Returns
-- nothing for a job request the caller cannot see.
CREATE FUNCTION find_matching_providers(job_request_id UUID)
RETURNS TABLE (
  provider_id UUID, business_name TEXT, business_logo_url TEXT, rating NUMERIC,
  review_count INTEGER, district TEXT, city TEXT, match_score INTEGER
)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT m.id, m.business_name, m.business_logo_url, m.rating, m.review_count, m.district, m.city, m.score
  FROM (
    SELECT pp.*,
      CASE WHEN pp.main_category_id = jr.category_id THEN 10 ELSE 8 END
      + CASE WHEN pp.district = jr.district THEN 5 ELSE 3 END
      + (pp.rating * 2)::INTEGER AS score
    FROM job_requests jr
    JOIN provider_profiles pp ON pp.verification_status = 'verified'
    WHERE jr.id = find_matching_providers.job_request_id
      AND (
        pp.main_category_id = jr.category_id
        OR EXISTS (SELECT 1 FROM provider_categories pc WHERE pc.provider_id = pp.id AND pc.category_id = jr.category_id)
      )
      AND (
        pp.district = jr.district
        OR jr.district = ANY (pp.service_coverage)
        OR EXISTS (SELECT 1 FROM service_areas sa WHERE sa.provider_id = pp.id AND sa.district = jr.district)
      )
  ) m
  ORDER BY m.score DESC, m.rating DESC
  LIMIT 20
$$;

-- ============================================
-- CONVERSATIONS
-- ============================================
CREATE FUNCTION get_or_create_conversation(
  p_other_user_id UUID,
  p_listing_id UUID DEFAULT NULL,
  p_job_request_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  found_id UUID;
BEGIN
  SELECT c.id INTO found_id FROM conversations c
  WHERE ((c.participant_1_id = auth.uid() AND c.participant_2_id = p_other_user_id)
      OR (c.participant_2_id = auth.uid() AND c.participant_1_id = p_other_user_id))
    AND c.listing_id IS NOT DISTINCT FROM p_listing_id
    AND c.job_request_id IS NOT DISTINCT FROM p_job_request_id
  LIMIT 1;

  IF found_id IS NULL THEN
    INSERT INTO conversations (participant_1_id, participant_2_id, listing_id, job_request_id)
    VALUES (auth.uid(), p_other_user_id, p_listing_id, p_job_request_id)
    RETURNING id INTO found_id;
  END IF;
  RETURN found_id;
END;
$$;

-- ============================================
-- ADMIN STATISTICS
-- ============================================
-- One row per day (UTC). Only administrators can see every row it counts.
-- Views are kept as running totals, so there is no daily figure for them.
CREATE FUNCTION get_daily_stats(start_date TIMESTAMPTZ, end_date TIMESTAMPTZ)
RETURNS TABLE (
  date DATE, new_users BIGINT, new_providers BIGINT, new_listings BIGINT,
  new_reviews BIGINT, new_reports BIGINT, total_enquiries BIGINT
)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH events AS (
    SELECT created_at, CASE WHEN role = 'provider' THEN 'provider' ELSE 'user' END AS kind FROM profiles
    UNION ALL SELECT created_at, 'listing' FROM service_listings
    UNION ALL SELECT created_at, 'review' FROM reviews
    UNION ALL SELECT created_at, 'report' FROM reports
    UNION ALL SELECT created_at, 'enquiry' FROM enquiries
  )
  SELECT
    (e.created_at AT TIME ZONE 'UTC')::DATE,
    COUNT(*) FILTER (WHERE kind IN ('user', 'provider')),
    COUNT(*) FILTER (WHERE kind = 'provider'),
    COUNT(*) FILTER (WHERE kind = 'listing'),
    COUNT(*) FILTER (WHERE kind = 'review'),
    COUNT(*) FILTER (WHERE kind = 'report'),
    COUNT(*) FILTER (WHERE kind = 'enquiry')
  FROM events e
  WHERE private.is_admin() AND e.created_at BETWEEN start_date AND end_date
  GROUP BY 1
  ORDER BY 1
$$;

-- ============================================
-- AUTOMATIC UPDATES
-- ============================================
CREATE FUNCTION private.notify(
  p_user_id UUID, p_type TEXT, p_title TEXT, p_message TEXT, p_reference_id UUID, p_reference_type TEXT
) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.notifications (user_id, type, title, message, reference_id, reference_type)
  SELECT p_user_id, p_type, p_title, p_message, p_reference_id, p_reference_type
  WHERE p_user_id IS NOT NULL
$$;

CREATE FUNCTION private.provider_user(p_provider_id UUID) RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT user_id FROM public.provider_profiles WHERE id = p_provider_id
$$;

-- Reviews: keep the provider's rating right, and tell them about new ones.
CREATE FUNCTION private.on_review_change() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_provider_id UUID := CASE WHEN TG_OP = 'DELETE' THEN OLD.provider_id ELSE NEW.provider_id END;
BEGIN
  UPDATE public.provider_profiles pp
  SET rating = s.average, review_count = s.total
  FROM (
    SELECT COALESCE(AVG(r.rating), 0)::NUMERIC(3,2) AS average, COUNT(*)::INTEGER AS total
    FROM public.reviews r
    WHERE r.provider_id = v_provider_id AND r.status = 'published'
  ) s
  WHERE pp.id = v_provider_id;

  IF TG_OP <> 'DELETE' AND NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status <> 'published') THEN
    PERFORM private.notify(private.provider_user(NEW.provider_id), 'review_received', 'New review',
      'You have a new ' || NEW.rating || '-star review', NEW.id, 'review');
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER on_review_change AFTER INSERT OR UPDATE OR DELETE ON reviews
    FOR EACH ROW EXECUTE FUNCTION private.on_review_change();

-- Messages: move the conversation to the top and tell the other person.
CREATE FUNCTION private.on_message_sent() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_recipient UUID;
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id
  RETURNING CASE WHEN participant_1_id = NEW.sender_id THEN participant_2_id ELSE participant_1_id END
  INTO v_recipient;

  PERFORM private.notify(v_recipient, 'new_message', 'New message', 'You have a new message',
    NEW.conversation_id, 'conversation');
  RETURN NULL;
END;
$$;
CREATE TRIGGER on_message_sent AFTER INSERT ON messages
    FOR EACH ROW EXECUTE FUNCTION private.on_message_sent();

-- Enquiries: count them and tell the provider.
CREATE FUNCTION private.on_enquiry_sent() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.service_listings SET enquiry_count = enquiry_count + 1 WHERE id = NEW.listing_id;
  PERFORM private.notify(private.provider_user(NEW.provider_id), 'new_enquiry', 'New enquiry',
    'You have a new enquiry: ' || NEW.subject, NEW.id, 'enquiry');
  RETURN NULL;
END;
$$;
CREATE TRIGGER on_enquiry_sent AFTER INSERT ON enquiries
    FOR EACH ROW EXECUTE FUNCTION private.on_enquiry_sent();

-- Quotations: move the job along and tell whoever is waiting.
CREATE FUNCTION private.on_quotation_change() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_job public.job_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_job FROM public.job_requests WHERE id = NEW.job_request_id FOR UPDATE;

  IF TG_OP = 'INSERT' THEN
    IF v_job.status = 'open' THEN
      UPDATE public.job_requests SET status = 'receiving_offers' WHERE id = v_job.id;
    END IF;
    PERFORM private.notify(v_job.customer_id, 'new_quotation', 'New quotation',
      'You have a new quotation for "' || v_job.title || '"', NEW.id, 'quotation');

  ELSIF NEW.status = 'accepted' AND OLD.status <> 'accepted' THEN
    IF v_job.status NOT IN ('open', 'receiving_offers') THEN
      RAISE EXCEPTION 'This job is no longer taking quotations' USING ERRCODE = '22023';
    END IF;
    UPDATE public.job_requests SET status = 'in_progress' WHERE id = v_job.id;
    UPDATE public.quotations SET status = 'rejected'
    WHERE job_request_id = v_job.id AND id <> NEW.id AND status = 'pending';
    PERFORM private.notify(private.provider_user(NEW.provider_id), 'quotation_accepted', 'Quotation accepted',
      'Your quotation for "' || v_job.title || '" was accepted', NEW.id, 'quotation');

  ELSIF NEW.status = 'rejected' AND OLD.status <> 'rejected' THEN
    PERFORM private.notify(private.provider_user(NEW.provider_id), 'quotation_rejected', 'Quotation not accepted',
      'Your quotation for "' || v_job.title || '" was not accepted', NEW.id, 'quotation');
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER on_quotation_change AFTER INSERT OR UPDATE ON quotations
    FOR EACH ROW EXECUTE FUNCTION private.on_quotation_change();

-- Listings: tell the provider what the administrator decided.
CREATE FUNCTION private.on_listing_decision() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM private.notify(
    private.provider_user(NEW.provider_id),
    CASE NEW.status WHEN 'published' THEN 'listing_approved' WHEN 'rejected' THEN 'listing_rejected' ELSE 'listing_suspended' END,
    CASE NEW.status WHEN 'published' THEN 'Listing approved' WHEN 'rejected' THEN 'Listing not approved' ELSE 'Listing suspended' END,
    '"' || NEW.title || '"' || CASE WHEN NEW.status = 'published' THEN ' is now live' ELSE COALESCE(': ' || NEW.rejection_reason, '') END,
    NEW.id, 'listing');
  RETURN NULL;
END;
$$;
CREATE TRIGGER on_listing_decision AFTER UPDATE ON service_listings
    FOR EACH ROW WHEN (NEW.status <> OLD.status AND NEW.status IN ('published', 'rejected', 'suspended'))
    EXECUTE FUNCTION private.on_listing_decision();

-- ============================================
-- PERMISSIONS
-- ============================================
-- Supabase lets everyone call new functions in "public" by default. Of these,
-- visitors need only search and the view counters.
REVOKE EXECUTE ON FUNCTION get_daily_stats(TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION get_or_create_conversation(UUID, UUID, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION find_matching_providers(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_daily_stats(TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_or_create_conversation(UUID, UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION find_matching_providers(UUID) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION increment_profile_views(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION increment_listing_views(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION search_service_listings TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION search_providers TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION private.notify(UUID, TEXT, TEXT, TEXT, UUID, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION private.provider_user(UUID) FROM PUBLIC;

-- ============================================
-- LIVE UPDATES
-- ============================================
-- The message screens and the notification bell listen for changes to these.
ALTER PUBLICATION supabase_realtime ADD TABLE messages, conversations, notifications;

-- WorkFind Storage Buckets & Policies
-- Configure storage for images and files

-- ============================================
-- CREATE STORAGE BUCKETS
-- ============================================

-- Profile Pictures Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-pictures',
  'profile-pictures',
  TRUE,
  5242880, -- 5MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Business Logos Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'business-logos',
  'business-logos',
  TRUE,
  5242880, -- 5MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Cover Images Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'cover-images',
  'cover-images',
  TRUE,
  10485760, -- 10MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Listing Images Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'listing-images',
  'listing-images',
  TRUE,
  10485760, -- 10MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Portfolio Images Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'portfolio-images',
  'portfolio-images',
  TRUE,
  10485760, -- 10MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Job Request Attachments Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'job-attachments',
  'job-attachments',
  FALSE, -- Private bucket
  20971520, -- 20MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Review Images Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'review-images',
  'review-images',
  TRUE,
  5242880, -- 5MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Chat Attachments Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chat-attachments',
  'chat-attachments',
  FALSE, -- Private bucket
  20971520, -- 20MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ============================================
-- STORAGE POLICIES
-- ============================================
-- Supabase has already turned on row level security for storage.objects, and
-- only its own role may alter that table.
--
-- The first folder of every path is the owner's id:
--   profile-pictures, review-images, job-attachments   <user id>/...
--   business-logos, cover-images, portfolio-images     <provider profile id>/...
--   listing-images                                     <listing id>/...
--   chat-attachments                                   <conversation id>/...
-- Job attachments continue with the job request: <user id>/<job request id>/...
--
-- Files in public buckets can be opened by anyone with the link, without a
-- policy. Reading through a policy is only needed to list or replace files.

CREATE POLICY "Users can manage files in their own folder" ON storage.objects
  FOR ALL TO authenticated USING (
    bucket_id IN ('profile-pictures', 'review-images', 'job-attachments')
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "Providers can manage their own images" ON storage.objects
  FOR ALL TO authenticated USING (
    bucket_id IN ('business-logos', 'cover-images', 'portfolio-images')
    AND (storage.foldername(name))[1] = (SELECT private.my_provider_id())::text
  );

CREATE POLICY "Providers can manage their listing images" ON storage.objects
  FOR ALL TO authenticated USING (
    bucket_id = 'listing-images'
    AND EXISTS (
      SELECT 1 FROM public.service_listings sl
      WHERE sl.id::text = (storage.foldername(objects.name))[1]
      AND sl.provider_id = (SELECT private.my_provider_id())
    )
  );

-- A provider can open a job's attachments if they can see the job itself.
CREATE POLICY "Providers can view job attachments" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'job-attachments'
    AND EXISTS (
      SELECT 1 FROM public.job_requests jr
      WHERE jr.id::text = (storage.foldername(objects.name))[2]
      AND jr.customer_id::text = (storage.foldername(objects.name))[1]
    )
  );

CREATE POLICY "Participants can view chat attachments" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'chat-attachments'
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id::text = (storage.foldername(objects.name))[1]
      AND (SELECT auth.uid()) IN (c.participant_1_id, c.participant_2_id)
    )
  );

CREATE POLICY "Participants can upload chat attachments" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'chat-attachments'
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id::text = (storage.foldername(objects.name))[1]
      AND (SELECT auth.uid()) IN (c.participant_1_id, c.participant_2_id)
    )
  );

CREATE POLICY "Users can delete chat attachments they sent" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'chat-attachments' AND owner_id = (SELECT auth.uid())::text
  );

CREATE POLICY "Admins can manage all storage" ON storage.objects
  FOR ALL TO authenticated USING ((SELECT private.is_admin()));

COMMIT;
