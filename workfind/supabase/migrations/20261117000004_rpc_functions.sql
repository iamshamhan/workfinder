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
