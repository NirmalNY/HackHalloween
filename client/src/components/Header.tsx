import { Mail } from "lucide-react";

export default function Header() {
  return (
    <header className="border-b border-border bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-md">
            <Mail className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-semibold text-foreground" data-testid="text-app-title">
              AgentMail SDK Dashboard
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Create inboxes and send test emails with the AgentMail API
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
