import { Show, For, Match, Switch, createSignal, createEffect, type Accessor } from "solid-js";
import { Dialog, DialogContent, DialogTitle } from "@my-design/ui/dialog";
import {} from "@tanstack/solid-router";
import { PageHeader } from "~/components/PageHeader";
import { ShareButton } from "~/components/ShareButton";
import { EmptyState } from "~/components/EmptyState";
import { WishCard } from "./WishCard";
import type { WishItem } from "~/types";
import { formatPrice } from "./utils";

interface WishPageProps {
  wishes: Accessor<{ items: WishItem[] }>;
  onRetry: () => void;
  initialOpenItem?: string;
}

export function WishPage(props: WishPageProps) {
  const wishItems = () => props.wishes()?.items;

  const [selectedWish, setSelectedWish] = createSignal<WishItem | null>(null);
  const [showWishDetail, setShowWishDetail] = createSignal(false);

  createEffect(
    () => ({ data: wishItems(), initialOpenItem: props.initialOpenItem }),
    ({ data, initialOpenItem }) => {
      if (!data || !initialOpenItem) return;
      const target = data.find((item) => item.id === initialOpenItem);
      if (target) {
        setSelectedWish(target);
        setShowWishDetail(true);
      }
    },
  );

  return (
    <div>
      <PageHeader
        title="Wishlist"
        actions={
          <ShareButton
            label="Share wishlist"
            link={{ url: `${window.location.origin}/wish`, title: "My Wishlist" }}
          />
        }
        subtitle={
          <Show when={wishItems()}>
            {(data) => (
              <>
                {data().length} item{data().length !== 1 ? "s" : ""} saved
              </>
            )}
          </Show>
        }
      />

      <Switch>
        <Match when={wishItems()}>
          {(data) => (
            <Show
              when={data().length > 0}
              fallback={
                <EmptyState
                  title="No wishes yet"
                  description={"Nothing has been added to this wishlist yet."}
                />
              }
            >
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <For each={data()}>
                  {(item) => (
                    <WishCard
                      item={item}
                      onClick={(i) => {
                        setSelectedWish(i);
                        setShowWishDetail(true);
                      }}
                    />
                  )}
                </For>
              </div>
            </Show>
          )}
        </Match>
      </Switch>

      <Dialog open={showWishDetail()} onOpenChange={setShowWishDetail}>
        <DialogContent closeLabel="Close" initialFocus="content">
          <Show when={selectedWish()}>
            {(item) => (
              <>
                <div class="-my-2 flex items-center justify-between gap-2 pr-8">
                  <DialogTitle class="leading-snug">{item().name}</DialogTitle>
                  <ShareButton
                    label="Share wish"
                    link={{
                      url: `${window.location.origin}/wish?item=${item().id}`,
                      title: item().name,
                    }}
                  />
                </div>
                <Show when={item().imageUrl}>
                  <div class="overflow-hidden rounded-lg border border-border">
                    <img
                      src={item().imageUrl}
                      alt={item().name}
                      class="w-full max-h-60 object-cover"
                    />
                  </div>
                </Show>
                <div class="space-y-3">
                  <Show when={item().brand}>
                    <p class="text-sm text-muted-foreground">Brand: {item().brand}</p>
                  </Show>
                  <p class="text-lg font-bold text-primary">{formatPrice(item().price)}</p>
                </div>
              </>
            )}
          </Show>
        </DialogContent>
      </Dialog>
    </div>
  );
}
