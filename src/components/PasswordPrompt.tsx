import { useState } from "react";
import { showError, showSuccess } from "@/lib/toast";

const CORRECT_PASSWORD = "Best1995##";

interface PasswordPromptProps {
  onUnlock: () => void;
}

export default function PasswordPrompt({ onUnlock }: PasswordPromptProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === CORRECT_PASSWORD) {
      showSuccess("Access granted");
      onUnlock();
    } else {
      setError(true);
      showError("Wrong password");
      setPassword("");
    }
  };

  return (
    
    <div className="fixed inset-0 bg-background/95 backdrop-blur z-50 flex items-center justify-center">
      <div className="bg-card p-8 rounded-xl shadow-2xl w-full max-w-md border border-border mx-4">
        <h2 className="text-2xl font-bold mb-6 text-center">🏢 Management Mode Activated — Staff Only</h2>
        <p className="text-center text-muted-foreground mb-6">Enter password to continue</p>
        <form onSubmit={handleSubmit}>
          <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError(false); }} placeholder="Password" className="w-full p-3 border border-input rounded-md bg-background mb-4 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary" autoFocus />
          {error && <p className="text-destructive text-sm text-center mb-4">Incorrect password</p>}
          <button type="submit" className="w-full bg-primary text-primary-foreground font-medium py-3 px-4 rounded-md hover:opacity-90 transition">Unlock</button>
        </form>
        <p className="text-xs text-muted-foreground mt-6 text-center">Contact support if you forgot the password</p>
      </div>
    </div>
  );
}
