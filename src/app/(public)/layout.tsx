import { PublicFooter } from "@/components/public/public-footer";
import { PublicHeader } from "@/components/public/public-header";
import { SponsorStrip } from "@/components/public/sponsor-strip";
import { buttonVariants } from "@/components/ui/button";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    // "plaza" scopes the public site's palette and type; the admin keeps its own.
    <div className="plaza bg-background text-foreground flex flex-1 flex-col">
      <a
        href="#contenido"
        className={buttonVariants({
          className:
            "sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:px-4 focus:py-2",
        })}
      >
        Saltar al contenido
      </a>
      <PublicHeader />
      <main id="contenido" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <SponsorStrip />
      <PublicFooter />
    </div>
  );
}
