import ui from "@/styles/ui.gen.json";

// The first example can load before React hydrates. Reset loads a new document in the same frame.
function observeExample(frame: HTMLIFrameElement | null) {
  if (!frame) return;

  const observer = new ResizeObserver(([entry]) => {
    if (entry)
      frame.height = String(Math.max(320, Math.ceil(entry.target.getBoundingClientRect().height)));
  });

  // The reader can override the system theme without reloading the example or losing its state.
  function syncTheme() {
    const root = frame?.contentDocument?.documentElement;

    if (root) root.style.colorScheme = getComputedStyle(document.documentElement).colorScheme;
  }

  const theme = new MutationObserver(syncTheme);

  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });

  function connect() {
    syncTheme();
    observer.disconnect();
    const body = frame?.contentDocument?.body;

    if (body) observer.observe(body);
  }

  connect();
  frame.addEventListener("load", connect);

  return () => {
    theme.disconnect();
    frame.removeEventListener("load", connect);
    observer.disconnect();
  };
}

export function GalleryPreview({ page, title }: { page: string; title: string }) {
  return (
    <iframe
      className={`not-prose my-5 block w-full ${ui.card}`}
      title={`${title} examples`}
      src={`/examples/?page=${page}`}
      loading="lazy"
      height={360}
      ref={observeExample}
    />
  );
}
