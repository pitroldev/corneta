import { PlatformGlyph } from "../../components/ui";
import type { SessionPlatform } from "../../lib/types";
import { cn } from "../../lib/utils";

/** Where a live went; the names are for whoever cannot see the icons. */
export function LivePlatforms({
  platforms,
  size,
  className,
}: {
  platforms: readonly SessionPlatform[];
  size: number;
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-1.5", className)}>
      <span className="sr-only">
        {platforms.map((platform) => platform.name).join(", ")}
      </span>
      {platforms.map((platform) => (
        <PlatformGlyph key={platform.id} id={platform.platformId} size={size} />
      ))}
    </span>
  );
}
