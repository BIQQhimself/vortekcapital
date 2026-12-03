import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/layout/Brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-4 text-center">
      <Brand />
      <div>
        <p className="figure text-5xl font-semibold text-primary">404</p>
        <h1 className="mt-2 text-xl font-semibold">That page is not part of the workspace</h1>
        <p className="mt-1 text-sm text-muted-foreground">Check the address or head back to the dashboard.</p>
      </div>
      <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden /> Overview
          </Link>
        </Button>
        <Button asChild>
          <Link to="/dashboard">Go to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
