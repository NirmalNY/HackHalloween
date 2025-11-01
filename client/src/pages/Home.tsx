import { useState } from "react";
import Header from "@/components/Header";
import CreateInboxCard from "@/components/CreateInboxCard";
import SendEmailCard from "@/components/SendEmailCard";
import InboxDetailsCard from "@/components/InboxDetailsCard";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  
  // TODO: remove mock functionality - this will be replaced with real API calls
  const [inbox, setInbox] = useState<{
    id: string;
    email: string;
    domain?: string;
    createdAt: string;
  } | null>(null);

  const handleCreateInbox = async () => {
    setIsCreating(true);
    console.log('Creating inbox...');
    
    // TODO: remove mock functionality - simulate API call
    setTimeout(() => {
      const mockInbox = {
        id: `inbox_${Math.random().toString(36).substring(2, 15)}`,
        email: `test-${Date.now()}@agentmail.app`,
        domain: 'agentmail.app',
        createdAt: new Date().toISOString(),
      };
      
      setInbox(mockInbox);
      setIsCreating(false);
      
      toast({
        title: "Inbox created successfully!",
        description: `Your new inbox: ${mockInbox.email}`,
      });
    }, 1500);
  };

  const handleSendEmail = async (data: { to: string; subject: string; body: string }) => {
    setIsSending(true);
    console.log('Sending email...', data);
    
    // TODO: remove mock functionality - simulate API call
    setTimeout(() => {
      setIsSending(false);
      
      toast({
        title: "Email sent successfully!",
        description: `Test email sent to ${data.to}`,
      });
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <CreateInboxCard 
            onCreateInbox={handleCreateInbox}
            isCreating={isCreating}
          />
          <SendEmailCard 
            onSendEmail={handleSendEmail}
            isSending={isSending}
            hasInbox={inbox !== null}
          />
        </div>

        {inbox && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-foreground">Your Inbox</h2>
            <InboxDetailsCard inbox={inbox} />
          </div>
        )}

        {!inbox && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              Create an inbox to get started with AgentMail SDK
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
