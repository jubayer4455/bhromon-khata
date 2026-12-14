import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSavedTheme, toggleSavedTheme, type AppTheme } from "@/lib/theme";

interface ThemeToggleButtonProps {
  className?: string;
}

export function ThemeToggleButton({ className }: ThemeToggleButtonProps) {
  const [theme, setTheme] = useState<AppTheme>(() => getSavedTheme());

  const handleToggle = () => {
    const next = toggleSavedTheme();
    setTheme(next);
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label={theme === "dark" ? "লাইট মোড চালু করুন" : "ডার্ক মোড চালু করুন"}
      title={theme === "dark" ? "লাইট মোড" : "ডার্ক মোড"}
      onClick={handleToggle}
      className={className}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      <span className="sr-only">থিম পরিবর্তন</span>
    </Button>
  );
}
