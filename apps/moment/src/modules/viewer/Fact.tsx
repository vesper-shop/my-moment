import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { FactProps, PhotoReading } from "~/types";

export function Fact(props: FactProps) {
  return (
    <div class="grid grid-cols-[1rem_1fr] gap-3 py-2.5">
      <dt class="pt-1 text-muted-foreground">
        {props.icon}
        <span class="sr-only">{props.label}</span>
      </dt>
      <dd class="leading-relaxed">{props.children}</dd>
    </div>
  );
}

export function Note(props: { children: JSX.Element }) {
  return (
    <Show when={props.children}>
      <span class="block text-xs leading-relaxed tabular-nums text-muted-foreground first-letter:uppercase">
        {props.children}
      </span>
    </Show>
  );
}

export function Readings(props: { readings: PhotoReading[]; class: string }) {
  return (
    <span class={`mt-2 grid gap-y-2 ${props.class}`}>
      <For each={props.readings} keyed={(reading) => reading.label}>
        {(reading) => (
          <span class="tabular-nums">
            <Note>{reading().label}</Note>
            {reading().value}
          </span>
        )}
      </For>
    </span>
  );
}
