"use client";

import { Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useState, type ReactNode } from "react";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Button } from "@/components/ui/button";

export function WorkspaceShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  return (
    <div className="min-h-screen">
      <Sidebar isOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <div className="min-w-0 lg:pl-[250px]">
        <header className="sticky top-0 z-20 border-b bg-background/95 px-4 backdrop-blur md:px-8">
          <div className="flex min-h-[76px] items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-3">
              <Button
                aria-label="Open navigation"
                className="lg:hidden"
                onClick={() => setMobileNavOpen(true)}
                size="icon"
                variant="outline"
              >
                <Menu aria-hidden="true" className="h-4 w-4" />
              </Button>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">IT Operations</p>
                <h1 className="text-xl font-bold tracking-tight">{title}</h1>
                <p className="mt-0.5 hidden text-xs text-slate-500 sm:block">{description}</p>
              </div>
            </div>
            <Button
              aria-label="Toggle color theme"
              className="relative"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              size="icon"
              variant="outline"
            >
              <Sun aria-hidden="true" className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon aria-hidden="true" className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            </Button>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
