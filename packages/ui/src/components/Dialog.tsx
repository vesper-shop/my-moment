import type { ComponentProps } from "@solidjs/web";
import { Dialog as KobalteDialog } from "@kobalte/core/dialog";
import { cn } from "../lib/utils";
import { omit } from "solid-js";
import X from "@lucide/solid/icons/x";

export const Dialog = KobalteDialog;

export const DialogTrigger = KobalteDialog.Trigger;

export const DialogPortal = KobalteDialog.Portal;

export const DialogClose = KobalteDialog.CloseButton;

export function DialogOverlay(props: ComponentProps<typeof KobalteDialog.Overlay>) {
  return (
    <KobalteDialog.Overlay
      {...props}
      class={cn(
        "fixed inset-0 z-50 bg-black/80",
        "data-[expanded]:animate-in data-[expanded]:fade-in-0",
        "data-[closed]:animate-out data-[closed]:fade-out-0",
        props.class,
      )}
    />
  );
}

export function DialogContent(props: ComponentProps<typeof KobalteDialog.Content>) {
  return (
    <KobalteDialog.Portal>
      <DialogOverlay />
      <KobalteDialog.Content
        role="dialog"
        tabindex={-1}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.target instanceof HTMLElement) event.target.focus();
        }}
        {...props}
        class={cn(
          "fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2",
          "gap-4 rounded-lg border border-border bg-background p-6 shadow-lg outline-none",
          "duration-200",
          "data-[expanded]:animate-in data-[expanded]:fade-in-0 data-[expanded]:zoom-in-95 data-[expanded]:slide-in-from-left-1/2 data-[expanded]:slide-in-from-top-[48%]",
          "data-[closed]:animate-out data-[closed]:fade-out-0 data-[closed]:zoom-out-95 data-[closed]:slide-out-to-left-1/2 data-[closed]:slide-out-to-top-[48%]",
          props.class,
        )}
      >
        {props.children}
        <KobalteDialog.CloseButton
          class={cn(
            "absolute right-6 top-6 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors",
            "hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <X class="h-4 w-4" />
          <span class="sr-only">Close</span>
        </KobalteDialog.CloseButton>
      </KobalteDialog.Content>
    </KobalteDialog.Portal>
  );
}

export function DialogHeader(props: ComponentProps<"div">) {
  const local = props;
  const rest = omit(props, "class");
  return (
    <div {...rest} class={cn("flex flex-col space-y-1.5 text-center sm:text-left", local.class)} />
  );
}

export function DialogFooter(props: ComponentProps<"div">) {
  const local = props;
  const rest = omit(props, "class");
  return (
    <div
      {...rest}
      class={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", local.class)}
    />
  );
}

export function DialogTitle(props: ComponentProps<typeof KobalteDialog.Title>) {
  return (
    <KobalteDialog.Title
      {...props}
      class={cn("text-lg font-semibold leading-none tracking-tight", props.class)}
    />
  );
}

export function DialogDescription(props: ComponentProps<typeof KobalteDialog.Description>) {
  return (
    <KobalteDialog.Description
      {...props}
      class={cn("text-sm text-muted-foreground", props.class)}
    />
  );
}
