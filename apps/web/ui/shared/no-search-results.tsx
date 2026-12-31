/**
 * Keep this mounted and toggle `show`: screen readers only announce changes
 * to a live region that is already on the page.
 */
export function NoSearchResults({
  show,
  message,
}: {
  show: boolean;
  message: string;
}) {
  return (
    <div
      role="status"
      className={
        show
          ? "rounded-lg border border-neutral-200 px-4 py-10 text-center text-sm text-neutral-600"
          : "sr-only"
      }
    >
      {show ? message : null}
    </div>
  );
}
