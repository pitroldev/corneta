import { PLATFORM_LOGOS, type PlatformId } from "../_components/platform-logos";

export function Logo({ id }: { id: PlatformId }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d={PLATFORM_LOGOS[id]} />
    </svg>
  );
}
