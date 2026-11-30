// Proof and trust block for /services and /partnership (1 Dec 2026).
// Revenue figure: only the anonymous sports-equipment partner's e-commerce result, as on the live case study.
export function ProofAndTrust({ id }: { id: string }) {
  return <section className="gs-minimal__section" id={id} aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>Proof, and who you work with</h2>
    <div className="gs-minimal__columns">
      <article>
        <h3>Organic results, no paid ads</h3>
        <p>Our sports-equipment e-commerce partner’s online revenue grew from ₹0 to over ₹2.8 crore through organic search and conversion work, with no paid ads.</p>
        <a href="/case-studies/ecommerce-sports-equipment">Read the case study →</a>
      </article>
      <article>
        <h3>Founder-led</h3>
        <p>GrowwStack is founded and led by Ramayana Singh (M.Tech, BITS Pilani). We work only on organic growth: SEO, AEO, GEO, websites and sales systems. We do not run paid ad campaigns.</p>
        <a href="/about">Meet the team →</a>
      </article>
      <article>
        <h3>How revenue share works</h3>
        <p>For selected partners there is no upfront agency fee or monthly retainer. We earn an agreed percentage of the revenue the work produces. Scope, baseline, revenue definition and payment timing are agreed in writing before work starts; other business costs are listed separately.</p>
        <a href="/partnership#organic-growth">See the partnership →</a>
      </article>
    </div>
  </section>;
}
