import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Inbox, Loader2 } from "lucide-react";

interface CreateInboxCardProps {
  onCreateInbox: (domain?: string) => void;
  isCreating: boolean;
}

export default function CreateInboxCard({ onCreateInbox, isCreating }: CreateInboxCardProps) {
  const [customDomain, setCustomDomain] = useState("");

  const handleCreate = () => {
    onCreateInbox(customDomain.trim() || undefined);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Inbox className="w-5 h-5 text-primary" />
          <CardTitle className="text-lg font-medium">Create New Inbox</CardTitle>
        </div>
        <CardDescription>
          Generate a new email inbox with an optional custom domain
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="custom-domain" className="text-sm font-medium">
            Custom Domain (Optional)
          </Label>
          <Input
            id="custom-domain"
            type="text"
            placeholder="e.g., halloweenyc"
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            disabled={isCreating}
            data-testid="input-custom-domain"
          />
          <p className="text-xs text-muted-foreground">
            Leave empty for a random email, or enter a custom domain like "halloweenyc"
          </p>
        </div>
        <Button 
          onClick={handleCreate}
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
