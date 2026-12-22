import { createSignal, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { createVisibilityObserver } from "@solid-primitives/intersection-observer";
import { cn } from "@my-moment/ui";
import { omit } from "solid-js";
import { Thumbhash } from "./Thumbhash";

export interface LazyImageProps extends JSX.ImgHTMLAttributes<HTMLImageElement> {
  thumbHash?: string | null;
  rootMargin?: string;
  threshold?: number;
  priority: boolean;
}

export function LazyImage(props: LazyImageProps) {
  const local = props;
  const rest = omit(props, "thumbHash", "rootMargin", "threshold", "priority", "class", "style");

  const [containerRef, setContainerRef] = createSignal<HTMLDivElement>();
  const [isLoaded, setIsLoaded] = createSignal(false);
  const [hasError, setHasError] = createSignal(false);

  const isVisible = createVisibilityObserver(containerRef, {
    rootMargin: local.rootMargin ?? "200px",
    threshold: local.threshold ?? 0,
    initialValue: false,
  });

  return (
    <div
      ref={setContainerRef}
      class={cn("relative overflow-hidden", local.class)}
      style={local.style}
    >
      <Show when={local.thumbHash && !isLoaded()}>
        <Thumbhash thumbHash={local.thumbHash!} class="absolute inset-0 scale-110 blur-sm" />
      </Show>

      <Show when={(local.priority || isVisible()) && !hasError()}>
        <img
          {...rest}
          class={cn(
            "h-full w-full object-cover transition-opacity duration-300",
            local.priority || isLoaded() ? "opacity-100" : "opacity-0",
          )}
          loading={local.priority ? "eager" : "lazy"}
          fetchpriority={local.priority ? "high" : "auto"}
          decoding="async"
          onLoad={() => setIsLoaded(true)}
          onError={() => setHasError(true)}
        />
      </Show>

      <Show when={hasError()}>
        <div class="absolute inset-0 flex items-center justify-center bg-muted">
          <span class="text-sm text-muted-foreground">Failed to load image</span>
        </div>
      </Show>
    </div>
  );
}
