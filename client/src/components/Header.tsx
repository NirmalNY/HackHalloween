import { Mail } from "lucide-react";

export default function Header() {
  return (
    <header className="border-b border-border bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-md">
              <Mail className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-semibold text-foreground" data-testid="text-app-title">
                Golden Email Manager
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Manage your emails with AI-powered automation and Google Drive integration
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium text-foreground" data-testid="text-welcome-message">
              Welcome IT Admin
            </p>
            <p className="text-sm text-muted-foreground">
              Nirmal Malhotra
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
