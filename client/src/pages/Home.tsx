import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import Header from "@/components/Header";
import CreateInboxCard from "@/components/CreateInboxCard";
import SendEmailCard from "@/components/SendEmailCard";
import InboxDetailsCard from "@/components/InboxDetailsCard";
import EmailListCard from "@/components/EmailListCard";
import EmailDetailCard from "@/components/EmailDetailCard";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { type Inbox, type Email } from "@shared/schema";

export default function Home() {
  const { toast } = useToast();
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);

  // Fetch inboxes
  const { data: inboxes = [], isLoading: isLoadingInboxes } = useQuery<Inbox[]>({
    queryKey: ['/api/inboxes'],
  });

  const activeInbox = inboxes[0];

  // Fetch emails for active inbox
  const { data: emails = [], isLoading: isLoadingEmails } = useQuery<Email[]>({
    queryKey: ['/api/inboxes', activeInbox?.id, 'emails'],
    enabled: !!activeInbox,
  });

  // Create inbox mutation
  const createInboxMutation = useMutation({
    mutationFn: async (domain?: string) => {
      return apiRequest('/api/inboxes', {
        method: 'POST',
        body: JSON.stringify({ domain }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes'] });
      toast({
        title: "Inbox created successfully!",
        description: "Your new AgentMail inbox is ready to receive emails.",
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
      return apiRequest(`/api/inboxes/${inboxId}/sync`, {
        method: 'POST',
      });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
      toast({
        title: "Emails synced!",
        description: `${data.synced} new email${data.synced !== 1 ? 's' : ''} retrieved.`,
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
      return apiRequest(`/api/inboxes/${inboxId}/send`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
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
      return apiRequest(`/api/emails/${emailId}/sync-to-drive`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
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
      return apiRequest(`/api/inboxes/${inboxId}/sync-all-to-drive`, {
        method: 'POST',
      });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/inboxes', activeInbox?.id, 'emails'] });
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

  const handleCreateInbox = () => {
    createInboxMutation.mutate();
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

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!activeInbox ? (
          <div className="max-w-2xl mx-auto">
            <CreateInboxCard 
              onCreateInbox={handleCreateInbox}
              isCreating={createInboxMutation.isPending}
            />
            <div className="text-center py-12">
              <p className="text-muted-foreground">
                Create an inbox to get started with AgentMail SDK
              </p>
            </div>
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

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <EmailListCard
                  emails={emails}
                  onSync={handleSyncEmails}
                  onSyncToDrive={handleSyncToDrive}
                  onSyncAllToDrive={handleSyncAllToDrive}
                  isSyncing={syncEmailsMutation.isPending}
                  isSyncingToDrive={syncToDriveMutation.isPending || syncAllToDriveMutation.isPending}
                  selectedEmailId={selectedEmail?.id}
                  onSelectEmail={setSelectedEmail}
                />
              </div>
              
              {selectedEmail && (
                <div>
                  <EmailDetailCard
                    email={selectedEmail}
                    onClose={() => setSelectedEmail(null)}
                    onSyncToDrive={handleSyncToDrive}
                    isSyncingToDrive={syncToDriveMutation.isPending}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
