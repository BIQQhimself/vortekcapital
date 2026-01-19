-- Create policy to allow admins and moderators to delete messages
CREATE POLICY "Admins and moderators can delete chat messages"
ON public.chat_messages
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));