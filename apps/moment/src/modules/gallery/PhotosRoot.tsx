import { createEffect, createSignal, Show } from "solid-js";
import { useNavigate, useRouter, useSearch } from "@tanstack/solid-router";
import SlidersHorizontal from "@lucide/solid/icons/sliders-horizontal";
import { Segment } from "~/components/Segment";
import { PageHeader } from "~/components/PageHeader";
import { ShareButton } from "~/components/ShareButton";
import { Button } from "@my-design/ui/button";
import { Spinner } from "@my-design/ui/spinner";
import { MasonryView } from "./MasonryView";
import { ListView } from "./ListView";
import { FilterPanel, ActiveFilterChips } from "./FilterPanel";
import { PhotoViewer } from "~/modules/viewer/PhotoViewer";
import type { PhotoItem, TagCount } from "~/types";
import { useGallerySettings } from "~/providers/gallery-settings-provider";

type ViewMode = "grid" | "list";

const VIEW_OPTIONS = [
  { value: "grid" as const, label: "Grid" },
  { value: "list" as const, label: "List" },
];

interface PhotosRootProps {
  /** Loaded pages, already filtered and ordered by the server. */
  photos: PhotoItem[];
  tags: TagCount[];
  total: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  loadMoreRef: (element: HTMLDivElement) => void;
}

export function PhotosRoot(props: PhotosRootProps) {
  const { settings } = useGallerySettings();
  const search = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });
  const { history } = useRouter();
  const [viewMode, setViewMode] = createSignal<ViewMode>("grid");
  const [showFilters, setShowFilters] = createSignal(false);

  const photos = () => props.photos;
  const filtered = () => settings().selectedTags.length > 0;

  const viewerIndex = () => photos().findIndex((photo) => photo.id === search().photo);
  const openPhoto = (photo: string) =>
    void navigate({ search: { photo }, replace: viewerIndex() >= 0, resetScroll: false });
  const closePhoto = () => {
    if (history.canGoBack()) history.back();
    else void navigate({ search: {}, replace: true, resetScroll: false });
  };

  createEffect(
    () => props.hasMore && viewerIndex() >= 0 && viewerIndex() >= photos().length - 2,
    (nearEnd) => {
      if (nearEnd) props.onLoadMore();
    },
  );

  return (
    <main class="pb-10">
      <PageHeader
        title="Gallery"
        actions={
          <ShareButton
            label="Share gallery"
            link={{ url: `${window.location.origin}/`, title: "Gallery" }}
          />
        }
        subtitle={
          <Show
            when={filtered()}
            fallback={
              <>
                {props.total} photo{props.total !== 1 ? "s" : ""}
              </>
            }
          >
            {photos().length}
            {props.hasMore ? "+" : ""} matching
            <span class="text-muted-foreground/60"> (of {props.total})</span>
          </Show>
        }
        controls={
          <>
            <Button
              variant={showFilters() ? "default" : "ghost"}
              size="icon-sm"
              onClick={() => setShowFilters(!showFilters())}
              aria-label="Toggle filters"
            >
              <SlidersHorizontal size={16} />
            </Button>
            <Segment<ViewMode>
              label="View"
              options={VIEW_OPTIONS}
              value={viewMode()}
              onChange={setViewMode}
            />
          </>
        }
      />

      <Show when={settings().selectedTags.length > 0}>
        <div class="mb-4">
          <ActiveFilterChips />
        </div>
      </Show>

      <Show when={showFilters()}>
        <div class="mb-6 border-y border-border/70 py-4">
          <FilterPanel tags={props.tags} />
        </div>
      </Show>

      <div id="gallery-scroll-container">
        {viewMode() === "grid" ? (
          <MasonryView photos={photos()} onPhotoClick={(i) => openPhoto(photos()[i].id)} />
        ) : (
          <ListView photos={photos()} onPhotoClick={(i) => openPhoto(photos()[i].id)} />
        )}
      </div>

      <Show when={props.hasMore}>
        <div ref={props.loadMoreRef} class="mt-8 flex justify-center">
          <Button variant="outline" disabled={props.loadingMore} onClick={props.onLoadMore}>
            <Show when={!props.loadingMore} fallback={<Spinner />}>
              Load more
            </Show>
          </Button>
        </div>
      </Show>

      <Show when={viewerIndex() >= 0}>
        <PhotoViewer
          photos={photos()}
          index={viewerIndex()}
          onClose={closePhoto}
          onIndexChange={(i) => openPhoto(photos()[i].id)}
        />
      </Show>
    </main>
  );
}
