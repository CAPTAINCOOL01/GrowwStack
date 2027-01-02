/**
 * Generates every static page after `vite build`: case studies, blog posts,
 * the blog index, and one sitemap covering all of them.
 *
 * These are content pages with no interactivity, so they are emitted as real
 * HTML rather than client-rendered routes. A crawler gets the copy, headings
 * and structured data in the first response instead of having to execute the
 * bundle — which matters more for AI crawlers, which are less patient about
 * running JavaScript. Plain Node, so it runs in Vercel's build.
 *
 * cleanUrls serves dist/blog/<slug>.html at /blog/<slug>.
 *
 * One sitemap writer lives here on purpose: when case studies and blog posts
 * each wrote their own, they raced and the last one won.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyticsSnippet } from "./analytics-snippet.mjs";
import { blogLocales, postLanguage } from "./blog-locales.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const ORIGIN = "https://growwstack.in";

const studies = JSON.parse(
  fs.readFileSync(path.join(root, "src/content/case-studies.json"), "utf8"),
);

const servicesDir = path.join(root, "src/content/services");
const services = fs
  .readdirSync(servicesDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(servicesDir, f), "utf8")));

const blogDir = path.join(root, "src/content/blog");
const posts = fs
  .readdirSync(blogDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(blogDir, f), "utf8")))
  // `draft: true` keeps a post out of the build entirely, so publishing can be
  // staggered without deleting work.
  .filter((p) => !p.draft)
  .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));

// Check languages before writing pages so a typo cannot silently produce English metadata.
posts.forEach(postLanguage);
const languages = Object.keys(blogLocales).filter((language) => posts.some((p) => postLanguage(p) === language));

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Escape first, then re-introduce links from a [text](/path) token. Escaping
 * happens before linkifying so author text can never inject markup; only
 * same-site paths and https URLs are allowed through. Links to other sites
 * get the same rel as the Sources list.
 */
function inline(text) {
  return esc(text).replace(
    /\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)/g,
    (_m, label, href) =>
      href.startsWith("/") || /^https:\/\/growwstack\.in(\/|$)/.test(href)
        ? `<a href="${href}">${label}</a>`
        : `<a href="${href}" rel="noopener noreferrer">${label}</a>`,
  );
}

function findCss() {
  const assets = path.join(dist, "assets");
  const file = fs.readdirSync(assets).find((f) => f.endsWith(".css"));
  if (!file) throw new Error("No built CSS found in dist/assets");
  return `/assets/${file}`;
}

const ANALYTICS = analyticsSnippet();

const VERIFY =
  '<meta name="google-site-verification" content="hNmg2XkeP3fmFhpV0CLhl85GMDJYZSv4h6Fct36obAM" />';

function shell({ url, metaTitle, metaDescription, css, ld, body, type = "website", language = "en-IN", multilingual = false }) {
  const ui = blogLocales[language];
  return `<!doctype html>
<html lang="${language}" data-theme="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#07111d" />
    <script src="/theme.js"></script>
    ${VERIFY}
    <title>${esc(metaTitle)}</title>
    <meta name="description" content="${esc(metaDescription)}" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link rel="canonical" href="${url}" />

    <meta property="og:type" content="${type}" />
    <meta property="og:site_name" content="GrowwStack" />
    <meta property="og:locale" content="${language.replace("-", "_")}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${esc(metaTitle)}" />
    <meta property="og:description" content="${esc(metaDescription)}" />
    <meta property="og:image" content="${ORIGIN}/og.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(metaTitle)}" />
    <meta name="twitter:description" content="${esc(metaDescription)}" />
    <meta name="twitter:image" content="${ORIGIN}/og.png" />

    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    ${multilingual ? '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&amp;family=Noto+Sans+Devanagari:wght@400;500;600;700&amp;family=Noto+Sans+Gujarati:wght@400;500;600;700&amp;display=swap" />' : ""}
    <link rel="stylesheet" href="${css}" />
    ${ANALYTICS}

${ld.map((b) => `    <script type="application/ld+json">${JSON.stringify(b)}</script>`).join("\n")}
  </head>
  <body class="gs-content-page">
    <div class="gs-site gs-case">
      <a class="gs-skip-link" href="#main-content">${ui.skip}</a>
      <header class="gs-case__bar">
        <div class="gs-shell gs-case__bar-inner">
          <a class="gs-case__back" href="/">&larr; GrowwStack</a>
          <nav class="gs-case__nav" aria-label="${ui.navigation}">
            <button class="gs-theme-toggle" type="button" data-theme-toggle title="${ui.theme}"><svg class="gs-theme-toggle__sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg><svg class="gs-theme-toggle__moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M20.8 13a9 9 0 0 1-9.8-9.8A9 9 0 1 0 20.8 13Z"/></svg><span class="gs-theme-toggle__light-label gs-visually-hidden">${ui.light}</span><span class="gs-theme-toggle__dark-label gs-visually-hidden">${ui.dark}</span></button>
            <a href="/services">Services</a>
            <a href="/blog">${ui.blog}</a>
            <a class="gs-button gs-button--small gs-button--dark" href="/partnership#apply">${ui.partner}</a>
          </nav>
        </div>
      </header>
      <main id="main-content">
${body}
      </main>
      <footer class="gs-case__foot">
        <div class="gs-shell gs-case__foot-inner">
          <p>${ui.footer}</p>
          <nav class="gs-case__foot-links" aria-label="Footer">
            <a href="/">GrowwStack: SEO, AEO &amp; GEO agency</a>
            <a href="/services">SEO services</a>
            <a href="/services#search-visibility">AEO &amp; GEO</a>
            <a href="/blog/aeo-geo-services-india">AEO &amp; GEO services</a>
            <a href="/blog/ecommerce-seo-services-india">E-commerce SEO services</a>
            <a href="/services/shopify-seo">Shopify SEO services</a>
            <a href="/partnership">No-upfront revenue share</a>
            <a href="/work">Our work</a>
            <a href="/about">About</a>
            <a href="/contact">Contact</a>
            <a href="/blog">All guides</a>
            <a href="mailto:ceo-office@growwstack.in">ceo-office@growwstack.in</a>
          </nav>
        </div>
      </footer>
    </div>
  </body>
</html>
`;
}

/* ----------------------------------- sections and FAQ shared by posts and service pages */

function sectionsHtml(list) {
  return list
    .map((s) => {
      const paras = (s.paragraphs || []).map((p) => `              <p>${inline(p)}</p>`).join("\n");
      let list = "";
      if (s.list && s.list.length) {
        const tag = s.listType === "number" ? "ol" : "ul";
        const cls = s.listType === "number" ? "gs-post__steps" : "gs-post__list";
        list = `\n              <${tag} class="${cls}">\n${s.list
          .map((i) => `                <li>${inline(i)}</li>`)
          .join("\n")}\n              </${tag}>`;
      }
      let table = "";
      if (s.table && s.table.head && s.table.rows) {
        table = `\n              <div class="gs-post__table-wrap"><table class="gs-post__table">${s.table.caption ? `<caption>${esc(s.table.caption)}</caption>` : ""}
                <thead><tr>${s.table.head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
                <tbody>
${s.table.rows.map((r) => `                  <tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join("")}</tr>`).join("\n")}
                </tbody>
              </table></div>`;
      }
      const after = (s.after || []).map((p) => `              <p>${inline(p)}</p>`).join("\n");
      return `            <section class="gs-post__section">
              <h2>${esc(s.heading)}</h2>
${paras}${list}${table}${after ? "\n" + after : ""}
            </section>`;
    })
    .join("\n\n");
}

function faqHtml(post) {
  return post.faq && post.faq.length
    ? `            <section class="gs-post__section gs-post__faq" aria-label="${esc(post.faqHeading || "Frequently asked questions")}">
              <h2>${esc(post.faqHeading || "Frequently asked questions")}</h2>
${post.faq.map((f) => `              <h3>${esc(f.q)}</h3>\n              <p>${inline(f.a)}</p>`).join("\n")}
            </section>`
    : "";
}

/* ---------------------------------------------------------------- blog post */

function postBody(post) {
  const language = postLanguage(post);
  const ui = blogLocales[language];
  const byline = `<p class="gs-post__meta">
              <span class="gs-post__cat">${esc(post.category)}</span>
              <a href="/blog/${ui.slug}" lang="${language}">${ui.name}</a>
              <time datetime="${esc(post.publishedAt)}">${esc(formatDate(post.publishedAt, language))}</time>
              <span>${esc(post.readingTime)}</span>
              <span>${ui.by} <a href="/">GrowwStack</a></span>
              ${post.updatedAt ? `<span>${ui.updated} <time datetime="${esc(post.updatedAt)}">${esc(formatDate(post.updatedAt, language))}</time></span>` : ""}
            </p>`;

  const sections = sectionsHtml(post.sections);

  const faq = faqHtml(post);

  const sources = (post.sources || []).map((source) => {
    const url = new URL(source.url);
    if (url.protocol !== "https:") throw new Error("Article source must use HTTPS");
    return `<li><a href="${esc(url.href)}" rel="noopener noreferrer">${esc(source.title)}</a></li>`;
  });
  const sourceBlock = sources.length ? `<section class="gs-post__section" aria-label="${ui.sources}"><h2>${ui.sources}</h2><ul class="gs-post__list">${sources.join("\n")}</ul></section>` : "";

  const related = (post.related || [])
    .map((slug) => posts.find((p) => p.slug === slug))
    .filter(Boolean);

  const relatedBlock = related.length
    ? `            <nav class="gs-case__more" aria-label="${ui.related}">
              <h2>${ui.related}</h2>
              <ul>
${related
  .map(
    (r) =>
      `                <li lang="${postLanguage(r)}"><a href="/blog/${r.slug}" hreflang="${postLanguage(r)}"><strong>${esc(r.title)}</strong><span>${esc(r.category)} · ${blogLocales[postLanguage(r)].name}</span></a></li>`,
  )
  .join("\n")}
              </ul>
            </nav>`
    : "";

  return `        <article class="gs-section gs-case__body gs-post">
          <div class="gs-shell">
            <nav class="gs-case__crumbs" aria-label="${ui.breadcrumb}">
              <a href="/">${ui.home}</a> <span aria-hidden="true">/</span>
              <a href="/blog">${ui.blog}</a> <span aria-hidden="true">/</span>
              <a href="/blog/${ui.slug}">${ui.name}</a> <span aria-hidden="true">/</span>
              <span>${esc(post.category)}</span>
            </nav>

            ${languageNav(language)}
            ${byline}
            <h1 class="gs-case__title gs-post__title">${esc(post.title)}</h1>

${(post.intro || []).map((p) => `            <p class="gs-post__intro">${inline(p)}</p>`).join("\n")}
${ui.nextStep ? `            <p class="gs-post__next">${ui.nextStep}</p>` : ""}

${sections}

${faq}

            <aside class="gs-post__takeaway">
              <p class="gs-post__takeaway-label">${ui.takeaway}</p>
              <p>${inline(post.takeaway)}</p>
            </aside>

            <section class="gs-case__cta">
              <h2>${ui.ctaTitle}</h2>
              <p>${ui.ctaText}</p>
              <div class="gs-case__cta-actions">
                <a class="gs-button gs-button--primary" href="/partnership#build">${ui.build}</a>
                <a class="gs-button gs-button--secondary" href="/partnership#apply">${ui.apply}</a>
              </div>
            </section>

${sourceBlock}

${relatedBlock}
          </div>
        </article>`;
}

function formatDate(iso, language = "en-IN") {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString(language, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// FAQPage is built from the same array that renders the visible FAQ.
const plain = (t) => String(t).replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
function faqPageLd(faq, url) {
  if (!faq || !faq.length) return [];
  return [{
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: plain(f.a) },
    })),
  }];
}

function postLd(post) {
  const url = `${ORIGIN}/blog/${post.slug}`;
  const ui = blogLocales[postLanguage(post)];
  const faqLd = faqPageLd(post.faq, url);
  return [
    ...faqLd,
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      "@id": `${url}#post`,
      headline: post.title,
      description: post.metaDescription,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt || post.publishedAt,
      author: { "@type": "Organization", "@id": `${ORIGIN}/#organization`, name: "GrowwStack", url: ORIGIN },
      publisher: { "@type": "Organization", "@id": `${ORIGIN}/#organization`, name: "GrowwStack", url: ORIGIN },
      isPartOf: { "@id": `${ORIGIN}/#website` },
      image: `${ORIGIN}/og.png`,
      inLanguage: postLanguage(post),
      articleSection: post.category,
      mainEntityOfPage: url,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: ui.home, item: `${ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: ui.blog, item: `${ORIGIN}/blog` },
        { "@type": "ListItem", position: 3, name: ui.name, item: `${ORIGIN}/blog/${ui.slug}` },
        { "@type": "ListItem", position: 4, name: post.title, item: url },
      ],
    },
  ];
}

/* --------------------------------------------------------------- blog index */

function languageNav(language = "en-IN", currentPath = "") {
  const ui = blogLocales[language];
  const link = (href, label, lang) => `<a href="${href}" lang="${lang}"${currentPath === href ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<nav class="gs-blog-languages" aria-label="${ui.languages}">
              <span>${ui.languages}</span>
              ${link("/blog", ui.all, language)}
              ${languages.map((lang) => link(`/blog/${blogLocales[lang].slug}`, blogLocales[lang].name, lang)).join("\n              ")}
            </nav>`;
}

function indexBody(language) {
  const ui = blogLocales[language || "en-IN"];
  const collection = language ? posts.filter((p) => postLanguage(p) === language) : posts;
  const cards = collection
    .map(
      (p) => `              <li class="gs-bloglist__item" lang="${postLanguage(p)}">
                <a href="/blog/${p.slug}" hreflang="${postLanguage(p)}">
                  <p class="gs-post__meta">
                    <span class="gs-post__cat">${esc(p.category)}</span>
                    <span>${blogLocales[postLanguage(p)].name}</span>
                    <span>${esc(p.readingTime)}</span>
                  </p>
                  <h2>${esc(p.title)}</h2>
                  <p class="gs-bloglist__excerpt">${esc(p.excerpt)}</p>
                  <span class="gs-bloglist__more">${blogLocales[postLanguage(p)].read} <span aria-hidden="true">&rarr;</span></span>
                </a>
              </li>`,
    )
    .join("\n");

  return `        <div class="gs-section gs-case__body">
          <div class="gs-shell">
            <nav class="gs-case__crumbs" aria-label="${ui.breadcrumb}">
              <a href="/">${ui.home}</a> <span aria-hidden="true">/</span>
              ${language ? `<a href="/blog">${ui.blog}</a> <span aria-hidden="true">/</span><span>${ui.name}</span>` : `<span>${ui.blog}</span>`}
            </nav>
            <p class="gs-eyebrow">${ui.eyebrow}</p>
            <h1 class="gs-case__title">${language ? ui.title : "SEO, AEO and GEO guides to grow organic traffic"}</h1>
            <p class="gs-case__summary">${ui.summary}</p>
            ${languageNav(language, language ? `/blog/${ui.slug}` : "/blog")}
            <ul class="gs-bloglist">
${cards}
            </ul>
          </div>
        </div>`;
}

/* ------------------------------------------------------------- case studies */

// A named client links out, so the URL is validated like article sources.
function clientUrl(study) {
  const url = new URL(study.client.url);
  if (url.protocol !== "https:") throw new Error("Client URL must use HTTPS");
  return url.href;
}

function clientLine(study) {
  if (!study.client) return "";
  return `                <p class="gs-case__note">Client: <a href="${esc(clientUrl(study))}" rel="noopener">${esc(study.client.name)}</a></p>\n`;
}

function studyBody(study) {
  const list = (items) =>
    items.map((i) => `                <li>${inline(i)}</li>`).join("\n");

  return `        <article class="gs-section gs-case__body">
          <div class="gs-shell">
            <nav class="gs-case__crumbs" aria-label="Breadcrumb">
              <a href="/">Home</a> <span aria-hidden="true">/</span>
              <a href="/work">Case studies</a> <span aria-hidden="true">/</span>
              <span>${esc(study.sector)}</span>
            </nav>

            <div class="gs-case__overview">
              <div>
                <p class="gs-eyebrow"><span aria-hidden="true">${esc(study.sector)}</span>${esc(study.mandate)}</p>
                <h1 class="gs-case__title">${esc(study.headline)}</h1>
                <p class="gs-case__summary">${esc(study.summary)}</p>
${clientLine(study)}              </div>
              <div class="gs-case__metric">
                <span class="gs-case__metric-value">${esc(study.headlineMetric.value)}</span>
                <span class="gs-case__metric-label">${esc(study.headlineMetric.label)}</span>
              </div>
            </div>

            <div class="gs-case__sections">
            <section class="gs-case__block">
              <h2>The problem</h2>
              <ul class="gs-case__list">
${list(study.problem)}
              </ul>
            </section>

            <section class="gs-case__block">
              <h2>Systems we built</h2>
              <ul class="gs-case__list gs-case__list--systems">
${list(study.systems)}
              </ul>
            </section>

            <section class="gs-case__block">
              <h2>How we approached it</h2>
              <ol class="gs-case__steps">
${list(study.approach)}
              </ol>
            </section>

            <section class="gs-case__block">
              <h2>Where it stands</h2>
              <p>${esc(study.outcome)}</p>
              <p class="gs-case__note">${esc(study.relatedNote)}</p>
            </section>
            </div>

            <section class="gs-case__cta">
              <h2>Building something similar?</h2>
              <p>
                Tell us about your business. We take on a few partnerships at a time and will tell you if we are a fit.
              </p>
              <div class="gs-case__cta-actions">
                <a class="gs-button gs-button--primary" href="/partnership#apply">Apply for a growth partnership</a>
                <a class="gs-button gs-button--secondary" href="/partnership#build">Request a website build</a>
              </div>
            </section>

            <nav class="gs-case__more" aria-label="Other case studies">
              <h2>Other partnerships</h2>
              <ul>
${studies
  .filter((s) => s.slug !== study.slug)
  .map(
    (s) =>
      `                <li><a href="/case-studies/${s.slug}"><strong>${esc(s.sector)}</strong><span>${esc(s.mandate)}</span></a></li>`,
  )
  .join("\n")}
              </ul>
            </nav>
          </div>
        </article>`;
}

function studyLd(study) {
  const url = `${ORIGIN}/case-studies/${study.slug}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      "@id": `${url}#article`,
      headline: study.title,
      description: study.metaDescription,
      about: study.client
        ? [{ "@type": "Thing", name: study.sector }, { "@type": "Organization", name: study.client.name, url: clientUrl(study) }]
        : { "@type": "Thing", name: study.sector },
      ...(study.publishedAt || study.updatedAt ? { datePublished: study.publishedAt || study.updatedAt } : {}),
      ...(study.updatedAt || study.publishedAt ? { dateModified: study.updatedAt || study.publishedAt } : {}),
      isPartOf: { "@id": `${ORIGIN}/#website` },
      publisher: { "@id": `${ORIGIN}/#organization` },
      author: { "@id": `${ORIGIN}/#founder` },
      image: `${ORIGIN}/og.png`,
      inLanguage: "en-IN",
      mainEntityOfPage: url,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "Case studies", item: `${ORIGIN}/work` },
        { "@type": "ListItem", position: 3, name: study.title, item: url },
      ],
    },
  ];
}

/* ------------------------------------------------------------ service pages */

// One JSON file per service in src/content/services. These answer "should I hire
// you for this?"; the how-to for the same topic stays in its blog guide.
function serviceBody(service) {
  return `        <article class="gs-section gs-case__body gs-post">
          <div class="gs-shell">
            <nav class="gs-case__crumbs" aria-label="Breadcrumb">
              <a href="/">Home</a> <span aria-hidden="true">/</span>
              <a href="/services">Services</a> <span aria-hidden="true">/</span>
              <span>${esc(service.name)}</span>
            </nav>

            <h1 class="gs-case__title gs-post__title">${esc(service.title)}</h1>

${service.intro.map((p) => `            <p class="gs-post__intro">${inline(p)}</p>`).join("\n")}
            <div class="gs-case__cta-actions">
              <a class="gs-button gs-button--primary" href="/contact">Talk to us about your store</a>
              <a class="gs-button gs-button--secondary" href="/partnership">How revenue share works</a>
            </div>

${sectionsHtml(service.sections)}

${faqHtml(service)}

            <section class="gs-case__cta">
              <h2>${esc(service.cta.title)}</h2>
              <p>${inline(service.cta.text)}</p>
              <div class="gs-case__cta-actions">
                <a class="gs-button gs-button--primary" href="/contact">Contact GrowwStack</a>
              </div>
            </section>
          </div>
        </article>`;
}

function serviceLd(service) {
  const url = `${ORIGIN}/services/${service.slug}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      "@id": `${url}#service`,
      name: service.name,
      serviceType: service.name,
      description: service.metaDescription,
      url,
      provider: { "@type": "Organization", "@id": `${ORIGIN}/#organization`, name: "GrowwStack", url: ORIGIN },
      areaServed: { "@type": "Country", name: "India" },
    },
    ...faqPageLd(service.faq, url),
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "Services", item: `${ORIGIN}/services` },
        { "@type": "ListItem", position: 3, name: service.name, item: url },
      ],
    },
  ];
}

/* ------------------------------------------------------------------- output */

const css = findCss();

fs.mkdirSync(path.join(dist, "case-studies"), { recursive: true });
for (const study of studies) {
  const url = `${ORIGIN}/case-studies/${study.slug}`;
  fs.writeFileSync(
    path.join(dist, "case-studies", `${study.slug}.html`),
    shell({
      url,
      metaTitle: study.metaTitle,
      metaDescription: study.metaDescription,
      css,
      ld: studyLd(study),
      body: studyBody(study),
      type: "article",
    }),
  );
}
console.log(`  case studies -> ${studies.length}`);

fs.mkdirSync(path.join(dist, "services"), { recursive: true });
for (const service of services) {
  fs.writeFileSync(
    path.join(dist, "services", `${service.slug}.html`),
    shell({
      url: `${ORIGIN}/services/${service.slug}`,
      metaTitle: service.metaTitle,
      metaDescription: service.metaDescription,
      css,
      ld: serviceLd(service),
      body: serviceBody(service),
    }),
  );
}
console.log(`  services     -> ${services.length}`);

fs.mkdirSync(path.join(dist, "blog"), { recursive: true });
for (const post of posts) {
  fs.writeFileSync(
    path.join(dist, "blog", `${post.slug}.html`),
    shell({
      url: `${ORIGIN}/blog/${post.slug}`,
      metaTitle: post.metaTitle,
      metaDescription: post.metaDescription,
      css,
      ld: postLd(post),
      body: postBody(post),
      type: "article",
      language: postLanguage(post),
      multilingual: true,
    }),
  );
}

function writeBlogIndex(language) {
  const ui = blogLocales[language || "en-IN"];
  const collection = language ? posts.filter((p) => postLanguage(p) === language) : posts;
  const url = `${ORIGIN}/blog${language ? `/${ui.slug}` : ""}`;
  fs.writeFileSync(
    language ? path.join(dist, "blog", `${ui.slug}.html`) : path.join(dist, "blog.html"),
    shell({
      url,
      metaTitle: language ? ui.metaTitle : "SEO, AEO & GEO Guides: Grow Organic Traffic | GrowwStack Blog",
      metaDescription: language ? ui.metaDescription : "Free guides to growing organic traffic in India: SEO, AEO, GEO, technical SEO, D2C and manufacturer leads, in English, Hindi, Gujarati and Bengali.",
      css,
      language: language || "en-IN",
      multilingual: true,
      ld: [
        {
          "@context": "https://schema.org",
          "@type": "Blog",
          "@id": `${url}#blog`,
          name: language ? ui.metaTitle : "GrowwStack Blog",
          url,
          publisher: { "@id": `${ORIGIN}/#organization` },
          inLanguage: language || languages,
          blogPost: collection.map((p) => ({
            "@type": "BlogPosting",
            headline: p.title,
            url: `${ORIGIN}/blog/${p.slug}`,
            datePublished: p.publishedAt,
            inLanguage: postLanguage(p),
          })),
        },
      ],
      body: indexBody(language),
    }),
  );
}
writeBlogIndex();
languages.forEach(writeBlogIndex);
console.log(`  blog posts   -> ${posts.length} (+ index and ${languages.length} language collections)`);

// lastmod only where a real content date exists. A build date would claim every
// page changed on every deploy, and Google ignores lastmod it cannot trust.
const latestPost = posts.map((p) => p.updatedAt || p.publishedAt).sort().at(-1);
const urls = [
  { loc: `${ORIGIN}/`, priority: "1.0", changefreq: "weekly" },
  ...["services", "work", "about", "partnership", "contact"].map((slug) => ({ loc: `${ORIGIN}/${slug}`, priority: "0.8", changefreq: "monthly" })),
  ...services.map((s) => ({ loc: `${ORIGIN}/services/${s.slug}`, priority: "0.8", changefreq: "monthly", lastmod: s.updatedAt })),
  { loc: `${ORIGIN}/blog`, priority: "0.9", changefreq: "weekly", lastmod: latestPost },
  ...languages.map((language) => ({
    loc: `${ORIGIN}/blog/${blogLocales[language].slug}`,
    priority: "0.8",
    changefreq: "weekly",
    lastmod: posts.filter((p) => postLanguage(p) === language).map((p) => p.updatedAt || p.publishedAt).sort().at(-1),
  })),
  ...studies.map((s) => ({
    loc: `${ORIGIN}/case-studies/${s.slug}`,
    priority: "0.8",
    changefreq: "monthly",
    lastmod: s.updatedAt,
  })),
  ...posts.map((p) => ({
    loc: `${ORIGIN}/blog/${p.slug}`,
    priority: "0.7",
    changefreq: "monthly",
    lastmod: p.updatedAt || p.publishedAt,
  })),
];

fs.writeFileSync(
  path.join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>
`,
);
console.log(`  sitemap      -> ${urls.length} URLs`);
