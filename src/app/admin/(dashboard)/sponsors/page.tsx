import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminNotice } from "@/components/admin/admin-notice";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSection } from "@/components/admin/admin-section";
import { SponsorsPanel } from "@/components/admin/sponsors-panel";
import { getAdminSponsors } from "@/lib/admin/sponsors";
import getCurrentProfile from "@/lib/auth/get-current-profile";
import { isMediaStorageConfigured } from "@/lib/storage/r2";

import {
  createSponsorAction,
  deleteSponsorAction,
  moveSponsorAction,
  updateSponsorAction,
} from "./actions";

export const metadata: Metadata = {
  title: "Patrocinadores",
};

const confirmations: Record<string, string> = {
  agregado: "Patrocinador agregado. Ya se ve en el sitio.",
  actualizado: "Cambios guardados.",
  ordenados: "Orden guardado.",
  eliminado: "Patrocinador quitado.",
};

const warnings: Record<string, string> = {
  "logo-no-eliminado":
    "No pudimos quitar el logo del almacenamiento. Intenta de nuevo en unos minutos.",
};

export default async function AdminSponsorsPage({
  searchParams,
}: PageProps<"/admin/sponsors">) {
  const result = await getCurrentProfile();

  if (result.status !== "ACTIVE") {
    return null;
  }

  const sponsors = await getAdminSponsors(result.currentProfile);

  // Alliance-wide: association administrators do not see it.
  if (!sponsors) {
    notFound();
  }

  const { estado, aviso } = await searchParams;
  const confirmation =
    typeof estado === "string" ? confirmations[estado] : undefined;
  const warning = typeof aviso === "string" ? warnings[aviso] : undefined;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Alianza AROMA"
        title="Patrocinadores"
        description="Los logos sobre el pie de todas las páginas públicas. El título y el agradecimiento se editan en Contenido."
      />

      {confirmation ? (
        <AdminNotice tone="success">{confirmation}</AdminNotice>
      ) : null}
      {warning ? <AdminNotice tone="error">{warning}</AdminNotice> : null}

      <AdminSection
        id="logos"
        title="Logos"
        description="Se muestran en este orden, de izquierda a derecha."
      >
        <SponsorsPanel
          sponsors={sponsors}
          canUpload={isMediaStorageConfigured()}
          createAction={createSponsorAction}
          sponsorActions={Object.fromEntries(
            sponsors.map((sponsor) => [
              sponsor.id,
              {
                update: updateSponsorAction.bind(null, sponsor.id),
                moveUp: moveSponsorAction.bind(null, sponsor.id, "up"),
                moveDown: moveSponsorAction.bind(null, sponsor.id, "down"),
                remove: deleteSponsorAction.bind(null, sponsor.id),
              },
            ]),
          )}
        />
      </AdminSection>
    </div>
  );
}
