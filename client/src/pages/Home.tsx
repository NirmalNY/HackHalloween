import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import Header from "@/components/Header";
import SendEmailCard from "@/components/SendEmailCard";
import InboxDetailsCard from "@/components/InboxDetailsCard";
import EmailListCard from "@/components/EmailListCard";
import EmailDetailCard from "@/components/EmailDetailCard";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { type Inbox, type Email, type DriveEmail } from "@shared/schema";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Cloud, Sparkles, Shield, X, Plus } from "lucide-react";

export default function Home() {
  const { toast } = useToast();
  const [selectedEmail, setSelectedEmail] = useState<Email | DriveEmail | null>(null);
  const [useDriveAsSource, setUseDriveAsSource] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [isVerifiedEmailsDialogOpen, setIsVerifiedEmailsDialogOpen] = useState(false);
  const [newVerifiedEmail, setNewVerifiedEmail] = useState("");

  useEffect(() => {
    setSelectedEmail(null);
  }, [useDriveAsSource]);

  // Auto-initialize inbox
  const initInboxMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/inboxes/init');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes'] });
    },
  });

  // Fetch inboxes
  const { data: inboxes = [], isLoading: isLoadingInboxes } = useQuery<Inbox[]>({
    queryKey: ['/api/inboxes'],
  });

  const activeInbox = inboxes[0];

  // Auto-initialize inbox if none exists
  useEffect(() => {
    if (!isLoadingInboxes && inboxes.length === 0 && !initInboxMutation.isPending) {
      initInboxMutation.mutate();
    }
  }, [isLoadingInboxes, inboxes.length]);

  // Fetch emails from memory storage
  const { data: emailsFromStorage = [], isLoading: isLoadingStorageEmails } = useQuery<Email[]>({
    queryKey: ['/api/inboxes', activeInbox?.id, 'emails'],
    enabled: !!activeInbox && !useDriveAsSource,
  });

  // Fetch emails from Google Drive
  const { data: emailsFromDrive = [], isLoading: isLoadingDriveEmails } = useQuery<DriveEmail[]>({
    queryKey: ['/api/inboxes', activeInbox?.id, 'emails-from-drive'],
    enabled: !!activeInbox && useDriveAsSource,
  });

  const allEmails = useDriveAsSource ? emailsFromDrive : emailsFromStorage;
  const emails = useDriveAsSource 
    ? allEmails 
    : (allEmails as Email[]).filter(e => e.archived === showArchived);
  const isLoadingEmails = useDriveAsSource ? isLoadingDriveEmails : isLoadingStorageEmails;

  // Create inbox mutation
  const createInboxMutation = useMutation({
    mutationFn: async (domain?: string) => {
      const res = await apiRequest('POST', '/api/inboxes', { domain });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes'] });
      toast({
        title: "Inbox created successfully!",
        description: "Your new inbox is ready to receive emails.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create inbox",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Sync emails mutation
  const syncEmailsMutation = useMutation({
    mutationFn: async (inboxId: string) => {
      const res = await apiRequest('POST', `/api/inboxes/${inboxId}/sync`);
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails-from-drive'] });
      const syncedCount = data.synced || 0;
      const driveSyncedCount = data.driveSync?.filter((r: any) => r.syncedToDrive).length || 0;
      toast({
        title: "Emails synced!",
        description: `${syncedCount} new email${syncedCount !== 1 ? 's' : ''} retrieved${driveSyncedCount > 0 ? ` and ${driveSyncedCount} synced to Google Drive` : ''}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to sync emails",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Send email mutation
  const sendEmailMutation = useMutation({
    mutationFn: async ({ inboxId, data }: { inboxId: string; data: { to: string; subject: string; text: string } }) => {
      const res = await apiRequest('POST', `/api/inboxes/${inboxId}/send`, data);
      return res.json();
    },
    onSuccess: (_data, variables) => {
      toast({
        title: "Email sent successfully!",
        description: `Test email sent to ${variables.data.to}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to send email",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Sync to Drive mutation
  const syncToDriveMutation = useMutation({
    mutationFn: async (emailId: string) => {
      const res = await apiRequest('POST', `/api/emails/${emailId}/sync-to-drive`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails-from-drive'] });
      toast({
        title: "Synced to Google Drive!",
        description: "Email has been saved to your Google Drive.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to sync to Google Drive",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Sync all to Drive mutation
  const syncAllToDriveMutation = useMutation({
    mutationFn: async (inboxId: string) => {
      const res = await apiRequest('POST', `/api/inboxes/${inboxId}/sync-all-to-drive`);
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails-from-drive'] });
      toast({
        title: "Bulk sync completed!",
        description: `${data.synced} email${data.synced !== 1 ? 's' : ''} synced to Google Drive.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to bulk sync",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Toggle auto-reply mutation
  const toggleAutoReplyMutation = useMutation({
    mutationFn: async ({ inboxId, enabled }: { inboxId: string; enabled: boolean }) => {
      const res = await apiRequest('PATCH', `/api/inboxes/${inboxId}/auto-reply`, { enabled });
      return res.json();
    },
    onSuccess: (data: Inbox) => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes'] });
      toast({
        title: data.autoReplyEnabled ? "AI Auto-reply enabled!" : "AI Auto-reply disabled",
        description: data.autoReplyEnabled 
          ? "AI will send personalized confirmation emails when you receive new messages." 
          : "AI auto-reply has been turned off.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update auto-reply",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update verified emails mutation
  const updateVerifiedEmailsMutation = useMutation({
    mutationFn: async ({ inboxId, verifiedEmails }: { inboxId: string; verifiedEmails: string[] }) => {
      const res = await apiRequest('PATCH', `/api/inboxes/${inboxId}/verified-emails`, { verifiedEmails });
      return res.json();
    },
    onSuccess: (data: Inbox) => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes'] });
      toast({
        title: "Verified emails updated",
        description: `${data.verifiedEmails.length} verified email(s) configured`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update verified emails",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Archive email mutation
  const archiveEmailMutation = useMutation({
    mutationFn: async ({ emailId, archived }: { emailId: string; archived: boolean }) => {
      const res = await apiRequest('PATCH', `/api/emails/${emailId}/archive`, { archived });
      return res.json();
    },
    onSuccess: (data: Email) => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
      setSelectedEmail(null);
      toast({
        title: data.archived ? "Email archived" : "Email unarchived",
        description: data.archived 
          ? "Email moved to archive." 
          : "Email restored to inbox.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to archive email",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Mark email as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: async ({ emailId, read }: { emailId: string; read: boolean }) => {
      const res = await apiRequest('PATCH', `/api/emails/${emailId}/read`, { read });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
    },
  });

  // Archive all emails mutation
  const archiveAllEmailsMutation = useMutation({
    mutationFn: async ({ inboxId, archived }: { inboxId: string; archived: boolean }) => {
      const res = await apiRequest('POST', `/api/inboxes/${inboxId}/archive-all`, { archived });
      return res.json();
    },
    onSuccess: (data: { count: number; archived: boolean }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
      setSelectedEmail(null);
      toast({
        title: data.archived ? `${data.count} emails archived` : `${data.count} emails restored`,
        description: data.archived 
          ? "All emails have been moved to archive." 
          : "All emails have been restored to inbox.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to archive emails",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCreateInbox = (domain?: string) => {
    createInboxMutation.mutate(domain);
  };

  const handleSyncEmails = () => {
    if (activeInbox) {
      syncEmailsMutation.mutate(activeInbox.id);
    }
  };

  const handleSendEmail = (data: { to: string; subject: string; body: string }) => {
    if (activeInbox) {
      sendEmailMutation.mutate({
        inboxId: activeInbox.id,
        data: {
          to: data.to,
          subject: data.subject,
          text: data.body,
        },
      });
    }
  };

  const handleSyncToDrive = (emailId: string) => {
    syncToDriveMutation.mutate(emailId);
  };

  const handleSyncAllToDrive = () => {
    if (activeInbox) {
      syncAllToDriveMutation.mutate(activeInbox.id);
    }
  };

  const handleToggleAutoReply = (enabled: boolean) => {
    if (activeInbox) {
      toggleAutoReplyMutation.mutate({ inboxId: activeInbox.id, enabled });
    }
  };

  const handleAddVerifiedEmail = () => {
    if (!activeInbox || !newVerifiedEmail.trim()) return;
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const normalizedEmail = newVerifiedEmail.trim().toLowerCase();
    
    if (!emailRegex.test(normalizedEmail)) {
      toast({
        title: "Invalid email format",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }

    const currentVerifiedEmails = activeInbox.verifiedEmails || [];
    if (currentVerifiedEmails.map(e => e.toLowerCase()).includes(normalizedEmail)) {
      toast({
        title: "Email already exists",
        description: "This email is already in the verified list",
        variant: "destructive",
      });
      return;
    }

    const updatedVerifiedEmails = [...currentVerifiedEmails, normalizedEmail];
    updateVerifiedEmailsMutation.mutate({ 
      inboxId: activeInbox.id, 
      verifiedEmails: updatedVerifiedEmails 
    });
    setNewVerifiedEmail("");
  };

  const handleRemoveVerifiedEmail = (emailToRemove: string) => {
    if (!activeInbox) return;
    
    const currentVerifiedEmails = activeInbox.verifiedEmails || [];
    const updatedVerifiedEmails = currentVerifiedEmails.filter(email => email !== emailToRemove);
    updateVerifiedEmailsMutation.mutate({ 
      inboxId: activeInbox.id, 
      verifiedEmails: updatedVerifiedEmails 
    });
  };

  const handleArchive = (emailId: string, archived: boolean) => {
    archiveEmailMutation.mutate({ emailId, archived });
  };

  const handleToggleView = () => {
    setShowArchived(!showArchived);
    setSelectedEmail(null);
  };

  const handleSelectEmail = (email: Email | DriveEmail) => {
    setSelectedEmail(email);
    // Mark email as read if it's unread and from database (not Drive)
    if ('read' in email && !email.read && !useDriveAsSource) {
      markAsReadMutation.mutate({ emailId: email.id, read: true });
    }
  };

  const handleArchiveAll = (archived: boolean) => {
    if (activeInbox) {
      archiveAllEmailsMutation.mutate({ inboxId: activeInbox.id, archived });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!activeInbox ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              {initInboxMutation.isPending || isLoadingInboxes ? "Initializing your inbox..." : "Loading..."}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <InboxDetailsCard 
                inbox={{
                  id: activeInbox.agentmailInboxId,
                  email: activeInbox.email,
                  domain: activeInbox.domain || undefined,
                  createdAt: activeInbox.createdAt.toString(),
                }}
              />
              <SendEmailCard 
                onSendEmail={handleSendEmail}
                isSending={sendEmailMutation.isPending}
                hasInbox={true}
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 bg-card rounded-md border">
                <Cloud className="h-5 w-5 text-muted-foreground" />
                <div className="flex-1">
                  <Label htmlFor="drive-source" className="text-sm font-medium">
                    Use Google Drive as data source
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Fetch emails from Google Drive instead of memory storage
                  </p>
                </div>
                <Switch
                  id="drive-source"
                  checked={useDriveAsSource}
                  onCheckedChange={setUseDriveAsSource}
                  data-testid="switch-drive-source"
                />
              </div>

              <div className="flex items-center gap-3 p-4 bg-card rounded-md border">
                <Sparkles className="h-5 w-5 text-muted-foreground" />
                <div className="flex-1">
                  <Label htmlFor="auto-reply" className="text-sm font-medium">
                    AI Auto-reply
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Automatically send personalized confirmation emails when you receive messages
                  </p>
                </div>
                <Switch
                  id="auto-reply"
                  checked={activeInbox?.autoReplyEnabled ?? false}
                  onCheckedChange={handleToggleAutoReply}
                  disabled={toggleAutoReplyMutation.isPending}
                  data-testid="switch-auto-reply"
                />
              </div>

              <div className="p-4 bg-card rounded-md border">
                <div className="flex items-start gap-3">
                  <Shield className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div className="flex-1">
                    <Label className="text-sm font-medium">
                      Verified Email Whitelist
                    </Label>
                    <p className="text-xs text-muted-foreground mt-1">
                      Only allow emails from verified senders. Unverified senders will receive an automatic rejection message.
                    </p>
                    
                    <Dialog open={isVerifiedEmailsDialogOpen} onOpenChange={setIsVerifiedEmailsDialogOpen}>
                      <DialogTrigger asChild>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="mt-3"
                          data-testid="button-manage-verified-emails"
                        >
                          <Shield className="h-4 w-4 mr-2" />
                          Manage Whitelist
                          {activeInbox && activeInbox.verifiedEmails.length > 0 && (
                            <Badge variant="secondary" className="ml-2">
                              {activeInbox.verifiedEmails.length}
                            </Badge>
                          )}
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[500px]">
                        <DialogHeader>
                          <DialogTitle>Verified Email Whitelist</DialogTitle>
                          <DialogDescription>
                            Add email addresses that are allowed to interact with this inbox. Leave empty to accept all emails.
                          </DialogDescription>
                        </DialogHeader>
                        
                        <div className="space-y-4 mt-4">
                          <div className="flex gap-2">
                            <Input
                              type="email"
                              placeholder="email@example.com"
                              value={newVerifiedEmail}
                              onChange={(e) => setNewVerifiedEmail(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddVerifiedEmail();
                                }
                              }}
                              data-testid="input-verified-email"
                            />
                            <Button 
                              onClick={handleAddVerifiedEmail}
                              disabled={updateVerifiedEmailsMutation.isPending}
                              data-testid="button-add-verified-email"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                          
                          {activeInbox && activeInbox.verifiedEmails.length > 0 ? (
                            <div className="space-y-2 max-h-[300px] overflow-y-auto">
                              {activeInbox.verifiedEmails.map((email) => (
                                <div 
                                  key={email}
                                  className="flex items-center justify-between p-2 bg-muted rounded-md"
                                  data-testid={`verified-email-${email}`}
                                >
                                  <span className="text-sm">{email}</span>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleRemoveVerifiedEmail(email)}
                                    disabled={updateVerifiedEmailsMutation.isPending}
                                    data-testid={`button-remove-verified-email-${email}`}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground text-center py-4">
                              No verified emails configured. All senders are allowed.
                            </p>
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6">
              <EmailListCard
                emails={emails}
                onSync={handleSyncEmails}
                onSyncToDrive={handleSyncToDrive}
                onSyncAllToDrive={handleSyncAllToDrive}
                isSyncing={syncEmailsMutation.isPending}
                isSyncingToDrive={syncToDriveMutation.isPending || syncAllToDriveMutation.isPending}
                selectedEmailId={selectedEmail?.id}
                onSelectEmail={handleSelectEmail}
                onArchive={handleArchive}
                onArchiveAll={handleArchiveAll}
                showArchived={showArchived}
                onToggleView={handleToggleView}
              />
              
              {selectedEmail && (
                <EmailDetailCard
                  email={selectedEmail}
                  onClose={() => setSelectedEmail(null)}
                  onSyncToDrive={handleSyncToDrive}
                  isSyncingToDrive={syncToDriveMutation.isPending}
                />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
