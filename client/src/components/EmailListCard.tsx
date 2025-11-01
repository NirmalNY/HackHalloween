import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Mail, RefreshCw, CloudUpload, CheckCircle2, Cloud, Paperclip, ChevronDown, ChevronRight, Archive, ArchiveX, Inbox } from "lucide-react";
import { useState } from "react";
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
  onArchive?: (emailId: string, archived: boolean) => void;
  onArchiveAll?: (archived: boolean) => void;
  showArchived?: boolean;
  onToggleView?: () => void;
}

export default function EmailListCard({ 
  emails, 
  onSync, 
  onSyncToDrive,
  onSyncAllToDrive,
  isSyncing,
  isSyncingToDrive,
  selectedEmailId,
  onSelectEmail,
  onArchive,
  onArchiveAll,
  showArchived = false,
  onToggleView
}: EmailListCardProps) {
  const [expandedThreads, setExpandedThreads] = useState<Set<string>>(new Set());
  const unsyncedCount = emails.filter(e => !isDriveEmail(e) && !e.syncedToDrive).length;
  const hasDriveEmails = emails.length > 0 && isDriveEmail(emails[0]);

  const toggleThread = (threadKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedThreads(prev => {
      const newSet = new Set(prev);
      if (newSet.has(threadKey)) {
        newSet.delete(threadKey);
      } else {
        newSet.add(threadKey);
      }
      return newSet;
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            {hasDriveEmails ? (
              <Cloud className="w-5 h-5 text-primary" />
            ) : showArchived ? (
              <Archive className="w-5 h-5 text-primary" />
            ) : (
              <Inbox className="w-5 h-5 text-primary" />
            )}
            <CardTitle className="text-lg font-medium">
              {hasDriveEmails ? 'Emails from Google Drive' : showArchived ? 'Archived Emails' : 'Inbox'}
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {!hasDriveEmails && onArchiveAll && emails.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onArchiveAll(!showArchived)}
                data-testid="button-archive-all"
              >
                {showArchived ? (
                  <>
                    <ArchiveX className="w-4 h-4 mr-2" />
                    Restore All
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4 mr-2" />
                    Archive All
                  </>
                )}
              </Button>
            )}
            {!hasDriveEmails && onToggleView && (
              <Button
                variant="outline"
                size="sm"
                onClick={onToggleView}
                data-testid="button-toggle-view"
              >
                {showArchived ? (
                  <>
                    <Inbox className="w-4 h-4 mr-2" />
                    View Inbox
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4 mr-2" />
                    View Archive
                  </>
                )}
              </Button>
            )}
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
            ? showArchived 
              ? "No archived emails yet." 
              : "No emails received yet. Send an email to your inbox to see it here."
            : `${emails.length} email${emails.length !== 1 ? 's' : ''} ${showArchived ? 'archived' : 'received'}`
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
            {Array.from(groupEmailsByThread(emails).entries()).map(([threadKey, threadEmails]) => {
              const email = threadEmails[0]; // Show the most recent email in the thread
              const isDrive = isDriveEmail(email);
              const isExpanded = expandedThreads.has(threadKey);
              const hasMultipleMessages = threadEmails.length > 1;
              const isUnread = !isDrive && !email.read;
              
              return (
                <div key={threadKey} className="space-y-1">
                  {/* Main thread item */}
                  <div
                    className={`p-4 rounded-md border hover-elevate cursor-pointer ${
                      selectedEmailId === email.id 
                        ? 'bg-accent border-accent-border' 
                        : isUnread
                          ? 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/40'
                          : 'bg-background'
                    }`}
                    onClick={() => onSelectEmail(email)}
                    data-testid={`email-item-${email.id}`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {hasMultipleMessages && (
                            <button
                              onClick={(e) => toggleThread(threadKey, e)}
                              className="flex items-center text-muted-foreground hover:text-foreground"
                              data-testid={`button-toggle-thread-${email.id}`}
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <span className={`text-sm truncate ${isUnread ? 'font-semibold text-foreground' : 'font-medium text-foreground'}`}>
                            {email.from}
                          </span>
                          {hasMultipleMessages && (
                            <Badge 
                              variant="secondary" 
                              className="text-xs flex-shrink-0 cursor-pointer hover-elevate"
                              onClick={(e) => toggleThread(threadKey, e)}
                              data-testid={`badge-thread-count-${email.id}`}
                            >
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
                        <p className={`text-sm truncate ${isUnread ? 'font-bold text-foreground' : 'font-medium text-foreground'}`}>
                          {email.subject}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs text-muted-foreground">
                          {isDriveEmail(email) ? new Date(email.date).toLocaleDateString() : new Date(email.receivedAt).toLocaleDateString()}
                        </span>
                        {!isDrive && onArchive && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onArchive(email.id, !email.archived);
                                }}
                                data-testid={email.archived ? `button-unarchive-${email.id}` : `button-archive-${email.id}`}
                                className="h-8 w-8"
                              >
                                {email.archived ? (
                                  <ArchiveX className="w-4 h-4" />
                                ) : (
                                  <Archive className="w-4 h-4" />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {email.archived ? 'Move to Inbox' : 'Archive'}
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                    {(isDriveEmail(email) ? email.content : (email.body || email.htmlBody)) && (
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {isDriveEmail(email) ? email.content : (email.body || email.htmlBody)}
                      </p>
                    )}
                    {!isDrive && !email.syncedToDrive && (
                      <div className="flex items-center gap-2 mt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSyncToDrive(email.id);
                          }}
                          disabled={isSyncingToDrive}
                          data-testid={`button-sync-to-drive-${email.id}`}
                        >
                          <CloudUpload className="w-3 h-3 mr-2" />
                          Sync to Drive
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Expanded thread messages */}
                  {isExpanded && threadEmails.slice(1).map((threadEmail) => {
                    const isThreadDrive = isDriveEmail(threadEmail);
                    return (
                      <div
                        key={threadEmail.id}
                        className={`ml-6 p-3 rounded-md border hover-elevate cursor-pointer ${
                          selectedEmailId === threadEmail.id ? 'bg-accent border-accent-border' : 'bg-muted'
                        }`}
                        onClick={() => onSelectEmail(threadEmail)}
                        data-testid={`email-item-${threadEmail.id}`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-medium text-foreground truncate">
                                {threadEmail.from}
                              </span>
                              {threadEmail.attachments && Array.isArray(threadEmail.attachments) && (threadEmail.attachments as any[]).length > 0 && (
                                <Badge variant="outline" className="text-xs flex-shrink-0">
                                  <Paperclip className="w-3 h-3 mr-1" />
                                  {(threadEmail.attachments as any[]).length}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              {isThreadDrive ? threadEmail.content : (threadEmail.body || threadEmail.htmlBody)}
                            </p>
                          </div>
                          <span className="text-xs text-muted-foreground flex-shrink-0">
                            {isThreadDrive ? new Date(threadEmail.date).toLocaleDateString() : new Date(threadEmail.receivedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
