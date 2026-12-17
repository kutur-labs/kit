import type { SidebarPageTreeComponents } from "fumadocs-ui/components/sidebar/page-tree";

import { usePathname } from "fumadocs-core/framework";
import {
  SidebarFolder,
  SidebarFolderContent,
  SidebarFolderLink,
  SidebarFolderTrigger,
  SidebarItem,
} from "fumadocs-ui/components/sidebar/base";
import { useTreePath } from "fumadocs-ui/contexts/tree";

// Indent each nested list once. Fumadocs' default rows set both padding and inline padding-start.
const row =
  "flex w-full items-center gap-2 rounded-lg p-2 text-start text-fd-muted-foreground wrap-anywhere hover:bg-fd-accent data-[active=true]:bg-fd-primary/10 data-[active=true]:text-fd-primary [&_svg]:size-4";

export const sidebar: Partial<SidebarPageTreeComponents> = {
  Item({ item }) {
    const path = usePathname();

    return (
      <SidebarItem
        className={row}
        href={item.url}
        active={path === item.url}
        external={item.external ?? false}
        icon={item.icon}
      >
        {item.name}
      </SidebarItem>
    );
  },
  Folder({ item, children }) {
    const path = usePathname();
    const active = useTreePath().includes(item);

    return (
      <SidebarFolder
        active={active}
        defaultOpen={item.defaultOpen ?? false}
        collapsible={item.collapsible ?? true}
      >
        {item.index ? (
          <SidebarFolderLink className={row} href={item.index.url} active={path === item.index.url}>
            {item.name}
          </SidebarFolderLink>
        ) : (
          <SidebarFolderTrigger className={row}>{item.name}</SidebarFolderTrigger>
        )}
        <SidebarFolderContent className="ms-2 border-s ps-2">{children}</SidebarFolderContent>
      </SidebarFolder>
    );
  },
};
