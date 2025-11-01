import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Mail, RefreshCw, CloudUpload, CheckCircle2, Cloud, Paperclip } from "lucide-react";
import { type Email, type DriveEmail } from "@shared/schema";

type EmailOrDrive = Email | DriveEmail;

function isDriveEmail(email: EmailOrDrive): email is DriveEmail {
  return 'createdTime' in email;
}

// Group emails by threadId or subject
function groupEmailsByThread(emails: EmailOrDrive[]): Map<string, EmailOrDrive[]> {
  const threads = new Map<string, EmailOrDrive[]>();
  
  for (const email of emails) {
    const threadKey = (!isDriveEmail(email) && email.threadId) ? email.threadId : (email.subject || email.id);
    const existing = threads.get(threadKey) || [];
    existing.push(email);
    threads.set(threadKey, existing);
  }
  
  // Sort emails within each thread by date (newest first)
  for (const [key, threadEmails] of threads.entries()) {
    threadEmails.sort((a, b) => {
      const dateA = new Date(isDriveEmail(a) ? a.createdTime : a.receivedAt);
      const dateB = new Date(isDriveEmail(b) ? b.createdTime : b.receivedAt);
      return dateB.getTime() - dateA.getTime();
    });
    threads.set(key, threadEmails);
  }
  
  return threads;
}

interface EmailListCardProps {
  emails: EmailOrDrive[];
  onSync: () => void;
  onSyncToDrive: (emailId: string) => void;
  onSyncAllToDrive: () => void;
  isSyncing: boolean;
  isSyncingToDrive: boolean;
  selectedEmailId?: string;
  onSelectEmail: (email: EmailOrDrive) => void;
}

export default function EmailListCard({ 
  emails, 
  onSync, 
  onSyncToDrive,
  onSyncAllToDrive,
  isSyncing,
  isSyncingToDrive,
  selectedEmailId,
  onSelectEmail 
}: EmailListCardProps) {
  const unsyncedCount = emails.filter(e => !isDriveEmail(e) && !e.syncedToDrive).length;
  const hasDriveEmails = emails.length > 0 && isDriveEmail(emails[0]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            {hasDriveEmails ? (
              <Cloud className="w-5 h-5 text-primary" />
            ) : (
              <Mail className="w-5 h-5 text-primary" />
            )}
            <CardTitle className="text-lg font-medium">
              {hasDriveEmails ? 'Emails from Google Drive' : 'Received Emails'}
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {!hasDriveEmails && unsyncedCount > 0 && (
              <Button
                variant="default"
                size="sm"
                onClick={onSyncAllToDrive}
                disabled={isSyncingToDrive}
                data-testid="button-sync-all-to-drive"
              >
                <CloudUpload className="w-4 h-4 mr-2" />
                Sync All to Drive ({unsyncedCount})
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={onSync}
              disabled={isSyncing}
              data-testid="button-sync-emails"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
        <CardDescription>
          {emails.length === 0 
            ? "No emails received yet. Send an email to your inbox to see it here."
            : `${emails.length} email${emails.length !== 1 ? 's' : ''} received`
          }
        </CardDescription>
      </CardHeader>
      <CardContent>
        {emails.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Mail className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Your inbox is empty</p>
          </div>
        ) : (
          <div className="space-y-2">
            {Array.from(groupEmailsByThread(emails).values()).map((threadEmails) => {
              const email = threadEmails[0]; // Show the most recent email in the thread
              const isDrive = isDriveEmail(email);
              const displayDate = isDrive ? new Date(email.date).toLocaleDateString() : new Date(email.receivedAt).toLocaleDateString();
              const displayBody = isDrive ? email.content : (email.body || email.htmlBody);
              
              return (
                <div
                  key={email.id}
                  className={`p-4 rounded-md border hover-elevate cursor-pointer ${
                    selectedEmailId === email.id ? 'bg-accent border-accent-border' : 'bg-background'
                  }`}
                  onClick={() => onSelectEmail(email)}
                  data-testid={`email-item-${email.id}`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-foreground truncate">
                          {email.from}
                        </span>
                        {threadEmails.length > 1 && (
                          <Badge variant="secondary" className="text-xs flex-shrink-0">
                            {threadEmails.length} messages
                          </Badge>
                        )}
                        {email.attachments && Array.isArray(email.attachments) && (email.attachments as any[]).length > 0 && (
                          <Badge variant="outline" className="text-xs flex-shrink-0">
                            <Paperclip className="w-3 h-3 mr-1" />
                            {(email.attachments as any[]).length}
                          </Badge>
                        )}
                        {isDrive ? (
                          <Badge variant="secondary" className="text-xs flex-shrink-0">
                            <Cloud className="w-3 h-3 mr-1" />
                            Drive
                          </Badge>
                        ) : email.syncedToDrive && (
                          <Badge variant="secondary" className="text-xs flex-shrink-0">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Synced
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm font-medium text-foreground truncate">
                        {email.subject}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground flex-shrink-0">
                      {displayDate}
                    </span>
                  </div>
                  {displayBody && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {displayBody}
                    </p>
                  )}
                  {!isDrive && !email.syncedToDrive && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSyncToDrive(email.id);
                      }}
                      disabled={isSyncingToDrive}
                      className="mt-2"
                      data-testid={`button-sync-to-drive-${email.id}`}
                    >
                      <CloudUpload className="w-3 h-3 mr-2" />
                      Sync to Drive
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
