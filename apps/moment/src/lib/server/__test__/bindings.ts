type Stored = { value: string | ArrayBuffer; metadata: unknown };

export function memoryKv() {
  const values = new Map<string, Stored>();
  const read = (stored: Stored, type: string) => {
    if (type === "json" && typeof stored.value === "string") return JSON.parse(stored.value);
    return stored.value;
  };
  return {
    values,
    get: async (key: string, type = "text") => {
      const stored = values.get(key);
      return stored ? read(stored, type) : null;
    },
    getWithMetadata: async (key: string, type = "text") => {
      const stored = values.get(key);
      return stored
        ? { value: read(stored, type), metadata: stored.metadata }
        : { value: null, metadata: null };
    },
    put: async (key: string, value: string | ArrayBuffer, options: { metadata?: unknown } = {}) => {
      values.set(key, { value, metadata: "metadata" in options ? options.metadata : null });
    },
    delete: async (key: string) => {
      values.delete(key);
    },
  };
}

export const indexHtml =
  "<!doctype html><html><head><title>My Moment</title></head><body><div id=app></div></body></html>";

export function assets() {
  return {
    fetch: async (request: Request) => {
      const { pathname } = new URL(request.url);
      if (pathname === "/")
        return new Response(indexHtml, { headers: { "content-type": "text/html" } });
      if (pathname === "/missing.png") return new Response("missing", { status: 404 });
      return new Response(new Uint8Array([1, 2, 3]), {
        headers: { "content-type": pathname.endsWith(".json") ? "application/json" : "image/png" },
      });
    },
  };
}

type Element = {
  setInnerContent(content: string): void;
  setAttribute(name: string, value: string): void;
  append(content: string): void;
  prepend(content: string): void;
};

export class TestHTMLRewriter {
  private handlers: [string, { element(element: Element): void }][] = [];

  on(selector: string, handler: { element(element: Element): void }) {
    this.handlers.push([selector, handler]);
    return this;
  }

  transform(response: Response) {
    const handlers = this.handlers;
    const body = response.text().then((html) => {
      let output = html;
      for (const [selector, handler] of handlers) {
        handler.element({
          setInnerContent: (content) => {
            output = output.replace(/<title>.*?<\/title>/, `<title>${content}</title>`);
          },
          setAttribute: () => {},
          append: (content) => {
            output = output.replace(`</${selector}>`, `${content}</${selector}>`);
          },
          prepend: (content) => {
            output = output.replace(`<${selector}>`, `<${selector}>${content}`);
          },
        });
      }
      return output;
    });
    return new Response(
      new ReadableStream({
        async start(controller) {
          controller.enqueue(new TextEncoder().encode(await body));
          controller.close();
        },
      }),
      response,
    );
  }
}

export function memoryCaches() {
  const stores = new Map<string, Map<string, Response>>();
  return {
    stores,
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      if (!store) throw new Error(`Cache ${name} is missing`);
      return {
        match: async (request: Request) => {
          const cached = store.get(request.url);
          return cached ? cached.clone() : undefined;
        },
        put: async (request: Request, response: Response) => {
          store.set(request.url, response);
        },
      };
    },
  };
}
