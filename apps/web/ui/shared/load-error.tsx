"use client";

import { Button } from "@dub/ui";
import { Callout } from "./callout";

export function LoadError({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div role="alert">
      <Callout variant="error">
        <p>{message}</p>
        {onRetry && (
          <Button
            type="button"
            variant="secondary"
            className="mt-2 h-8 w-fit px-3"
            text={retrying ? "Retrying..." : "Try again"}
            onClick={onRetry}
          />
        )}
      </Callout>
    </div>
  );
}
