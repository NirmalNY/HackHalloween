import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, CheckCircle2, Mail } from "lucide-react";
import { useState } from "react";

interface InboxData {
  id: string;
  email: string;
  domain?: string;
  createdAt: string;
}

interface InboxDetailsCardProps {
  inbox: InboxData;
}

export default function InboxDetailsCard({ inbox }: InboxDetailsCardProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyToClipboard = async (text: string, field: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg font-medium">Active Inbox</CardTitle>
          </div>
          <Badge variant="secondary" className="text-xs">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Active
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-sm font-medium text-foreground">Email Address</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyToClipboard(inbox.email, 'email')}
                className="h-8"
                data-testid="button-copy-email"
              >
                {copiedField === 'email' ? (
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </div>
            <code className="block px-3 py-2 bg-muted rounded-md text-sm font-mono text-foreground break-all" data-testid="text-inbox-email">
              {inbox.email}
            </code>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-sm font-medium text-foreground">Inbox ID</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyToClipboard(inbox.id, 'id')}
                className="h-8"
                data-testid="button-copy-id"
              >
                {copiedField === 'id' ? (
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </div>
            <code className="block px-3 py-2 bg-muted rounded-md text-sm font-mono text-foreground break-all" data-testid="text-inbox-id">
              {inbox.id}
            </code>
          </div>

          {inbox.domain && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-sm font-medium text-foreground">Domain</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(inbox.domain!, 'domain')}
                  className="h-8"
                  data-testid="button-copy-domain"
                >
                  {copiedField === 'domain' ? (
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
              </div>
              <code className="block px-3 py-2 bg-muted rounded-md text-sm font-mono text-foreground break-all" data-testid="text-inbox-domain">
                {inbox.domain}
              </code>
            </div>
          )}

          <div>
            <span className="text-sm font-medium text-foreground">Created</span>
            <p className="text-sm text-muted-foreground mt-1" data-testid="text-inbox-created">
              {new Date(inbox.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
