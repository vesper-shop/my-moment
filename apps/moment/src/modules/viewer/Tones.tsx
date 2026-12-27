import { For, Show, createEffect, createSignal } from "solid-js";
import Contrast from "@lucide/solid/icons/contrast";
import { photoTones, toneKey, tonePath, toneReadings } from "~/lib/tones";
import type { PhotoTones } from "~/types";
import { Fact, Readings } from "./Fact";

const CHANNELS = ["fill-red-500", "fill-green-500", "fill-blue-500"];
const SAMPLE = 160;

export function Tones(props: { src: string }) {
  const [tones, setTones] = createSignal<PhotoTones | null>(null);

  createEffect(
    () => props.src,
    (src) => {
      const image = new Image();
      image.onload = () => {
        const context = new OffscreenCanvas(SAMPLE, SAMPLE).getContext("2d");
        if (!context) throw new Error("Photo tones need a 2D canvas");
        context.drawImage(image, 0, 0, SAMPLE, SAMPLE);
        setTones(photoTones(context.getImageData(0, 0, SAMPLE, SAMPLE).data));
      };
      image.src = src;
      return () => {
        image.onload = null;
      };
    },
  );

  return (
    <Fact label="Tones" icon={<Contrast size={15} />}>
      <div class="min-h-33">
        <Show when={tones()}>
          {(current) => (
            <>
              <span class="block">{toneKey(current())}</span>
              <Readings
                readings={toneReadings(current())}
                class="grid-cols-[repeat(4,auto)] justify-between"
              />
              <svg
                role="img"
                aria-label="Histogram"
                viewBox="0 0 63 1"
                preserveAspectRatio="none"
                class="isolate mt-3 h-12 w-full"
              >
                <For each={current().channels}>
                  {(bins, channel) => (
                    <path
                      d={tonePath(bins)}
                      class={`${CHANNELS[channel()]} opacity-50 mix-blend-multiply dark:mix-blend-screen`}
                    />
                  )}
                </For>
              </svg>
            </>
          )}
        </Show>
      </div>
    </Fact>
  );
}
