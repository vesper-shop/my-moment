import { Toast as KobalteToast, toaster } from "@kobalte/core/toast";
import CircleAlert from "@lucide/solid/icons/circle-exclamation-point";

export function Toaster() {
  return (
    <KobalteToast.Region limit={1} duration={5000}>
      <KobalteToast.List class="fixed inset-x-4 bottom-24 z-[100] mx-auto w-fit max-w-md outline-none" />
    </KobalteToast.Region>
  );
}

export const toast = {
  error: (message: string) =>
    toaster.show((props) => (
      <KobalteToast
        toastId={props.toastId}
        class="flex items-center gap-2.5 rounded-3xl border border-border bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-lg transition duration-200 motion-reduce:transition-none starting:translate-y-2 starting:opacity-0"
      >
        <CircleAlert class="size-4 shrink-0 text-destructive" />
        <KobalteToast.Title>{message}</KobalteToast.Title>
      </KobalteToast>
    )),
};
