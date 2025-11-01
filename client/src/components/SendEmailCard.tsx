import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Send, Loader2 } from "lucide-react";
import { useState } from "react";

interface SendEmailCardProps {
  onSendEmail: (data: { to: string; subject: string; body: string }) => void;
  isSending: boolean;
  hasInbox: boolean;
}

export default function SendEmailCard({ onSendEmail, isSending, hasInbox }: SendEmailCardProps) {
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSendEmail({ to, subject, body });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Send className="w-5 h-5 text-primary" />
          <CardTitle className="text-lg font-medium">Contact Users Manually</CardTitle>
        </div>
        <CardDescription>
          {hasInbox 
            ? "Send emails directly to users from your inbox"
            : "Create an inbox first to contact users"
          }
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email-to" className="text-sm font-medium">
              To
            </Label>
            <Input
              id="email-to"
              type="email"
              placeholder="recipient@example.com"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              disabled={!hasInbox || isSending}
              required
              data-testid="input-email-to"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-subject" className="text-sm font-medium">
              Subject
            </Label>
            <Input
              id="email-subject"
              type="text"
              placeholder="Test email from AgentMail"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={!hasInbox || isSending}
              required
              data-testid="input-email-subject"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-body" className="text-sm font-medium">
              Message
            </Label>
            <Textarea
              id="email-body"
              placeholder="Enter your message here..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={!hasInbox || isSending}
              required
              className="min-h-32 resize-none"
              data-testid="input-email-body"
            />
          </div>
          <Button 
            type="submit"
            disabled={!hasInbox || isSending}
            className="w-full sm:w-auto"
            data-testid="button-send-email"
          >
            {isSending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              'Send Email'
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
