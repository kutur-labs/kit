import type { SharedProps } from "fumadocs-ui/contexts/search";

import { useStaticSearch } from "fumadocs-core/search/client/orama-static";
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
} from "fumadocs-ui/components/dialog/search";

import ui from "@/styles/ui.gen.json";

export function StaticSearchDialog(props: SharedProps) {
  // The site is served as static files, so the browser downloads the
  // prerendered index once and searches it locally.
  const search = useStaticSearch({ from: "/api/search.json" });

  return (
    <SearchDialog {...search} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent className={ui.modal}>
        <SearchDialogHeader data-search-controls="">
          <SearchDialogIcon />
          <SearchDialogInput className={`min-w-0 px-3 ${ui.field}`} />
          <SearchDialogClose className={ui.secondary}>Esc</SearchDialogClose>
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  );
}
