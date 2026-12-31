import { createEffect, createSignal, onSettled, Show } from "solid-js";
import { z } from "zod";
import { createRootRoute, HeadContent, Link, Outlet, useRouter } from "@tanstack/solid-router";
import Images from "@lucide/solid/icons/images";
import Map from "@lucide/solid/icons/map";
import Library from "@lucide/solid/icons/library";
import MessageCircle from "@lucide/solid/icons/message-circle";
import ShoppingBag from "@lucide/solid/icons/shopping-bag";
import Heart from "@lucide/solid/icons/heart";
import Sun from "@lucide/solid/icons/sun";
import Moon from "@lucide/solid/icons/moon";
import { Avatar, AvatarFallback, AvatarImage } from "@my-design/ui/avatar";
import { Button } from "@my-design/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@my-design/ui/popover";
import { Toaster } from "@my-design/ui/toast";
import { revealTheme } from "@my-design/ui/theme";
import { GallerySettingsProvider } from "~/providers/gallery-settings-provider";

export const Route = createRootRoute({
  component: RootLayout,
  head: () => ({
    meta: [
      { property: "og:site_name", content: "My Moment" },
      { property: "og:locale", content: "en_US" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const THEME_KEY = "my-moment:theme";

const TABS = [
  { href: "/", label: "Gallery", Icon: Images },
  { href: "/atlas", label: "Atlas", Icon: Map },
  { href: "/collection", label: "Collection", Icon: Library },
] as const;

const SECONDARY_LINKS = [
  { href: "/messages", label: "Guestbook", Icon: MessageCircle },
  { href: "/haul", label: "Haul", Icon: ShoppingBag },
  { href: "/wish", label: "Wishlist", Icon: Heart },
] as const;

const profileSchema = z.object({
  handle: z.string(),
  name: z.string(),
  image: z.string().nullable(),
});
const ownerSchema = z.object({ profile: profileSchema.nullable() });

type Profile = z.infer<typeof profileSchema>;

function OwnerAvatar(props: { profile: Profile; size: "sm" | "lg" }) {
  return (
    <Avatar size={props.size}>
      <Show when={props.profile.image}>{(image) => <AvatarImage src={image()} alt="" />}</Show>
      <AvatarFallback>{props.profile.name.charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

function OwnerCard(props: { profile: Profile }) {
  return (
    <Popover>
      <PopoverTrigger
        class="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={props.profile.name}
      >
        <OwnerAvatar profile={props.profile} size="sm" />
      </PopoverTrigger>
      <PopoverContent class="w-52" align="end" sideOffset={8} aria-label={props.profile.name}>
        <div class="flex w-full flex-col items-center gap-3 py-1">
          <OwnerAvatar profile={props.profile} size="lg" />
          <a
            href={`https://${props.profile.handle}.noted-this.date/`}
            target="_blank"
            rel="noreferrer"
            class="text-center hover:text-foreground"
          >
            <p class="text-sm font-medium">{props.profile.name}</p>
            <p class="text-xs text-muted-foreground">@{props.profile.handle}</p>
          </a>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RootLayout() {
  const router = useRouter();

  const [isDark, setIsDark] = createSignal(false);
  const [profile, setProfile] = createSignal<Profile | null>(null);

  onSettled(() => {
    void fetch("/api/profile")
      .then(async (response) => ownerSchema.parse(await response.json()))
      .then((data) => setProfile(data.profile))
      .catch(() => setProfile(null));
  });

  onSettled(() => {
    const saved = localStorage.getItem(THEME_KEY);
    const dark = saved
      ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  });

  const toggleTheme = (button: Element) => {
    const next = !isDark();
    setIsDark(next);
    revealTheme(() => document.documentElement.classList.toggle("dark", next), button);
    localStorage.setItem(THEME_KEY, next ? "dark" : "light");
  };

  const currentPath = () => router.state.location.pathname ?? "/";
  let initialPath: string | undefined;
  let hasNavigated = false;

  onSettled(() => {
    initialPath = currentPath();
    queueMicrotask(() => {
      const staticElements = document.head.querySelectorAll<HTMLElement>("[data-static-head]");
      staticElements.forEach((element) => {
        const isShadowed = Array.from(document.head.children).some((candidate) => {
          if (candidate === element || candidate.hasAttribute("data-static-head")) return false;
          if (candidate.tagName !== element.tagName) return false;
          if (element.tagName === "TITLE") return true;
          if (element.tagName === "META") {
            return (
              candidate.getAttribute("name") === element.getAttribute("name") &&
              candidate.getAttribute("property") === element.getAttribute("property")
            );
          }
          return (
            element.tagName === "LINK" &&
            candidate.getAttribute("rel") === element.getAttribute("rel")
          );
        });
        if (isShadowed) element.remove();
      });
    });
  });

  createEffect(currentPath, (path) => {
    if (!initialPath) return;
    if (path !== initialPath) hasNavigated = true;
    if (!hasNavigated) return;
    queueMicrotask(() => {
      document.head.querySelectorAll("[data-static-head]").forEach((element) => element.remove());
    });
  });

  const isAtlas = () => currentPath() === "/atlas" || currentPath().startsWith("/atlas/");
  const isMusicView = () => {
    if (currentPath() !== "/collection" && currentPath() !== "/collection/") return false;
    const search = router.state.location.search as Record<string, unknown> | undefined;
    return search?.view === "music";
  };
  const isFullBleed = () => isAtlas() || isMusicView();
  const tabIsActive = (href: string) =>
    href === "/"
      ? currentPath() === "/" || currentPath().startsWith("/photos/")
      : currentPath() === href || currentPath().startsWith(`${href}/`);

  return (
    <div
      id="app-scroll-container"
      class="min-h-screen bg-background text-foreground font-sans overflow-x-hidden overflow-y-auto"
    >
      <HeadContent />
      <header class="sticky top-0 z-30 flex items-center justify-between px-4 h-12 bg-background/95 backdrop-blur-sm border-b border-border lg:hidden">
        <div class="flex items-center gap-2">
          <span class="font-serif font-semibold text-foreground tracking-tight">my moment</span>
        </div>
        <div class="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            class="text-muted-foreground"
            onClick={(e) => toggleTheme(e.currentTarget)}
            aria-label={isDark() ? "Switch to light mode" : "Switch to dark mode"}
          >
            <Show when={isDark()} fallback={<Moon size={15} />}>
              <Sun size={15} />
            </Show>
          </Button>
          <Show when={profile()}>{(profile) => <OwnerCard profile={profile()} />}</Show>
        </div>
      </header>

      <div
        class={
          isFullBleed()
            ? "flex h-[calc(100dvh-3rem)] flex-col pt-4 lg:h-dvh lg:pt-7"
            : "pb-24 pt-7 max-lg:pt-4"
        }
      >
        <header class="mx-auto hidden w-full max-w-[70rem] px-8 lg:flex flex-col gap-4 lg:flex-row lg:items-end lg:gap-5 pb-4 border-b border-border mb-4">
          <div class="flex flex-col gap-1.5 shrink-0">
            <p class="text-xs text-muted-foreground">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </p>
            <div class="flex items-baseline gap-3">
              <span class="relative font-serif font-semibold tracking-tight leading-none text-foreground text-[36px]">
                my moment
                <span class="absolute left-0 -bottom-1.75 h-0.75 w-13 rounded-sm bg-foreground" />
              </span>
              <span class="font-serif text-sm text-muted-foreground pb-0.5">私の瞬間</span>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 lg:flex-1 lg:justify-end lg:gap-4">
            <nav
              aria-label="Primary"
              class="flex gap-1 lg:pr-3 lg:mr-1 lg:border-r lg:border-border"
            >
              {TABS.map(({ href, label, Icon }) => {
                const active = tabIsActive(href);
                return (
                  <Link
                    to={href}
                    aria-current={active ? "page" : undefined}
                    class={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "text-foreground bg-muted font-medium"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    <Icon size={13} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
              {SECONDARY_LINKS.map(({ href, label, Icon }) => {
                const active = tabIsActive(href);
                return (
                  <Link
                    to={href}
                    aria-current={active ? "page" : undefined}
                    class={`flex h-8 w-8 items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "text-foreground bg-muted"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                    aria-label={label}
                    title={label}
                  >
                    <Icon size={15} aria-hidden="true" />
                  </Link>
                );
              })}
            </nav>

            <div class="flex items-center gap-2 shrink-0">
              <Button
                variant="ghost"
                size="icon-sm"
                class="text-muted-foreground"
                onClick={(e) => toggleTheme(e.currentTarget)}
                aria-label={isDark() ? "Switch to light mode" : "Switch to dark mode"}
              >
                <Show when={isDark()} fallback={<Moon size={15} />}>
                  <Sun size={15} />
                </Show>
              </Button>
              <Show when={profile()}>{(profile) => <OwnerCard profile={profile()} />}</Show>
            </div>
          </div>
        </header>

        <nav
          aria-label="Primary"
          class="mx-auto mb-4 flex w-full max-w-[70rem] gap-0.5 px-3 sm:gap-1 sm:px-8 lg:hidden"
        >
          {TABS.map(({ href, label, Icon }) => {
            const active = tabIsActive(href);
            return (
              <Link
                to={href}
                aria-current={active ? "page" : undefined}
                class={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md px-1 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:flex-none sm:flex-row sm:px-3 sm:py-2 ${
                  active
                    ? "text-foreground bg-muted font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Icon size={14} aria-hidden="true" />
                <span class="leading-none">{label}</span>
              </Link>
            );
          })}
          {SECONDARY_LINKS.map(({ href, label, Icon }) => {
            const active = tabIsActive(href);
            return (
              <Link
                to={href}
                aria-current={active ? "page" : undefined}
                class={`flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-md px-1 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:flex-none sm:px-2 sm:py-2 ${
                  active
                    ? "text-foreground bg-muted"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
                aria-label={label}
                title={label}
              >
                <Icon size={14} aria-hidden="true" />
              </Link>
            );
          })}
        </nav>

        <div class={isFullBleed() ? "min-h-0 w-full flex-1" : "mx-auto max-w-[70rem] px-4 sm:px-8"}>
          <GallerySettingsProvider>
            <Show when={currentPath()} keyed>
              <Outlet />
            </Show>
          </GallerySettingsProvider>
        </div>

        <Toaster label="Notifications" closeLabel="Dismiss" />
      </div>
    </div>
  );
}
