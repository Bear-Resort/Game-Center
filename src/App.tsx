import { useStore } from "@nanostores/react";

import { LeaveConfirmDialog } from "@/components/LeaveConfirmDialog";
import { TopBar } from "@/components/TopBar";
import { Toaster } from "@/components/ui/sonner";
import { Hub } from "@/pages/Hub";
import { Lobby } from "@/pages/Lobby";
import { Play } from "@/pages/Play";
import { router } from "@/lib/router";

export default function App() {
  const page = useStore(router);

  let content = <Hub />;
  if (page?.route === "room") {
    content = <Lobby code={page.params.code} />;
  } else if (page?.route === "play") {
    content = <Play code={page.params.code} />;
  }

  const playLocked = page?.route === "play";

  return (
    <div
      className={
        playLocked
          ? "flex h-svh flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,_color-mix(in_oklab,var(--secondary)_55%,transparent),_transparent_55%),linear-gradient(to_bottom,var(--background),color-mix(in_oklab,var(--muted)_70%,var(--background)))]"
          : "min-h-svh bg-[radial-gradient(ellipse_at_top,_color-mix(in_oklab,var(--secondary)_55%,transparent),_transparent_55%),linear-gradient(to_bottom,var(--background),color-mix(in_oklab,var(--muted)_70%,var(--background)))]"
      }
    >
      <TopBar />
      <div className={playLocked ? "min-h-0 flex-1 overflow-hidden" : undefined}>
        {content}
      </div>
      <LeaveConfirmDialog />
      <Toaster />
    </div>
  );
}
