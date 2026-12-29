import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { staticFunctionMiddleware } from "@tanstack/start-static-server-functions";
import { useFumadocsLoader } from "fumadocs-core/source/client";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";
import { Suspense, use } from "react";

import { useMDXComponents } from "@/components/mdx";
import { sidebar } from "@/components/sidebar";
import { baseOptions } from "@/lib/layout-shared";
import { pageMeta } from "@/lib/meta";
import { getPageMarkdownUrl, getPageSourceUrl } from "@/lib/shared";
import { docs, source } from "@/lib/source";
import ui from "@/styles/ui.gen.json";

export const Route = createFileRoute("/docs/$")({
  component: Page,
  loader: async ({ params }) => {
    const slugs = params._splat?.split("/").filter(Boolean) ?? [];
    const data = await serverLoader({ data: slugs });
    await docs.client().getPage(data.path)?.preload();

    return data;
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageMeta({
          title: `${loaderData.title} | Kutur Kit`,
          description: loaderData.description,
          path: loaderData.url,
        })
      : {},
});

// The static middleware writes each result to JSON during prerendering, so
// client navigation works on a static host without a server function endpoint.
const serverLoader = createServerFn({
  method: "GET",
})
  .middleware([staticFunctionMiddleware])
  .validator((slugs: string[]) => slugs)
  .handler(async ({ data: slugs }) => {
    const page = source.getPage(slugs);

    // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router signals 404 responses by throwing `notFound()`
    if (!page) throw notFound();

    return {
      path: page.path,
      markdownUrl: getPageMarkdownUrl(page).url,
      title: page.data.title,
      description: page.data.description ?? "",
      url: page.url,
      pageTree: await source.serializePageTree(source.getPageTree()),
    };
  });

type PageData = Awaited<ReturnType<typeof serverLoader>>;

function Content({
  path,
  markdownUrl,
  title,
  description,
}: Pick<PageData, "path" | "markdownUrl" | "title" | "description">) {
  const page = docs.client().getPage(path);

  if (!page) throw new Error(`unknown page: ${path}`);

  const { toc } = use(page.load());
  const MDX = page.body;

  return (
    <DocsPage
      toc={toc}
      tableOfContent={{ style: "block" }}
      tableOfContentPopover={{ style: "block", trigger: { "aria-label": "On this page" } }}
    >
      <DocsTitle>{title}</DocsTitle>
      <DocsDescription>{description}</DocsDescription>
      <div className="flex flex-wrap gap-2 items-center border-b -mt-4 pb-6">
        <MarkdownCopyButton className={ui.action} markdownUrl={markdownUrl} />
        <ViewOptionsPopover
          className={ui.action}
          markdownUrl={markdownUrl}
          githubUrl={getPageSourceUrl(path)}
        />
      </div>
      <DocsBody>
        <MDX components={useMDXComponents()} />
      </DocsBody>
    </DocsPage>
  );
}

function Page() {
  const { path, pageTree, markdownUrl, title, description } = useFumadocsLoader(
    Route.useLoaderData(),
  );

  return (
    // Fumadocs widens each column once its content is parsed, and slides the sidebar's open over
    // 150 ms. Reserve both, so an article painted before then stays in place.
    <DocsLayout
      {...baseOptions()}
      tree={pageTree}
      sidebar={{ components: sidebar }}
      containerProps={{ className: "md:[--fd-sidebar-width:268px] xl:[--fd-toc-width:268px]" }}
    >
      <Suspense>
        <Content path={path} markdownUrl={markdownUrl} title={title} description={description} />
      </Suspense>
    </DocsLayout>
  );
}
