import { For, Show } from "solid-js";
import Aperture from "@lucide/solid/icons/aperture";
import Clock from "@lucide/solid/icons/clock";
import MapPin from "@lucide/solid/icons/map-pin";
import Scaling from "@lucide/solid/icons/scaling";
import { DialogTitle } from "@my-design/ui/dialog";
import { photoFacts } from "~/lib/camera";
import type { PhotoDetailsProps } from "~/types";
import { Fact, Note, Readings } from "./Fact";
import { Tones } from "./Tones";

const MAPS = [
  { theme: "light", class: "dark:hidden" },
  { theme: "dark", class: "hidden dark:block" },
];

export function PhotoDetails(props: PhotoDetailsProps) {
  const facts = () => photoFacts(props.photo);

  return (
    <div class="photo-details flex flex-col justify-between gap-6">
      <div class="space-y-3 lg:min-h-50">
        <DialogTitle class="font-serif text-2xl font-semibold leading-tight">
          {props.photo.title}
        </DialogTitle>
        <Show when={props.photo.description}>
          <p class="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {props.photo.description}
          </p>
        </Show>
        <Show when={props.photo.tags.length > 0}>
          <p class="text-sm text-muted-foreground">
            {props.photo.tags.map((tag) => `#${tag}`).join("  ")}
          </p>
        </Show>
      </div>

      <dl class="divide-y divide-border border-y border-border text-sm">
        <Show when={facts().place !== null || facts().position !== null}>
          <Fact label="Place" icon={<MapPin size={15} />}>
            <Show when={facts().place}>
              <span class="block">{facts().place}</span>
            </Show>
            <Note>{facts().position}</Note>
            <Show when={props.photo.geo}>
              {(geo) => (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${geo().lat},${geo().lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open in Google Maps"
                  class="relative mt-2 block aspect-3/1 overflow-hidden rounded-md border border-border bg-muted"
                >
                  <For each={MAPS}>
                    {(map) => (
                      <img
                        src={`/api/photos/${props.photo.id}/map/${map.theme}`}
                        alt=""
                        loading="lazy"
                        class={`size-full ${map.class}`}
                      />
                    )}
                  </For>
                  <span class="absolute inset-0 m-auto size-3 rounded-full bg-accent ring-3 ring-background" />
                </a>
              )}
            </Show>
          </Fact>
        </Show>
        <Fact label="Date" icon={<Clock size={15} />}>
          <span class="block">{facts().time}</span>
          <Note>{facts().zone}</Note>
        </Fact>
        <Show when={facts().camera !== null || facts().settings.length > 0}>
          <Fact label="Camera" icon={<Aperture size={15} />}>
            <Show when={facts().camera}>
              <span class="block">{facts().camera}</span>
            </Show>
            <Note>{facts().lens}</Note>
            <Readings readings={facts().settings} class="grid-cols-3" />
          </Fact>
        </Show>
        <Fact label="Image" icon={<Scaling size={15} />}>
          <span class="flex items-baseline justify-between tabular-nums">
            {`${props.photo.width} × ${props.photo.height}`}
            <Note>{facts().frame}</Note>
          </span>
        </Fact>
        <Tones src={props.photo.thumbnailUrl} />
      </dl>
    </div>
  );
}
