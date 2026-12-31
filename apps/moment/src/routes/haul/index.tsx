import { createFileRoute, useSearch } from "@tanstack/solid-router";
import { Errored, Loading, createMemo, refresh } from "solid-js";
import { z } from "zod";
import { Button } from "@my-design/ui/button";
import { Spinner } from "@my-design/ui/spinner";
import { EmptyState } from "~/components/EmptyState";
import { HaulPage } from "~/modules/haul";
import type { GoodsItem } from "~/types";
import { publicPageMeta } from "~/lib/seo";

export const Route = createFileRoute("/haul/")({
  validateSearch: z.object({
    item: z.string().optional(),
  }),
  component: HaulRoutePage,
  head: () => ({
    meta: publicPageMeta("haul"),
  }),
});

function HaulRoutePage() {
  const search = useSearch({ from: "/haul/" });
  const haul = createMemo<{ items: GoodsItem[] }>(async () => {
    const response = await fetch("/api/haul");
    if (!response.ok) throw new Error("Failed to load haul");
    return response.json();
  });

  return (
    <Errored
      fallback={(_, reset) => (
        <EmptyState
          title="Could not load haul"
          description="Your haul is temporarily unavailable."
          action={
            <Button variant="link" size="sm" onClick={reset}>
              Retry
            </Button>
          }
        />
      )}
    >
      <Loading
        fallback={
          <div class="flex items-center justify-center gap-2 py-20 text-muted-foreground">
            <Spinner />
            <p class="text-sm">Loading...</p>
          </div>
        }
      >
        <main class="pb-10">
          <HaulPage haul={haul} onRetry={() => refresh(haul)} initialOpenItem={search().item} />
        </main>
      </Loading>
    </Errored>
  );
}
