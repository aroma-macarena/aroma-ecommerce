"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";

import { getActionProfile } from "@/lib/admin/action-profile";
import type { SponsorFormState } from "@/lib/admin/sponsor-form";
import {
  createSponsor,
  deleteSponsor,
  moveSponsor,
  updateSponsor,
} from "@/lib/admin/sponsors";
import { isMediaStorageConfigured } from "@/lib/storage/r2";
import { MAX_SPONSORS } from "@/lib/storage/sponsor-images";

const lostAccessMessage =
  "Tu acceso al panel cambió. Recarga la página para ver tu situación.";

/** The strip sits above the footer of every public page. */
function revalidateSponsors() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/sponsors");
}

function returnToSponsors(param: "estado" | "aviso", value: string): never {
  redirect(`/admin/sponsors?${param}=${value}`);
}

function readValues(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    websiteUrl: String(formData.get("websiteUrl") ?? ""),
  };
}

export async function createSponsorAction(
  previousState: SponsorFormState,
  formData: FormData,
): Promise<SponsorFormState> {
  const values = readValues(formData);
  const failed = (state: Omit<SponsorFormState, "status" | "attempt">) => ({
    status: "error" as const,
    attempt: previousState.attempt + 1,
    values,
    ...state,
  });

  if (!isMediaStorageConfigured()) {
    return failed({
      message:
        "La subida de imágenes aún no está configurada. Revisa la configuración del almacenamiento.",
    });
  }

  const profile = await getActionProfile();

  if (!profile) {
    return failed({ message: lostAccessMessage });
  }

  const file = formData.get("file");
  const result = await createSponsor(profile, {
    ...values,
    bytes:
      file instanceof File
        ? new Uint8Array(await file.arrayBuffer())
        : new Uint8Array(),
  });

  if (!result.ok) {
    switch (result.reason) {
      case "INVALID":
        return failed({
          message: "Revisa los campos marcados para continuar.",
          fieldErrors: result.fieldErrors,
        });
      case "LIMIT_REACHED":
        return failed({
          message: `Ya hay ${MAX_SPONSORS} patrocinadores, el máximo. Quita uno para agregar otro.`,
        });
      case "STORAGE_ERROR":
        return failed({
          message:
            "No pudimos guardar el logo. Intenta de nuevo en unos minutos.",
        });
      default:
        notFound();
    }
  }

  revalidateSponsors();
  returnToSponsors("estado", "agregado");
}

export async function updateSponsorAction(
  sponsorId: string,
  previousState: SponsorFormState,
  formData: FormData,
): Promise<SponsorFormState> {
  const values = readValues(formData);
  const failed = (state: Omit<SponsorFormState, "status" | "attempt">) => ({
    status: "error" as const,
    attempt: previousState.attempt + 1,
    values,
    ...state,
  });

  const profile = await getActionProfile();

  if (!profile) {
    return failed({ message: lostAccessMessage });
  }

  const result = await updateSponsor(profile, sponsorId, values);

  if (!result.ok) {
    if (result.reason === "INVALID") {
      return failed({
        message: "Revisa los campos marcados para continuar.",
        fieldErrors: result.fieldErrors,
      });
    }

    notFound();
  }

  revalidateSponsors();
  returnToSponsors("estado", "actualizado");
}

export async function moveSponsorAction(
  sponsorId: string,
  direction: "up" | "down",
) {
  const profile = await getActionProfile();

  if (!profile) {
    // The admin layout explains why the account has no access.
    redirect("/admin");
  }

  const result = await moveSponsor(profile, sponsorId, direction);

  if (!result.ok) {
    notFound();
  }

  revalidateSponsors();
  returnToSponsors("estado", "ordenados");
}

export async function deleteSponsorAction(sponsorId: string) {
  const profile = await getActionProfile();

  if (!profile) {
    redirect("/admin");
  }

  const result = await deleteSponsor(profile, sponsorId);

  if (!result.ok) {
    if (result.reason === "STORAGE_ERROR") {
      returnToSponsors("aviso", "logo-no-eliminado");
    }

    notFound();
  }

  revalidateSponsors();
  returnToSponsors("estado", "eliminado");
}
