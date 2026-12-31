import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { shareLink } from "../share";

const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@my-design/ui/toast", () => ({ toast }));

const link = { url: "https://moment.example/?photo=p1", title: "Edinburgh" };

function stubNavigator(navigator: Record<string, unknown>) {
  vi.stubGlobal("navigator", navigator);
}

beforeEach(() => {
  toast.error.mockReset();
});

describe("sharing links", () => {
  it("copies the link to the clipboard", async () => {
    const writeText = vi.fn(async () => {});
    stubNavigator({ clipboard: { writeText } });
    expect(await shareLink(link)).toBe(true);
    expect(writeText).toHaveBeenCalledWith(link.url);
  });

  it("falls back to the share sheet without a clipboard", async () => {
    const share = vi.fn(async () => {});
    stubNavigator({ share });
    expect(await shareLink(link)).toBe(false);
    expect(share).toHaveBeenCalledWith({ url: link.url, title: link.title });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("stays quiet when the share sheet is dismissed", async () => {
    stubNavigator({ share: vi.fn(async () => Promise.reject(new DOMException("", "AbortError"))) });
    await shareLink(link);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("reports sharing failures", async () => {
    stubNavigator({});
    await shareLink(link);
    expect(toast.error).toHaveBeenLastCalledWith("Clipboard API unavailable");
    stubNavigator({ share: vi.fn(async () => Promise.reject(new Error("Blocked"))) });
    await shareLink(link);
    expect(toast.error).toHaveBeenLastCalledWith("Blocked");
    stubNavigator({ share: vi.fn(async () => Promise.reject("nope")) });
    await shareLink(link);
    expect(toast.error).toHaveBeenLastCalledWith("Could not share this link");
  });
});
