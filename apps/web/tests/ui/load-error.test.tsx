// @vitest-environment happy-dom
import { act, createElement, forwardRef } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FoldersPageClient } from "../../app/app.dub.co/(dashboard)/[slug]/links/folders/page-client";
import TagsPage from "../../app/app.dub.co/(dashboard)/[slug]/links/tags/page-client";
import LinksContainer from "../../ui/links/links-container";
import { LoadError } from "../../ui/shared/load-error";
import { SearchBox } from "../../ui/shared/search-box";

const state = vi.hoisted(() => ({
  links: {} as Record<string, any>,
  tags: {} as Record<string, any>,
  folders: {} as Record<string, any>,
}));

const stub = vi.hoisted(() => (text: string) => () => text);

vi.mock("@dub/ui", async () => {
  const { createElement, forwardRef } = await import("react");
  return {
    Button: forwardRef(({ text, variant, ...props }: any, ref) =>
      createElement("button", { ...props, ref }, text),
    ),
    CardList: Object.assign(stub("[list]"), { Card: stub("") }),
    PaginationControls: stub(""),
    LoadingSpinner: stub(""),
    usePagination: () => ({ pagination: { pageIndex: 1 } }),
    useRouterStuff: () => ({
      searchParams: new URLSearchParams(),
      queryParams: vi.fn(),
    }),
    CircleCheck: stub(""),
    CircleInfo: stub(""),
    TriangleWarning: stub(""),
  };
});
vi.mock("@dub/ui/icons", () => ({
  CircleXmark: stub(""),
  CursorRays: stub(""),
  Hyperlink: stub(""),
  Magnifier: stub(""),
  Tag: stub(""),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/swr/use-links", () => ({ default: () => state.links }));
vi.mock("@/lib/swr/use-links-count", () => ({ default: () => ({}) }));
vi.mock("@/lib/swr/use-tags", () => ({ default: () => state.tags }));
vi.mock("@/lib/swr/use-link-tags-count", () => ({
  useLinkTagsCount: () => ({}),
}));
vi.mock("@/lib/swr/use-folders", () => ({ default: () => state.folders }));
vi.mock("@/lib/swr/use-folders-count", () => ({ default: () => ({}) }));
vi.mock("@/lib/swr/use-current-folder-id", () => ({ default: () => ({}) }));
vi.mock("@/lib/swr/use-workspace", () => ({ default: () => ({}) }));
vi.mock("@/lib/folder/constants", () => ({ unsortedLinks: {} }));
vi.mock("@/lib/zod/schemas/tags", () => ({ TAGS_MAX_PAGE_SIZE: 100 }));
vi.mock("@/lib/zod/schemas/folders", () => ({ FOLDERS_MAX_PAGE_SIZE: 50 }));
vi.mock("@/ui/links/link-card", () => ({ LinkCard: stub("") }));
vi.mock("@/ui/links/link-card-placeholder", () => ({ default: stub("") }));
vi.mock("@/ui/links/link-selection-provider", () => ({
  LinkSelectionProvider: ({ children }: any) => children,
}));
vi.mock("@/ui/links/links-display-provider", async () => {
  const { createContext } = await import("react");
  return { LinksDisplayContext: createContext({}) };
});
vi.mock("@/ui/links/links-toolbar", () => ({ LinksToolbar: stub("") }));
vi.mock("@/ui/folders/folder-card", () => ({ FolderCard: stub("") }));
vi.mock("@/ui/folders/folder-card-placeholder", () => ({
  FolderCardPlaceholder: stub(""),
}));
vi.mock("@/ui/modals/add-folder-modal", () => ({ useAddFolderModal: vi.fn() }));
vi.mock("@/ui/modals/add-edit-tag-modal", () => ({
  useAddEditTagModal: () => ({
    AddEditTagModal: stub(""),
    AddTagButton: stub(""),
  }),
}));
vi.mock("@/ui/shared/animated-empty-state", () => ({
  AnimatedEmptyState: stub(""),
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const pages = [
  {
    name: "links",
    Page: forwardRef(() =>
      createElement(LinksContainer, { CreateLinkButton: () => null as any }),
    ),
    recovered: { links: [] },
    focused: '[role="region"][aria-label="Links"]',
  },
  {
    name: "tags",
    Page: TagsPage,
    recovered: { tags: [] },
    focused: 'input[type="text"]',
  },
  {
    name: "folders",
    Page: FoldersPageClient,
    recovered: { folders: [] },
    focused: 'input[type="text"]',
  },
] as const;

describe.each(pages)("$name retry", ({ name, Page, recovered, focused }) => {
  let finish: () => void;
  let mutate: ReturnType<typeof vi.fn>;

  const render = () => act(() => root.render(createElement(Page as any)));
  const button = () =>
    [...container.querySelectorAll("button")].find((b) =>
      /Try again|Retrying/.test(b.textContent!),
    )!;
  const alert = () => container.querySelector('[role="alert"]')!;

  beforeEach(() => {
    mutate = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    state[name] = { error: { status: 500 }, mutate };
    render();
  });

  it("keeps the button out of the alert", () => {
    expect(alert().textContent).toContain(`We couldn't load your ${name}.`);
    expect(alert().querySelector("button")).toBeNull();
    expect(button().textContent).toBe("Try again");
  });

  it("sends one request per press and shows progress", async () => {
    const message = alert().textContent;
    button().focus();
    act(() => {
      button().click();
      button().click();
    });
    act(() => button().click());

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(button().textContent).toBe("Retrying...");
    expect(button().getAttribute("aria-disabled")).toBe("true");
    expect(button().disabled).toBe(false);
    expect(document.activeElement).toBe(button());
    expect(alert().textContent).toBe(message);

    // The request fails again
    await act(async () => finish());
    expect(button().textContent).toBe("Try again");
    act(() => button().click());
    expect(mutate).toHaveBeenCalledTimes(2);
  });

  it("does not change during a background retry", () => {
    const before =
      container.querySelector('[role="alert"]')!.parentElement!.innerHTML;
    state[name] = { ...state[name], isValidating: true };
    render();
    expect(alert().parentElement!.innerHTML).toBe(before);
  });

  it("moves focus to the content after a successful retry", async () => {
    button().focus();
    act(() => button().click());
    state[name] = { ...recovered, mutate };
    await act(async () => {
      render();
      finish();
    });
    expect(alert()).toBeNull();
    expect(document.activeElement).toBe(container.querySelector(focused));
  });

  it("leaves focus alone if the user has moved on", async () => {
    const elsewhere = document.body.appendChild(
      document.createElement("button"),
    );
    button().focus();
    act(() => button().click());
    elsewhere.focus();
    state[name] = { ...recovered, mutate };
    await act(async () => {
      render();
      finish();
    });
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });
});

describe("links region", () => {
  const region = () => container.querySelector<HTMLElement>('[role="region"]')!;
  const render = () =>
    act(() =>
      root.render(
        createElement(LinksContainer, {
          CreateLinkButton: () => null as any,
        }),
      ),
    );
  const recover = async () => {
    let finish: () => void;
    const mutate = () => new Promise<void>((resolve) => (finish = resolve));
    state.links = { error: { status: 500 }, mutate };
    render();
    const button = container.querySelector("button")!;
    button.focus();
    act(() => button.click());
    state.links = { links: [], mutate };
    await act(async () => {
      render();
      finish();
    });
  };

  it("is not focusable in the normal state", () => {
    state.links = { links: [] };
    render();
    expect(region().hasAttribute("tabindex")).toBe(false);
  });

  it("takes focus, with a ring, until focus leaves it", async () => {
    await recover();
    expect(document.activeElement).toBe(region());
    expect(region().getAttribute("tabindex")).toBe("-1");
    expect(region().classList).toContain("focus-visible:ring-2");

    act(() => region().blur());
    expect(region().hasAttribute("tabindex")).toBe(false);
  });

  it("stops being focusable when clicked", async () => {
    await recover();
    act(() => {
      region().dispatchEvent(new Event("pointerdown", { bubbles: true }));
    });
    expect(region().hasAttribute("tabindex")).toBe(false);
  });
});

describe("retry button", () => {
  const show = (onRetry: () => Promise<unknown>, restoreFocus = vi.fn()) =>
    act(() =>
      root.render(
        createElement(LoadError, { message: "m", onRetry, restoreFocus }),
      ),
    );

  it("moves focus only once the replacement content is on the page", async () => {
    let contentWasThere: boolean | undefined;
    show(
      async () => {},
      vi.fn(() => {
        contentWasThere = !!container.querySelector("main");
      }),
    );
    container.querySelector("button")!.focus();
    act(() => root.render(createElement("main")));
    expect(contentWasThere).toBeUndefined();
    await Promise.resolve();
    expect(contentWasThere).toBe(true);
  });

  it("resets when a retry throws", async () => {
    const onRetry = vi.fn(async () => {
      throw new Error("failed");
    });
    show(onRetry);
    const button = container.querySelector("button")!;
    await act(async () => button.click());
    expect(button.textContent).toBe("Try again");
    expect(button.getAttribute("aria-disabled")).toBe("false");
    await act(async () => button.click());
    expect(onRetry).toHaveBeenCalledTimes(2);
  });
});

describe("search box", () => {
  it("names the clear button", () => {
    act(() =>
      root.render(
        createElement(SearchBox as any, { value: "abc", onChange: vi.fn() }),
      ),
    );
    expect(container.querySelector("button")!.getAttribute("aria-label")).toBe(
      "Clear search",
    );
  });
});
