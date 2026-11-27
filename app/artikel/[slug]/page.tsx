import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCard, ArticleCover } from "@/components/ArticleCard";
import { ShareButton } from "@/components/ShareButton";
import { categoryTone, getArticle, getArticles } from "@/lib/articles";
import { sanitizeArticleHtml } from "@/lib/sanitizeArticleHtml";

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getArticles()).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/artikel/[slug]">): Promise<Metadata> {
  const a = await getArticle((await params).slug);
  return a
    ? { title: a.title, description: a.excerpt, openGraph: { type: "article" } }
    : { title: "Artikel tidak ditemukan", alternates: { canonical: null } };
}

export default async function ArticlePage({
  params,
}: PageProps<"/artikel/[slug]">) {
  const a = await getArticle((await params).slug);
  if (!a) notFound();
  const others = (await getArticles())
    .filter((x) => x.slug !== a.slug)
    .slice(0, 2);

  // Rich-editor output is HTML; legacy plain-text bodies get the old
  // paragraph/heading/bullet parser so pre-rich articles keep reading well.
  const isHtml = /<\w+[^>]*>/.test(a.rawBody);
  const cleanHtml = isHtml ? sanitizeArticleHtml(a.rawBody) : null;

  return (
    <article>
      <div className="mx-auto max-w-3xl px-4 pt-10">
        <nav className="text-sm text-muted">
          <Link href="/artikel" className="hover:text-leaf-700">
            Artikel
          </Link>{" "}
          / <span className={categoryTone(a.category)}>{a.category}</span>
        </nav>
        <h1 className="mt-4 text-4xl leading-tight font-extrabold text-ink sm:text-5xl">
          {a.title}
        </h1>
        <p className="mt-3 text-sm text-muted">
          {new Date(a.date + "T00:00").toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}{" "}
          · {a.readMinutes} menit baca
        </p>
        <ShareButton title={a.title} slug={a.slug} />
      </div>

      <div className="mx-auto mt-8 max-w-4xl px-4">
        <ArticleCover article={a} className="aspect-[21/9] rounded-3xl" />
      </div>

      <div className="mx-auto max-w-3xl px-4 py-10 text-lg">
        {a.excerpt && (
          <p className="text-ink!" style={{ fontWeight: 500 }}>{a.excerpt}</p>
        )}
        <div className="prose-healthila mt-6">
          {cleanHtml ? (
            <div dangerouslySetInnerHTML={{ __html: cleanHtml }} />
          ) : (
            a.body.map((block, i) =>
              block.startsWith("## ") ? (
                <h2 key={i}>{block.slice(3)}</h2>
              ) : block.startsWith("- ") ? (
                <ul key={i}>
                  {block.split("\n").map((li) => (
                    <li key={li}>{li.replace(/^- /, "")}</li>
                  ))}
                </ul>
              ) : (
                <p key={i}>{block}</p>
              ),
            )
          )}
        </div>

        {/* Buttons live OUTSIDE .prose-healthila so the body-style `a` rules
            don't overwrite their colour / weight / underline. */}
        {a.related && (
          <div className="mt-10">
            <Link
              href={a.related.href}
              className="inline-flex h-12 items-center rounded-full bg-leaf-700 px-6 text-base font-bold text-white hover:bg-leaf-900"
            >
              {a.related.label} →
            </Link>
          </div>
        )}
        <div className="mt-10 border-t border-leaf-700/10 pt-6">
          <p className="text-sm font-semibold text-ink">Suka artikel ini?</p>
          <p className="text-sm text-muted">Bagikan ke teman &amp; keluarga 👇</p>
          <ShareButton title={a.title} slug={a.slug} />
        </div>
      </div>

      {others.length > 0 && (
        <section className="bg-leaf-50">
          <div className="mx-auto max-w-5xl px-4 py-14">
            <h2 className="text-3xl font-extrabold text-ink">Baca juga</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {others.map((o) => (
                <ArticleCard key={o.slug} article={o} />
              ))}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}
