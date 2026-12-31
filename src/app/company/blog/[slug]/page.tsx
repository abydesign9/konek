import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {Frame,meta,Picture} from "@/components/marketing/Showcase";
import { BLOG_POSTS, getPost, formatDate } from "@/lib/marketing/blogPosts";

export function generateStaticParams() {
  return BLOG_POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params: paramsPromise }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await paramsPromise;
  const post = getPost(params.slug);
  if (!post) return { title: "Article not found | Raviion" };
  return meta(post.title+" | Raviion",post.excerpt,"/company/blog/"+post.slug,post.photo)
}

// Renders a plain-text body: "## " lines are subheadings, "- " lines are
// bullets, "1." lines are ordered items, blank lines split paragraphs. No HTML
// is interpreted, so authored content can never inject markup.
function Article({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: { type: "h" | "p" | "ul" | "ol"; items: string[] }[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line === "") continue;
    if (line.startsWith("## ")) {
      blocks.push({ type: "h", items: [line.slice(3)] });
    } else if (line.startsWith("- ")) {
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(line.slice(2));
      else blocks.push({ type: "ul", items: [line.slice(2)] });
    } else if (/^\d+\.\s/.test(line)) {
      const item = line.replace(/^\d+\.\s/, "");
      const last = blocks[blocks.length - 1];
      if (last?.type === "ol") last.items.push(item);
      else blocks.push({ type: "ol", items: [item] });
    } else {
      blocks.push({ type: "p", items: [line] });
    }
  }
  return (
    <div className="flex flex-col gap-5">
      {blocks.map((b, i) => {
        if (b.type === "h") return <h2 key={i} className="mt-4 font-heading text-2xl font-bold text-indigo">{b.items[0]}</h2>;
        if (b.type === "p") return <p key={i} className="text-lg leading-relaxed text-indigo/70">{b.items[0]}</p>;
        if (b.type === "ul")
          return (
            <ul key={i} className="flex flex-col gap-2">
              {b.items.map((it, j) => (
                <li key={j} className="relative pl-6 text-lg text-indigo/70">
                  <span className="absolute left-1 top-3 h-1.5 w-1.5 rounded-sm bg-raviion-green" />
                  {it}
                </li>
              ))}
            </ul>
          );
        return (
          <ol key={i} className="flex flex-col gap-2">
            {b.items.map((it, j) => (
              <li key={j} className="flex gap-3 text-lg text-indigo/70">
                <span className="font-bold text-raviion-green">{j + 1}.</span>
                {it}
              </li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}

export default async function BlogPostPage({ params: paramsPromise }: { params: Promise<{ slug: string }> }) {
  const params = await paramsPromise;
  const post = getPost(params.slug);
  if (!post) notFound();

  return (
    <Frame b={false}>
      <section className="jr-hero jr-post"><div>
      <small>{post.category}</small><h1>{post.title}</h1><p>{post.excerpt}</p>
      <span>{formatDate(post.date)} · {post.readMinutes} min read</span>
      </div><Picture priority photo={post.photo}/></section>
      <article className="jr-article"><Article text={post.body}/></article>
      <nav className="rv-actions" aria-label="More reading">
      <Link href="/company/blog">All articles</Link><Link href="/personal">Personal services</Link>
      <Link className="rv-pill" href={post.photo==="journal/ceramics"?"/business-solutions/invoicing":post.photo==="journal/artist"?"/personal/receive":post.photo==="journal/airport"?"/personal/esim":"/help"}>{post.photo==="journal/ceramics"?"Explore invoices":post.photo==="journal/artist"?"Receiving money":post.photo==="journal/airport"?"Explore travel eSIMs":"Help centre"}</Link>
      </nav>
    </Frame>
  );
}
