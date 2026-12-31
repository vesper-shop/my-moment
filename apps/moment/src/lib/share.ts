import { toast } from "@my-design/ui/toast";
import type { ShareLinkOptions } from "~/types";

export async function shareLink(options: ShareLinkOptions): Promise<boolean> {
  try {
    if (!navigator.clipboard) throw new Error("Clipboard API unavailable");
    await navigator.clipboard.writeText(options.url);
    return true;
  } catch (clipboardError) {
    if (!navigator.share) {
      toast.error(
        clipboardError instanceof Error ? clipboardError.message : "Sharing is unavailable",
      );
      return false;
    }
    try {
      await navigator.share({ url: options.url, title: options.title });
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === "AbortError") return false;
      toast.error(shareError instanceof Error ? shareError.message : "Could not share this link");
    }
    return false;
  }
}
