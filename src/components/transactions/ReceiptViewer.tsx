import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Eye, ExternalLink, Loader2 } from "lucide-react";

/**
 * Resolves a receipt reference (either a storage path like "userId/123.png"
 * or a legacy full public URL) into a fresh signed URL from the private
 * `receipts` bucket. Signed URLs work for both users (own files) and admins.
 */
function useSignedReceiptUrl(receiptRef?: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!receiptRef) return;

    // Legacy: already a full URL — use as-is
    if (/^https?:\/\//i.test(receiptRef)) {
      setUrl(receiptRef);
      return;
    }

    setLoading(true);
    supabase.storage
      .from("receipts")
      .createSignedUrl(receiptRef, 60 * 10) // 10 minutes
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setError(error.message);
        else setUrl(data?.signedUrl ?? null);
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [receiptRef]);

  return { url, loading, error };
}

export function ReceiptThumb({ receiptRef }: { receiptRef?: string | null }) {
  const { url, loading, error } = useSignedReceiptUrl(receiptRef);
  if (!receiptRef) return null;
  if (loading)
    return (
      <div className="w-full h-48 rounded-lg border border-border bg-secondary/40 flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  if (error || !url)
    return <p className="text-xs text-destructive">Unable to load receipt: {error}</p>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block group">
      <img
        src={url}
        alt="Transaction Receipt"
        className="w-full max-h-64 object-contain rounded-lg border border-border group-hover:opacity-90 transition-opacity"
      />
    </a>
  );
}

export function ReceiptLink({ receiptRef }: { receiptRef?: string | null }) {
  const { url, loading } = useSignedReceiptUrl(receiptRef);
  if (!receiptRef) return null;
  if (loading)
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Loading
      </span>
    );
  if (!url) return <span className="text-xs text-destructive">Unavailable</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent hover:underline inline-flex items-center gap-1"
    >
      View receipt <ExternalLink className="h-3 w-3" />
    </a>
  );
}

export { useSignedReceiptUrl };
