import { Show, createEffect, createSignal, omit } from "solid-js";
import Check from "@lucide/solid/icons/check";
import Share2 from "@lucide/solid/icons/share-2";
import { Button, type ButtonProps } from "@my-design/ui/button";
import { cn } from "~/lib/cn";
import { shareLink } from "~/lib/share";
import type { ShareLinkOptions } from "~/types";

interface ShareButtonProps extends ButtonProps {
  label: string;
  link: ShareLinkOptions;
}

export function ShareButton(props: ShareButtonProps) {
  const rest = omit(props, "label", "link", "class");
  const [copiedUrl, setCopiedUrl] = createSignal<string | null>(null);
  const isCopied = () => copiedUrl() === props.link.url;
  const label = () => (isCopied() ? "Link copied" : props.label);

  createEffect(copiedUrl, (url) => {
    if (url === null) return;
    const timeout = setTimeout(() => setCopiedUrl(null), 2000);
    return () => clearTimeout(timeout);
  });

  const share = async () => {
    const { link } = props;
    if (await shareLink(link)) setCopiedUrl(link.url);
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      {...rest}
      class={cn("text-muted-foreground", props.class)}
      aria-label={label()}
      title={label()}
      onClick={() => void share()}
    >
      <Show when={isCopied()} fallback={<Share2 size={14} />}>
        <Check size={14} class="text-success" />
      </Show>
    </Button>
  );
}
