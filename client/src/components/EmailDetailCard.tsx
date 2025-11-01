import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { X, CloudUpload, CheckCircle2, ExternalLink, Cloud, Paperclip, FileText, Bot, User } from "lucide-react";
import { type Email, type DriveEmail } from "@shared/schema";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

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
  
  // Fetch thread emails if this email has a threadId
  const threadId = !isDrive ? email.threadId : null;
  const { data: threadEmails, isLoading: isLoadingThread, error: threadError } = useQuery<Email[]>({
    queryKey: ['/api/emails/thread', threadId ?? 'none'],
    enabled: !!threadId && !isDrive,
  });

  // Use thread emails if available, otherwise just show the single email
  const emails: EmailOrDrive[] = (threadEmails && threadEmails.length > 0) ? threadEmails : [email];
  const subject = email.subject;

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="border-b">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg font-medium truncate">{subject}</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {emails.length} {emails.length === 1 ? 'message' : 'messages'}
            </p>
          </div>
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
      
      <CardContent className="flex-1 overflow-y-auto p-0">
        {isLoadingThread ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : threadError ? (
          <div className="p-6">
            <div className="bg-destructive/10 border border-destructive/20 rounded-md p-4">
              <p className="text-sm text-destructive">
                Failed to load conversation thread. Showing individual message.
              </p>
            </div>
            <div className="mt-4 divide-y">
              <EmailMessage
                email={email}
                isExpanded={true}
                onSyncToDrive={onSyncToDrive}
                isSyncingToDrive={isSyncingToDrive}
              />
            </div>
          </div>
        ) : (
          <div className="divide-y">
            {emails.map((msg: EmailOrDrive, index: number) => (
              <EmailMessage
                key={msg.id}
                email={msg}
                isExpanded={index === emails.length - 1}
                onSyncToDrive={onSyncToDrive}
                isSyncingToDrive={isSyncingToDrive}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface EmailMessageProps {
  email: EmailOrDrive;
  isExpanded: boolean;
  onSyncToDrive: (emailId: string) => void;
  isSyncingToDrive: boolean;
}

function EmailMessage({ email, isExpanded, onSyncToDrive, isSyncingToDrive }: EmailMessageProps) {
  const isDrive = isDriveEmail(email);
  const metadata = !isDrive ? (email.metadata as any) : null;
  const webViewLink = isDrive ? email.webViewLink : metadata?.webViewLink;
  const displayDate = isDrive ? new Date(email.date) : new Date(email.receivedAt);
  const displayBody = isDrive ? email.content : (email.body || email.htmlBody || '(No content)');
  
  // Determine if this is an agent auto-reply
  const isAgentReply = !isDrive && email.from.includes('agentmail.cc');
  const senderName = email.from.split('@')[0];
  const senderInitials = senderName.substring(0, 2).toUpperCase();

  return (
    <div className="p-6 hover-elevate">
      <div className="flex gap-4">
        {/* Avatar */}
        <Avatar className="w-10 h-10 shrink-0">
          <AvatarFallback className={isAgentReply ? "bg-primary text-primary-foreground" : "bg-muted"}>
            {isAgentReply ? <Bot className="w-5 h-5" /> : senderInitials}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-foreground">
                  {isAgentReply ? 'Auto-Reply' : email.from}
                </span>
                {isAgentReply && (
                  <Badge variant="secondary" className="text-xs">
                    <Bot className="w-3 h-3 mr-1" />
                    AI Assistant
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                {displayDate.toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: displayDate.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
            </div>

            {/* Sync status */}
            {!isDrive && !email.syncedToDrive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSyncToDrive(email.id)}
                disabled={isSyncingToDrive}
                data-testid={`button-sync-to-drive-${email.id}`}
                className="shrink-0"
              >
                <CloudUpload className="w-4 h-4 mr-2" />
                Sync
              </Button>
            )}
            {isDrive && (
              <Badge variant="secondary" className="text-xs shrink-0">
                <Cloud className="w-3 h-3 mr-1" />
                Drive
              </Badge>
            )}
            {!isDrive && email.syncedToDrive && (
              <Badge variant="secondary" className="text-xs shrink-0">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Synced
              </Badge>
            )}
          </div>

          {/* Message body */}
          <div className="text-sm text-foreground whitespace-pre-wrap mb-4">
            {displayBody}
          </div>

          {/* Attachments */}
          {!isDrive && email.attachments && Array.isArray(email.attachments) && (email.attachments as any[]).length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                <Paperclip className="w-4 h-4" />
                {(email.attachments as any[]).length} {(email.attachments as any[]).length === 1 ? 'attachment' : 'attachments'}
              </p>
              <div className="space-y-3">
                {(email.attachments as any[]).map((attachment: any, index: number) => {
                  const isPDF = attachment.mimeType === 'application/pdf';
                  const isImage = attachment.mimeType?.startsWith('image/');
                  const embedUrl = attachment.driveFileId 
                    ? `https://drive.google.com/file/d/${attachment.driveFileId}/preview`
                    : null;

                  return (
                    <div key={index} className="border rounded-md overflow-hidden">
                      <div className="flex items-center gap-3 p-3 bg-muted">
                        <FileText className="w-5 h-5 text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {attachment.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {attachment.mimeType || 'Unknown type'}
                          </p>
                        </div>
                        {attachment.webViewLink && (
                          <a
                            href={attachment.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-primary hover:underline flex items-center gap-1 shrink-0"
                            data-testid={`link-attachment-${index}`}
                          >
                            Open
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      
                      {/* Inline preview for PDFs and images */}
                      {embedUrl && (isPDF || isImage) && isExpanded && (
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

          {/* Drive link */}
          {webViewLink && (
            <div className="mt-4">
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
      </div>
    </div>
  );
}
