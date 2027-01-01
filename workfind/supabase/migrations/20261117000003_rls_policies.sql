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
