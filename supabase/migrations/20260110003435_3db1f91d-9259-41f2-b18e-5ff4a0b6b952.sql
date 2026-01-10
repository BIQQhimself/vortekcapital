-- Create table for typing indicators
CREATE TABLE public.chat_typing (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  is_admin BOOLEAN DEFAULT FALSE,
  last_typed TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.chat_typing ENABLE ROW LEVEL SECURITY;

-- Allow anyone to see typing status
CREATE POLICY "Anyone can view typing status"
ON public.chat_typing FOR SELECT
USING (true);

-- Users can insert/update their own typing status
CREATE POLICY "Users can manage their typing status"
ON public.chat_typing FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can update typing status"
ON public.chat_typing FOR UPDATE
USING (true);

CREATE POLICY "Users can delete typing status"
ON public.chat_typing FOR DELETE
USING (true);

-- Enable realtime for typing indicators
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_typing;

-- Create index for performance
CREATE INDEX idx_chat_typing_user ON public.chat_typing(user_id);

-- Auto-cleanup old typing indicators (older than 10 seconds)
CREATE OR REPLACE FUNCTION public.cleanup_old_typing()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM public.chat_typing 
  WHERE last_typed < now() - interval '10 seconds';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER cleanup_typing_trigger
AFTER INSERT ON public.chat_typing
FOR EACH STATEMENT
EXECUTE FUNCTION public.cleanup_old_typing();