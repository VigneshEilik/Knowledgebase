"use client";

import { ChevronsUpDown, LogOut, Monitor, Moon, Settings, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Dropdown, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui/dropdown";
import { Avatar } from "@/components/ui/misc";
import { getSupabase } from "@/lib/supabase";
import { applyTheme, getThemePref, type ThemePref } from "@/lib/theme";
import { useWorkspace } from "@/lib/workspace";

const THEMES: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export default function UserMenu() {
  const { me } = useWorkspace();
  const router = useRouter();
  const [theme, setTheme] = useState<ThemePref>("system");

  useEffect(() => setTheme(getThemePref()), []);

  if (!me) return null;

  return (
    <Dropdown
      side="top"
      className="w-full"
      trigger={({ toggle }) => (
        <button onClick={toggle} className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-surface-2">
          <Avatar label={me.email} />
          <span className="min-w-0 flex-1 truncate text-sm">{me.email}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted" />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>Theme</MenuLabel>
          <div className="grid grid-cols-3 gap-1 px-1 pb-1">
            {THEMES.map((t) => (
              <button
                key={t.value}
                onClick={() => {
                  applyTheme(t.value);
                  setTheme(t.value);
                }}
                className={`flex flex-col items-center gap-1 rounded-lg py-2 text-xs transition-colors ${
                  theme === t.value ? "bg-primary-soft font-medium text-primary" : "text-muted hover:bg-surface-2"
                }`}
              >
                <t.icon className="size-4" /> {t.label}
              </button>
            ))}
          </div>
          <MenuSeparator />
          <MenuItem
            icon={Settings}
            onClick={() => {
              close();
              router.push("/settings");
            }}
          >
            Settings
          </MenuItem>
          <MenuItem
            icon={LogOut}
            danger
            onClick={async () => {
              close();
              await getSupabase().auth.signOut();
              router.replace("/login");
            }}
          >
            Sign out
          </MenuItem>
        </>
      )}
    </Dropdown>
  );
}
