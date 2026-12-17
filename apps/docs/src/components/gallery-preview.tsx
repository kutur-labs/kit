// The first example can load before React hydrates. Reset loads a new document in the same frame.
function observeExample(frame: HTMLIFrameElement | null) {
  if (!frame) return;

  const observer = new ResizeObserver(([entry]) => {
    if (entry)
      frame.height = String(
        Math.max(320, Math.ceil(entry.target.getBoundingClientRect().height) + 2),
      );
  });

  function connect() {
    observer.disconnect();
    const body = frame?.contentDocument?.body;

    if (body) observer.observe(body);
  }

  connect();
  frame.addEventListener("load", connect);

  return () => {
    frame.removeEventListener("load", connect);
    observer.disconnect();
  };
}

export function GalleryPreview({ page, title }: { page: string; title: string }) {
  return (
    <iframe
      className="not-prose my-5 block w-full rounded-xl border bg-fd-card"
      title={`${title} examples`}
      src={`/examples/?page=${page}`}
      loading="lazy"
      height={360}
      ref={observeExample}
    />
  );
}
