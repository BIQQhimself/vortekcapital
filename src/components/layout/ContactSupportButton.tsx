import { useState } from "react";
import { MessageCircle, X, Phone, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WHATSAPP_NUMBER = "+19382806047";
const EMAIL = "elementraproinvestment@gmail.com";

interface ContactSupportButtonProps {
  hidden?: boolean;
}

export function ContactSupportButton({ hidden = false }: ContactSupportButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleWhatsApp = () => {
    window.open(`https://wa.me/${WHATSAPP_NUMBER.replace(/\+/g, '')}`, '_blank');
  };

  const handleEmail = () => {
    window.open(`mailto:${EMAIL}`, '_blank');
  };

  if (hidden) return null;

  return (
    <>
      {/* Floating Button */}
      <Button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 left-6 z-50 rounded-full w-16 h-16 shadow-lg bg-gradient-to-br from-primary to-yellow-500 hover:from-primary/90 hover:to-yellow-400 transition-all duration-300 hover:scale-110"
        size="icon"
      >
        {isOpen ? (
          <X className="h-6 w-6 text-primary-foreground" />
        ) : (
          <div className="relative">
            {/* Customer care avatar */}
            <div className="w-10 h-10 rounded-full bg-primary-foreground flex items-center justify-center">
              <MessageCircle className="h-5 w-5 text-primary" />
            </div>
            {/* Online indicator */}
            <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-primary animate-pulse" />
          </div>
        )}
      </Button>

      {/* Contact Panel */}
      {isOpen && (
        <Card className="fixed bottom-24 left-6 z-50 w-80 glass-card shadow-2xl animate-scale-in">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-yellow-500 flex items-center justify-center">
                <MessageCircle className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <CardTitle className="text-lg text-foreground">Customer Support</CardTitle>
                <p className="text-xs text-green-500 flex items-center gap-1">
                  <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  Online 24/7
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Need help? Contact our support team through any of these channels:
            </p>
            
            <Button
              onClick={handleWhatsApp}
              className="w-full justify-start gap-3 bg-green-600 hover:bg-green-700"
            >
              <Phone className="h-5 w-5" />
              <div className="text-left">
                <p className="font-medium">WhatsApp</p>
                <p className="text-xs opacity-80">{WHATSAPP_NUMBER}</p>
              </div>
            </Button>

            <Button
              onClick={handleEmail}
              variant="outline"
              className="w-full justify-start gap-3"
            >
              <Mail className="h-5 w-5" />
              <div className="text-left">
                <p className="font-medium">Email</p>
                <p className="text-xs text-muted-foreground">{EMAIL}</p>
              </div>
            </Button>

            <p className="text-xs text-center text-muted-foreground pt-2">
              We typically respond within 1 hour
            </p>
          </CardContent>
        </Card>
      )}
    </>
  );
}