import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { PageFrame } from "@/components/page-frame";
import { HeadingsMenu } from "@/components/side-menu";
import { renderMarkdown } from "@/lib/mdx";
import { headingsOf } from "@/lib/toc";

export const metadata: Metadata = { title: "User guide" };

/** The guide's text lives in docs/user-guide.md, so it also reads well on GitHub. */
const GUIDE = path.join(process.cwd(), "docs", "user-guide.md");

async function guideHeadings() {
  "use cache";
  cacheLife("max");
  return headingsOf(fs.readFileSync(GUIDE, "utf8"), "md");
}

async function GuideBody() {
  "use cache";
  cacheLife("max");
  return <div className="prose">{await renderMarkdown(fs.readFileSync(GUIDE, "utf8"), "md")}</div>;
}

/** /help: the user guide, opened from the ? button in the header. */
export default async function HelpPage() {
  return (
    <PageFrame
      crumbs={[{ label: "Notes", href: "/" }, { label: "User guide" }]}
      menu={<HeadingsMenu title="User guide" headings={await guideHeadings()} />}
    >
      <article className="with-margin note">
        <header className="note-header">
          <h1>User guide</h1>
        </header>
        <GuideBody />
      </article>
    </PageFrame>
  );
}
