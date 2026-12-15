import { JsonLd } from "@/components/JsonLd";
import { hubFaq, hubFaqLd, type HubFaqInput } from "@/lib/hubFaq";
import { SITE } from "@/lib/site";

/** Visible FAQ + FAQPage JSON-LD for a category / topic / language hub (see lib/hubFaq.ts). */
export function HubFaq({ path, ...input }: HubFaqInput & { path: string }) {
  const faq = hubFaq(input);
  if (!faq.length) return null;
  return (
    <section id="faq" className="mt-10 scroll-mt-6">
      <JsonLd data={hubFaqLd(faq, `${SITE.url}${path}`)} />
      <h2 className="mb-3 text-xl font-semibold tracking-tight">{input.label} repos FAQ</h2>
      <dl className="space-y-4">
        {faq.map((f) => (
          <div key={f.q}>
            <dt className="font-medium">{f.q}</dt>
            <dd className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
