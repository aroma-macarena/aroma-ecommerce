import Image from "next/image";

import { Container } from "@/components/public/container";
import { getMediaUrl } from "@/lib/media";
import { toParagraphs } from "@/lib/site-content/blocks";
import { getSiteContent } from "@/lib/site-content/queries";
import { getSponsors } from "@/lib/sponsors";

/**
 * Thanks to the alliance's sponsors, above the footer: an editable title
 * and text, then the logos straight on the page in a grid of 2, 3 or 4
 * columns, each fitted into its cell so logos of any shape weigh about the
 * same and all of them show at once. Hidden while there are
 * none.
 */
async function SponsorStrip() {
  const [sponsors, { home_sponsors: text }] = await Promise.all([
    getSponsors(),
    getSiteContent(),
  ]);
  const logos = sponsors.flatMap((sponsor) => {
    const url = getMediaUrl(sponsor.objectKey);
    return url ? [{ ...sponsor, url }] : [];
  });

  if (logos.length === 0) {
    return null;
  }

  return (
    <section
      id="patrocinadores"
      aria-labelledby="patrocinadores-titulo"
      className="bg-background border-t"
    >
      <Container className="space-y-10 py-12 md:space-y-12 md:py-16">
        <div className="grid gap-4 lg:grid-cols-12 lg:gap-14">
          <h2
            id="patrocinadores-titulo"
            className="font-editorial text-[2rem] leading-[1.05] font-semibold tracking-[-0.02em] text-balance md:text-[2.5rem] lg:col-span-5"
          >
            {text.title}
          </h2>
          <div className="space-y-4 lg:col-span-7">
            {toParagraphs(text.content).map((paragraph, index) => (
              <p
                key={index}
                className="font-editorial text-muted-foreground max-w-[52ch] text-lg leading-relaxed"
              >
                {paragraph}
              </p>
            ))}
          </div>
        </div>

        <ul
          aria-label="Patrocinadores"
          className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3 sm:gap-x-12 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-16"
        >
          {logos.map((sponsor) => {
            const logo = (
              <span className="relative block h-20 w-full sm:h-24">
                <Image
                  src={sponsor.url}
                  alt={sponsor.name}
                  fill
                  sizes="(min-width: 1024px) 15rem, (min-width: 640px) 30vw, 45vw"
                  className="object-contain"
                />
              </span>
            );

            return (
              <li key={sponsor.id}>
                {sponsor.websiteUrl ? (
                  <a
                    href={sponsor.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="focus-visible:outline-ring block rounded-sm transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 motion-reduce:transition-none"
                  >
                    {logo}
                    <span className="sr-only">
                      (se abre en una nueva pestaña)
                    </span>
                  </a>
                ) : (
                  logo
                )}
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}

export { SponsorStrip };
