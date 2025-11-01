import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Inbox, Loader2 } from "lucide-react";

interface CreateInboxCardProps {
  onCreateInbox: () => void;
  isCreating: boolean;
}

export default function CreateInboxCard({ onCreateInbox, isCreating }: CreateInboxCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Inbox className="w-5 h-5 text-primary" />
          <CardTitle className="text-lg font-medium">Create New Inbox</CardTitle>
        </div>
        <CardDescription>
          Generate a new email inbox using the AgentMail API
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button 
          onClick={onCreateInbox}
          disabled={isCreating}
          className="w-full sm:w-auto"
          data-testid="button-create-inbox"
        >
          {isCreating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Creating Inbox...
            </>
          ) : (
            'Create Inbox'
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
