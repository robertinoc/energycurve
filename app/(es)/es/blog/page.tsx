import type { Metadata } from "next"

import { BlogIndex } from "@/components/marketing/blog-index"
import { listPosts } from "@/lib/blog/posts"
import { buildBlogIndexStructuredData } from "@/lib/blog/structured-data"
import { marketingMetadata, serializeStructuredData } from "@/lib/seo"

const LOCALE = "es" as const

/**
 * Ready-made, and remade at most once an hour: a future `publishedAt` schedules
 * an article, and a page built once would not notice the day arriving.
 */
export const revalidate = 3600

export const metadata: Metadata = marketingMetadata("/blog", LOCALE)

export default function BlogIndexPageEs() {
  const posts = listPosts(LOCALE)

  return (
    <>
      {/* Only when there are articles. A `Blog` node listing nothing is a claim
          about emptiness, and this index is `noindex` when it is empty. */}
      {posts.length > 0 ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredData(
              buildBlogIndexStructuredData(posts, LOCALE)
            ),
          }}
        />
      ) : null}
      <BlogIndex posts={posts} locale={LOCALE} />
    </>
  )
}
