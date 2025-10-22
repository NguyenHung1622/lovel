-- Create storage bucket for shared files
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('shared-files', 'shared-files', true, 524288000, NULL);

-- Create table for file metadata
CREATE TABLE public.shared_files (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  filename TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT,
  uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on shared_files table
ALTER TABLE public.shared_files ENABLE ROW LEVEL SECURITY;

-- Allow everyone to view files (for LAN sharing)
CREATE POLICY "Anyone can view shared files"
ON public.shared_files
FOR SELECT
USING (true);

-- Allow everyone to upload files (for LAN sharing)
CREATE POLICY "Anyone can upload shared files"
ON public.shared_files
FOR INSERT
WITH CHECK (true);

-- Allow everyone to delete files (for LAN sharing)
CREATE POLICY "Anyone can delete shared files"
ON public.shared_files
FOR DELETE
USING (true);

-- Create storage policies for public access
CREATE POLICY "Anyone can view shared files in storage"
ON storage.objects
FOR SELECT
USING (bucket_id = 'shared-files');

CREATE POLICY "Anyone can upload shared files to storage"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'shared-files');

CREATE POLICY "Anyone can delete shared files from storage"
ON storage.objects
FOR DELETE
USING (bucket_id = 'shared-files');