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
