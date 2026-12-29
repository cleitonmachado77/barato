"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PartIcon } from "@/components/PartIcon";
import type { BuildPick, PartId } from "@/lib/types";

function StepThumb({ part, image }: { part: PartId; image: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = Boolean(image) && failed !== image;
  return (
    <span className={`time-thumb ${showImage ? "has-image" : ""}`}>
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image!} alt="" referrerPolicy="no-referrer" onError={() => setFailed(image)} />
      ) : (
        <PartIcon part={part} />
      )}
      <span className="time-check">
        <Icon name="check" />
      </span>
    </span>
  );
}

export function BuildStep({
  part,
  name,
  pick,
  active,
  locked,
  skipped,
  lockedHint,
  onOpen,
  onRemove,
}: {
  part: PartId;
  name: string;
  pick?: BuildPick;
  active: boolean;
  locked: boolean;
  skipped: boolean;
  lockedHint?: string;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const done = Boolean(pick) && !locked;
  return (
    <div
      className={`time-item ${active ? "active" : ""} ${done ? "done" : ""} ${locked ? "locked" : ""}`}
      title={locked ? lockedHint : undefined}
    >
      <button
        type="button"
        className="time-go"
        disabled={locked}
        aria-label={locked ? `${name} bloqueado` : undefined}
        title={pick && !locked ? pick.listing.title : undefined}
        onClick={onOpen}
      >
        {done && pick ? (
          <StepThumb part={part} image={pick.listing.image} />
        ) : (
          <span className="time-thumb">
            <PartIcon part={part} />
          </span>
        )}
        <span className="time-text">
          <b>
            {locked ? <Icon name="lock" /> : null}
            {name}
          </b>
          {pick ? (
            <>
              <small className="time-product">{pick.listing.title}</small>
              <span className="time-price">{pick.listing.priceLabel}</span>
            </>
          ) : skipped ? (
            <small>Pulado</small>
          ) : null}
        </span>
      </button>
      {done ? (
        <button type="button" className="time-remove" aria-label={`Remover ${name}`} title={`Remover ${name}`} onClick={onRemove}>
          <Icon name="close" />
        </button>
      ) : null}
    </div>
  );
}
