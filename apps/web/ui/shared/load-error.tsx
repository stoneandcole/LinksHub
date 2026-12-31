"use client";

import { Button } from "@dub/ui";
import { useLayoutEffect, useRef, useState } from "react";
import { Callout } from "./callout";

type RetryProps = {
  onRetry: () => Promise<unknown>;
  /** Called when the button goes away while focused, so focus isn't lost. */
  restoreFocus: () => void;
};

export function LoadError({
  message,
  onRetry,
  restoreFocus,
}: { message: string } & (RetryProps | { [K in keyof RetryProps]?: never })) {
  return (
    <Callout variant="error">
      {/* Only the message is in the alert, so button changes aren't announced */}
      <p role="alert">{message}</p>
      {onRetry && <RetryButton onRetry={onRetry} restoreFocus={restoreFocus} />}
    </Callout>
  );
}

function RetryButton({ onRetry, restoreFocus }: RetryProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  // Only tracks presses: SWR's background retries leave the label alone
  const [retrying, setRetrying] = useState(false);

  const restoreFocusRef = useRef(restoreFocus);
  restoreFocusRef.current = restoreFocus;

  useLayoutEffect(() => {
    const button = ref.current;
    return () => {
      // Wait for the replacement content to be on the page
      if (button && document.activeElement === button)
        queueMicrotask(() => restoreFocusRef.current());
    };
  }, []);

  return (
    <Button
      ref={ref}
      type="button"
      variant="secondary"
      className="mt-2 h-8 w-fit px-3 aria-disabled:cursor-default"
      text={retrying ? "Retrying..." : "Try again"}
      // Not `disabled`, which would drop keyboard focus
      aria-disabled={retrying}
      onClick={async () => {
        if (pending.current) return;
        pending.current = true;
        setRetrying(true);
        // A failure shows up as the error staying; just reset the button
        await onRetry().catch(() => {});
        pending.current = false;
        setRetrying(false);
      }}
    />
  );
}
