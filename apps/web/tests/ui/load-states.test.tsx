import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FoldersPageClient } from "../../app/app.dub.co/(dashboard)/[slug]/links/folders/page-client";
import TagsPage from "../../app/app.dub.co/(dashboard)/[slug]/links/tags/page-client";
import LinksContainer from "../../ui/links/links-container";

const state = vi.hoisted(() => ({
  links: {} as Record<string, unknown>,
  tags: {} as Record<string, unknown>,
  folders: {} as Record<string, unknown>,
  search: "",
}));

const stub = vi.hoisted(() => (text: string) => () => text);

vi.mock("@dub/ui", () => ({
  Button: ({ text }: { text: string }) => `[button:${text}]`,
  CardList: Object.assign(stub("[list]"), { Card: stub("") }),
  PaginationControls: stub("[pagination]"),
  usePagination: () => ({ pagination: { pageIndex: 1 } }),
  useRouterStuff: () => ({
    searchParams: new URLSearchParams(state.search),
    queryParams: vi.fn(),
  }),
  CircleCheck: stub(""),
  CircleInfo: stub(""),
  TriangleWarning: stub(""),
}));
vi.mock("@dub/ui/icons", () => ({
  CursorRays: stub(""),
  Hyperlink: stub(""),
  Tag: stub(""),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state.search),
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
vi.mock("@/ui/folders/folder-card", () => ({ FolderCard: stub("[folder]") }));
vi.mock("@/ui/folders/folder-card-placeholder", () => ({
  FolderCardPlaceholder: stub("[placeholder]"),
}));
vi.mock("@/ui/modals/add-folder-modal", () => ({ useAddFolderModal: vi.fn() }));
vi.mock("@/ui/modals/add-edit-tag-modal", () => ({
  useAddEditTagModal: () => ({
    AddEditTagModal: stub(""),
    AddTagButton: stub(""),
  }),
}));
vi.mock("@/ui/shared/search-box", () => ({ SearchBoxPersisted: stub("") }));
vi.mock("@/ui/shared/animated-empty-state", () => ({
  AnimatedEmptyState: ({ title }: { title: string }) => `[empty:${title}]`,
}));

const render = (component: any, props = {}) =>
  renderToStaticMarkup(createElement(component, props)).replaceAll(
    "&#x27;",
    "'",
  );

const links = () => render(LinksContainer, { CreateLinkButton: () => null });

const error = (status: number) =>
  Object.assign(new Error("internal server detail"), { status });

describe("links list", () => {
  it("shows a plain message and a retry when loading fails", () => {
    state.links = { error: error(500), mutate: vi.fn() };
    const html = links();
    expect(html).toContain('role="alert"');
    expect(html).toContain(
      "We couldn't load your links. Try again in a moment.",
    );
    expect(html).toContain("[button:Try again]");
    expect(html).not.toContain("internal server detail");
  });

  it("mentions filters only when a filter or search is active", () => {
    for (const status of [500, 403]) {
      state.links = { error: error(status), mutate: vi.fn() };
      expect(links()).not.toContain("filters");

      state.search = "search=abc";
      expect(links()).toContain("or clear your filters or search.");
      state.search = "";
    }
  });

  it("does not suggest clearing an open folder or the archived view", () => {
    for (const search of ["folderId=f", "showArchived=true"]) {
      state.search = search;
      state.links = { error: error(500), mutate: vi.fn() };
      expect(links()).not.toContain("filters");
    }
    for (const search of ["domain=d", "tagIds=t", "userId=u"]) {
      state.search = search;
      expect(links()).toContain("or clear your filters or search.");
    }
    state.search = "";
  });

  it("explains missing access without offering a retry", () => {
    state.links = { error: error(403), mutate: vi.fn() };
    const html = links();
    expect(html).toContain("You don't have access to these links.");
    expect(html).not.toContain("[button:");
  });
});

describe("tags list", () => {
  beforeEach(() => {
    state.search = "";
  });

  it("shows an error instead of endless placeholders", () => {
    state.tags = { loading: true, error: error(500), mutate: vi.fn() };
    const html = render(TagsPage);
    expect(html).toContain(
      "We couldn't load your tags. Try again in a moment.",
    );
    expect(html).not.toContain("[list]");
  });

  it("explains missing access without offering a retry", () => {
    state.tags = { loading: false, error: error(403), mutate: vi.fn() };
    const html = render(TagsPage);
    expect(html).toContain("You don't have access to these tags.");
    expect(html).not.toContain("[button:");
  });

  it("says when a search matches nothing", () => {
    state.search = "search=zzz";
    state.tags = { tags: [], loading: false };
    const html = render(TagsPage);
    expect(html).toMatch(/role="status"[^>]*>No tags match your search\./);
    expect(html).not.toContain("[empty:");
  });

  it("keeps the empty state for a workspace with no tags", () => {
    state.tags = { tags: [], loading: false };
    const html = render(TagsPage);
    expect(html).toContain("[empty:No tags found]");
    expect(html).not.toContain("match your search");
    expect(html).not.toContain('role="alert"');
  });
});

describe("folders list", () => {
  beforeEach(() => {
    state.search = "";
  });

  it("shows an error instead of endless placeholders", () => {
    state.folders = { loading: false, error: error(500), mutate: vi.fn() };
    const html = render(FoldersPageClient);
    expect(html).toContain(
      "We couldn't load your folders. Try again in a moment.",
    );
    expect(html).not.toContain("[placeholder]");
  });

  it("explains missing access without offering a retry", () => {
    state.folders = { loading: false, error: error(403), mutate: vi.fn() };
    const html = render(FoldersPageClient);
    expect(html).toContain("You don't have access to these folders.");
    expect(html).not.toContain("[button:");
  });

  it("says when a search matches nothing", () => {
    state.search = "search=zzz";
    state.folders = { folders: [], loading: false };
    expect(render(FoldersPageClient)).toMatch(
      /role="status"[^>]*>No folders match your search\./,
    );
  });

  it("stays quiet while loading and when folders load", () => {
    state.search = "search=zzz";
    state.folders = { folders: [], loading: true };
    expect(render(FoldersPageClient)).not.toContain("match your search");

    state.folders = { folders: [{ id: "1" }], loading: false };
    const html = render(FoldersPageClient);
    expect(html).toContain("[folder]");
    expect(html).not.toContain("match your search");
    expect(html).not.toContain('role="alert"');
  });
});
