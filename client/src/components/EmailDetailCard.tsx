import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, CloudUpload, CheckCircle2, ExternalLink } from "lucide-react";
import { type Email } from "@shared/schema";

interface EmailDetailCardProps {
  email: Email;
  onClose: () => void;
  onSyncToDrive: (emailId: string) => void;
  isSyncingToDrive: boolean;
}

export default function EmailDetailCard({ 
  email, 
  onClose,
  onSyncToDrive,
  isSyncingToDrive
}: EmailDetailCardProps) {
  const metadata = email.metadata as any;
  const webViewLink = metadata?.webViewLink;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-lg font-medium">Email Details</CardTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            data-testid="button-close-email-detail"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium text-foreground">From</label>
          <p className="text-sm text-muted-foreground mt-1" data-testid="text-email-from">
            {email.from}
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground">Subject</label>
          <p className="text-sm text-foreground mt-1" data-testid="text-email-subject">
            {email.subject}
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground">Received</label>
          <p className="text-sm text-muted-foreground mt-1" data-testid="text-email-received">
            {new Date(email.receivedAt).toLocaleString()}
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">Status</label>
          {email.syncedToDrive ? (
            <div className="space-y-2">
              <Badge variant="secondary" className="text-xs">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Synced to Google Drive
              </Badge>
              {webViewLink && (
                <div>
                  <a
                    href={webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline inline-flex items-center gap-1"
                    data-testid="link-view-in-drive"
                  >
                    View in Google Drive
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <Button
              variant="default"
              size="sm"
              onClick={() => onSyncToDrive(email.id)}
              disabled={isSyncingToDrive}
              data-testid="button-sync-to-drive-detail"
            >
              <CloudUpload className="w-4 h-4 mr-2" />
              Sync to Google Drive
            </Button>
          )}
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">Message</label>
          <div 
            className="p-4 bg-muted rounded-md text-sm text-foreground whitespace-pre-wrap"
            data-testid="text-email-body"
          >
            {email.body || email.htmlBody || '(No content)'}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
