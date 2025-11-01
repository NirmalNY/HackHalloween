import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, CloudUpload, CheckCircle2, ExternalLink, Cloud, Paperclip, FileText } from "lucide-react";
import { type Email, type DriveEmail } from "@shared/schema";

type EmailOrDrive = Email | DriveEmail;

function isDriveEmail(email: EmailOrDrive): email is DriveEmail {
  return 'createdTime' in email;
}

interface EmailDetailCardProps {
  email: EmailOrDrive;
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
  const isDrive = isDriveEmail(email);
  const metadata = !isDrive ? (email.metadata as any) : null;
  const webViewLink = isDrive ? email.webViewLink : metadata?.webViewLink;
  const displayDate = isDrive ? new Date(email.date).toLocaleString() : new Date(email.receivedAt).toLocaleString();
  const displayBody = isDrive ? email.content : (email.body || email.htmlBody || '(No content)');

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
            {displayDate}
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">Status</label>
          {isDrive ? (
            <div className="space-y-2">
              <Badge variant="secondary" className="text-xs">
                <Cloud className="w-3 h-3 mr-1" />
                Stored in Google Drive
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
          ) : email.syncedToDrive ? (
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
            {displayBody}
          </div>
        </div>

        {/* Display attachments */}
        {!isDrive && email.attachments && Array.isArray(email.attachments) && (email.attachments as any[]).length > 0 && (
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block flex items-center gap-2">
              <Paperclip className="w-4 h-4" />
              Attachments ({(email.attachments as any[]).length})
            </label>
            <div className="space-y-4">
              {(email.attachments as any[]).map((attachment: any, index: number) => {
                const isPDF = attachment.mimeType === 'application/pdf';
                const isImage = attachment.mimeType?.startsWith('image/');
                const embedUrl = attachment.driveFileId 
                  ? `https://drive.google.com/file/d/${attachment.driveFileId}/preview`
                  : null;

                return (
                  <div key={index} className="border rounded-md overflow-hidden">
                    <div className="flex items-center gap-3 p-3 bg-muted">
                      <FileText className="w-5 h-5 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {attachment.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {attachment.mimeType || 'Unknown type'}
                        </p>
                      </div>
                      <a
                        href={attachment.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline flex items-center gap-1"
                        data-testid={`link-attachment-${index}`}
                      >
                        Open in Drive
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    
                    {/* Inline preview for PDFs and images */}
                    {embedUrl && (isPDF || isImage) && (
                      <div className="bg-background">
                        <iframe
                          src={embedUrl}
                          className="w-full h-96 border-0"
                          title={attachment.name}
                          allow="autoplay"
                          data-testid={`iframe-attachment-${index}`}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
