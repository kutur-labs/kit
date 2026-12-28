import ui from "@/styles/ui.gen.json";

// The first example can load before React hydrates. Reset loads a new document in the same frame.
function observeExample(frame: HTMLIFrameElement | null) {
  if (!frame) return;

  const observer = new ResizeObserver(([entry]) => {
    if (entry?.target.querySelector("#examples:not([hidden])")) {
      frame.height = String(Math.ceil(entry.target.getBoundingClientRect().height));
    }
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

// Reserve the initial example before its lazy document loads. Longer examples can still grow.
const sizeOf = (page: string) => {
  switch (page) {
    case "calendar":
    case "range-calendar":
    case "virtual-list":
      return "large";
    case "toolbar":
      return "toolbar";
    case "form":
    case "fieldset":
    case "checkbox-group":
    case "radio-group":
    case "scroll-area":
    case "avatar":
    case "accordion":
    case "file-drop":
      return "medium";
    case "date-field":
    case "time-field":
    case "date-picker":
    case "combobox":
    case "autocomplete":
    case "tabs":
    case "separator":
    case "progress":
    case "collapsible":
      return "regular";
    default:
      return "compact";
  }
};

export function GalleryPreview({ page, title }: { page: string; title: string }) {
  const src = `/examples/?page=${page}`;

  const overlay = [
    "dialog",
    "alert-dialog",
    "drawer",
    "popover",
    "tooltip",
    "preview-card",
    "toast",
  ].includes(page);

  return (
    <div className="kit-preview not-prose my-5" data-size={sizeOf(page)}>
      <iframe
        className={`block w-full ${ui.card}`}
        title={`${title} examples`}
        src={src}
        loading="lazy"
        ref={observeExample}
      />
      {overlay && (
        <a className={ui.secondaryWrapped} href={src}>
          Open {title} in a full page
        </a>
      )}
    </div>
  );
}
