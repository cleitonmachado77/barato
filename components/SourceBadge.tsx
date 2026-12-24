import type { Source } from "@/lib/types";

export function SourceBadge({ source }: { source: Source }) {
  if (source === "facebook") {
    return (
      <span className="badge fb" title="Facebook Marketplace">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sources/facebook.svg" alt="Facebook Marketplace" />
      </span>
    );
  }
  if (source === "olx") {
    return (
      <span className="badge olx" title="OLX">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sources/olx.svg" alt="OLX" />
      </span>
    );
  }
  return <span className="badge new">Nova</span>;
}
