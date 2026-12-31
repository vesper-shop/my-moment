import { For } from "solid-js";
import { SegmentedControl, SegmentedControlItem } from "@my-design/ui/segmented-control";

interface SegmentProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function Segment<T extends string>(props: SegmentProps<T>) {
  return (
    <SegmentedControl
      aria-label={props.label}
      value={props.value}
      onValueChange={(value) => value !== null && props.onChange(value)}
    >
      <For each={props.options}>
        {(option) => (
          <SegmentedControlItem value={option.value}>{option.label}</SegmentedControlItem>
        )}
      </For>
    </SegmentedControl>
  );
}
