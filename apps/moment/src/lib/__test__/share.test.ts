import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { shareLink } from "../share";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@my-moment/ui", () => ({ toast }));

const link = { url: "https://moment.example/?photo=p1", title: "Edinburgh" };

function stubNavigator(navigator: Record<string, unknown>) {
  vi.stubGlobal("navigator", navigator);
}

beforeEach(() => {
  toast.success.mockReset();
  toast.error.mockReset();
});

describe("sharing links", () => {
  it("copies the link to the clipboard", async () => {
    const writeText = vi.fn(async () => {});
    stubNavigator({ clipboard: { writeText } });
    await shareLink({ ...link, successMessage: "Copied photo" });
    expect(writeText).toHaveBeenCalledWith(link.url);
    expect(toast.success).toHaveBeenCalledWith("Copied photo");
    await shareLink(link);
    expect(toast.success).toHaveBeenLastCalledWith("Link copied");
  });

  it("falls back to the share sheet without a clipboard", async () => {
    const share = vi.fn(async () => {});
    stubNavigator({ share });
    await shareLink(link);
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
