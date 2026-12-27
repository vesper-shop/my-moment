import { For, Show, createEffect, createSignal, onSettled } from "solid-js";
import ChevronLeft from "@lucide/solid/icons/chevron-left";
import ChevronRight from "@lucide/solid/icons/chevron-right";
import Info from "@lucide/solid/icons/info";
import Share2 from "@lucide/solid/icons/share-2";
import X from "@lucide/solid/icons/x";
import { Button, Dialog, DialogPortal, cn, type ButtonProps } from "@my-moment/ui";
import { Thumbhash } from "~/components/Thumbhash";
import { shareLink } from "~/lib/share";
import type { PhotoItem } from "~/types";
import { PhotoDetails } from "./PhotoDetails";

const SWIPE_DISTANCE = 48;
const ARROW = "row-start-1 hidden place-self-center lg:inline-flex";

interface PhotoViewerProps {
  photos: PhotoItem[];
  index: number;
  onClose: () => void;
  onIndexChange: (i: number) => void;
}

export function PhotoViewer(props: PhotoViewerProps) {
  const photo = () => props.photos[props.index];
  const [open, setOpen] = createSignal(true);
  const [infoOpen, setInfoOpen] = createSignal(true);
  let strip!: HTMLDivElement;
  let touch: Touch | null = null;

  const step = (by: number) => {
    const next = props.index + by;
    if (next >= 0 && next < props.photos.length) props.onIndexChange(next);
  };

  const close = () => {
    if (!open()) return;
    setOpen(false);
    props.onClose();
  };

  const centerThumbnail = (index: number, behavior: ScrollBehavior) => {
    strip.children[index].scrollIntoView({ behavior, inline: "center", block: "nearest" });
  };

  onSettled(() => centerThumbnail(props.index, "instant"));
  createEffect(
    () => props.index,
    (index) => centerThumbnail(index, "auto"),
    { defer: true },
  );

  return (
    <Dialog open={open()} onOpenChange={close}>
      <DialogPortal>
        <Dialog.Content
          role="dialog"
          tabindex={-1}
          class="fixed inset-0 z-50 grid grid-cols-[1fr_auto] grid-rows-[auto_minmax(0,1fr)_auto] overflow-clip bg-background outline-none lg:grid-cols-[6rem_minmax(0,1fr)_6rem] lg:grid-rows-[minmax(0,1fr)_auto]"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (event.target instanceof HTMLElement) event.target.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") step(-1);
            if (event.key === "ArrowRight") step(1);
          }}
        >
          <Thumbhash
            thumbHash={photo().thumbHash}
            class="pointer-events-none absolute inset-0 -z-10 scale-125 object-cover opacity-30 mix-blend-color blur-3xl"
          />

          <span class="col-start-1 row-start-1 self-center px-4 text-sm tabular-nums text-muted-foreground lg:mt-6 lg:place-self-start lg:justify-self-center lg:px-0 lg:leading-9">
            {props.index + 1} / {props.photos.length}
          </span>
          <div class="flex flex-row-reverse gap-2 px-4 py-2 lg:col-start-3 lg:row-start-1 lg:mt-6 lg:flex-col lg:place-self-start lg:justify-self-center lg:p-0">
            <Control class="lg:mb-4" aria-label="Close photo" onClick={close}>
              <X size={17} />
            </Control>
            <Control
              class="hidden aria-pressed:bg-muted aria-pressed:text-foreground lg:inline-flex"
              aria-label="Photo details"
              aria-pressed={infoOpen() ? "true" : "false"}
              onClick={() => setInfoOpen(!infoOpen())}
            >
              <Info size={16} />
            </Control>
            <Control
              aria-label="Share photo"
              onClick={() =>
                void shareLink({
                  url: `${window.location.origin}/?photo=${encodeURIComponent(photo().id)}`,
                  title: photo().title,
                })
              }
            >
              <Share2 size={15} />
            </Control>
          </div>

          <div
            class={cn(
              "photo-spread col-span-full lg:col-span-1 lg:col-start-2 lg:row-start-1",
              infoOpen() && "with-details",
            )}
            style={{ "--ratio": `${photo().width / photo().height}` }}
          >
            <div
              class="grid place-items-center"
              onTouchStart={(event) => {
                const viewport = window.visualViewport;
                const zoomed = viewport !== null && viewport.scale > 1;
                touch = event.touches.length > 1 || zoomed ? null : event.touches[0];
              }}
              onTouchEnd={(event) => {
                if (!touch) return;
                const across = event.changedTouches[0].clientX - touch.clientX;
                const down = event.changedTouches[0].clientY - touch.clientY;
                if (Math.abs(across) > SWIPE_DISTANCE && Math.abs(across) > 2 * Math.abs(down))
                  step(across < 0 ? 1 : -1);
              }}
            >
              <Show when={photo()} keyed>
                {(item) => <Picture photo={item} />}
              </Show>
            </div>
            <PhotoDetails photo={photo()} />
          </div>
          <Show when={props.index > 0}>
            <Control
              class={cn(ARROW, "col-start-1")}
              aria-label="Previous photo"
              onClick={() => step(-1)}
            >
              <ChevronLeft size={18} />
            </Control>
          </Show>
          <Show when={props.index < props.photos.length - 1}>
            <Control
              class={cn(ARROW, "col-start-3")}
              aria-label="Next photo"
              onClick={() => step(1)}
            >
              <ChevronRight size={18} />
            </Control>
          </Show>

          <div
            ref={(element) => {
              strip = element;
            }}
            class="col-span-full flex gap-2 overflow-x-auto p-4 justify-center-safe motion-safe:scroll-smooth"
          >
            <For each={props.photos}>
              {(item, index) => (
                <button
                  type="button"
                  aria-label={`Open ${item.title}`}
                  aria-current={index() === props.index ? "true" : "false"}
                  class="relative size-12 shrink-0 cursor-pointer overflow-hidden rounded-sm ring-ring ring-offset-2 ring-offset-background transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 aria-[current=true]:ring-2"
                  onClick={() => props.onIndexChange(index())}
                >
                  <Thumbhash thumbHash={item.thumbHash} class="absolute inset-0 object-cover" />
                  <img
                    src={item.thumbnailUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    class="relative size-full object-cover"
                  />
                </button>
              )}
            </For>
          </div>
        </Dialog.Content>
      </DialogPortal>
    </Dialog>
  );
}

function Control(props: ButtonProps) {
  return (
    <Button
      {...props}
      variant="outline"
      size="icon"
      title={props["aria-label"]}
      class={cn(
        "size-11 rounded-full bg-card text-muted-foreground shadow-sm lg:size-9",
        props.class,
      )}
    />
  );
}

function Picture(props: { photo: PhotoItem }) {
  const [loaded, setLoaded] = createSignal(false);
  return (
    <div
      class="photo-frame relative ring-1 ring-border"
      style={{ "max-width": `${props.photo.width}px` }}
    >
      <img src={props.photo.thumbnailUrl} alt="" class="absolute inset-0 size-full" />
      <img
        src={props.photo.url}
        alt={props.photo.title}
        draggable={false}
        class={cn(
          "absolute inset-0 size-full transition-opacity duration-300",
          loaded() ? "opacity-100" : "opacity-0",
        )}
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}
