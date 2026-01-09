-- Create chat messages table for real-time chat between users and admin
CREATE TABLE public.chat_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID NOT NULL,
  receiver_id UUID,
  message TEXT NOT NULL,
  is_from_admin BOOLEAN NOT NULL DEFAULT false,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Users can view their own messages (sent or received)
CREATE POLICY "Users can view own chat messages" 
ON public.chat_messages 
FOR SELECT 
USING (
  auth.uid() = sender_id 
  OR auth.uid() = receiver_id 
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- Users can send messages
CREATE POLICY "Users can send chat messages" 
ON public.chat_messages 
FOR INSERT 
WITH CHECK (auth.uid() = sender_id);

-- Users can update their own messages (mark as read)
CREATE POLICY "Users can update own chat messages" 
ON public.chat_messages 
FOR UPDATE 
USING (
  auth.uid() = receiver_id 
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- Enable realtime for chat_messages table
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;