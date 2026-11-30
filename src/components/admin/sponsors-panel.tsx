"use client";

import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  ImagePlus,
  LoaderCircle,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import {
  type FormEvent,
  startTransition,
  useActionState,
  useRef,
  useState,
} from "react";

import { AdminNotice } from "@/components/admin/admin-notice";
import { ConfirmActionButton } from "@/components/admin/confirm-action-button";
import {
  controlClassName,
  describedBy,
  Field,
  FormAlert,
} from "@/components/admin/form-fields";
import { SubmitButton } from "@/components/admin/submit-button";
import {
  formatFileSize,
  useImageSelection,
} from "@/components/admin/use-image-selection";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  MAX_SPONSOR_NAME_LENGTH,
  MAX_SPONSOR_URL_LENGTH,
  SPONSOR_NAME_HINT,
  SPONSOR_URL_HINT,
  type SponsorFormState,
} from "@/lib/admin/sponsor-form";
import { getMediaUrl } from "@/lib/media";
import type { Sponsor } from "@/lib/sponsors";
import {
  MAX_SPONSORS,
  SPONSOR_LOGO_MAX_DIMENSION,
} from "@/lib/storage/sponsor-images";
import { cn } from "@/lib/utils";

type SponsorAction = (
  state: SponsorFormState,
  formData: FormData,
) => Promise<SponsorFormState>;

type SponsorsPanelProps = {
  sponsors: Sponsor[];
  canUpload: boolean;
  createAction: SponsorAction;
  /** Server actions bound per sponsor, built by the page. */
  sponsorActions: Record<
    string,
    {
      update: SponsorAction;
      moveUp: () => Promise<void>;
      moveDown: () => Promise<void>;
      remove: () => Promise<void>;
    }
  >;
};

const initialState: SponsorFormState = { status: "idle", attempt: 0 };

/** The name and website every sponsor carries, for adding and editing. */
function SponsorFields({
  idPrefix,
  state,
  defaults,
}: {
  idPrefix: string;
  state: SponsorFormState;
  defaults: { name: string; websiteUrl: string };
}) {
  const values = state.values ?? defaults;
  const errors = state.fieldErrors ?? {};
  const nameId = `${idPrefix}-name`;
  const urlId = `${idPrefix}-websiteUrl`;

  return (
    <>
      <Field
        name={nameId}
        label="Nombre"
        hint={SPONSOR_NAME_HINT}
        error={errors.name}
      >
        <input
          key={state.attempt}
          id={nameId}
          name="name"
          type="text"
          required
          maxLength={MAX_SPONSOR_NAME_LENGTH}
          defaultValue={values.name}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy(nameId, SPONSOR_NAME_HINT, errors.name)}
          className={cn(controlClassName, "min-h-11")}
        />
      </Field>
      <Field
        name={urlId}
        label="Sitio web"
        hint={SPONSOR_URL_HINT}
        error={errors.websiteUrl}
        optional
      >
        <input
          key={state.attempt}
          id={urlId}
          name="websiteUrl"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          maxLength={MAX_SPONSOR_URL_LENGTH}
          defaultValue={values.websiteUrl}
          aria-invalid={errors.websiteUrl ? true : undefined}
          aria-describedby={describedBy(
            urlId,
            SPONSOR_URL_HINT,
            errors.websiteUrl,
          )}
          className={cn(controlClassName, "min-h-11")}
        />
      </Field>
    </>
  );
}

function SponsorCreateForm({ action }: { action: SponsorAction }) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const { selection, selectFile } = useImageSelection(
    SPONSOR_LOGO_MAX_DIMENSION,
    { keepTransparency: true },
  );
  const [selectionError, setSelectionError] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (selection.status !== "ready") {
      setSelectionError(
        selection.status === "preparing"
          ? "Espera a que termine de preparar el logo."
          : "Elige el logo para subir.",
      );
      fileInput.current?.focus();
      return;
    }

    const formData = new FormData(event.currentTarget);
    formData.set("file", selection.image.file);
    startTransition(() => formAction(formData));
  }

  const fileError =
    selectionError ??
    (selection.status === "error" ? selection.message : undefined) ??
    state.fieldErrors?.file;
  const fileHint =
    "Se muestra sobre el fondo claro del sitio: usa la versión del logo para fondo claro, de preferencia en PNG transparente y sin márgenes.";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="max-w-2xl space-y-6 border-t pt-6"
    >
      <h3 className="font-heading text-lg font-semibold">
        Agregar un patrocinador
      </h3>
      <FormAlert message={state.message} />
      <Field name="sponsor-file" label="Logo" hint={fileHint} error={fileError}>
        <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-start">
          <label
            htmlFor="sponsor-file"
            className="relative flex aspect-4/3 w-full cursor-pointer items-center justify-center overflow-hidden rounded-sm border bg-background"
          >
            {selection.status === "ready" ? (
              // A local preview: next/image cannot optimize blob URLs.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={selection.previewUrl}
                alt="Vista previa del logo elegido"
                className="h-full w-full object-contain p-[8%]"
              />
            ) : selection.status === "preparing" ? (
              <LoaderCircle
                aria-hidden
                className="size-6 animate-spin text-muted-foreground"
              />
            ) : (
              <ImagePlus aria-hidden className="size-8 text-muted-foreground" />
            )}
          </label>
          <div className="space-y-2">
            <input
              ref={fileInput}
              id="sponsor-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-invalid={fileError ? true : undefined}
              aria-describedby={describedBy(
                "sponsor-file",
                fileHint,
                fileError,
              )}
              onChange={(event) => {
                setSelectionError(undefined);
                void selectFile(event.target.files?.[0]);
              }}
              className="peer sr-only"
            />
            <label
              htmlFor="sponsor-file"
              className={buttonVariants({
                variant: "outline",
                className:
                  "peer-focus-visible:outline-ring w-full cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 sm:w-auto",
              })}
            >
              <ImagePlus aria-hidden />
              {selection.status === "ready" ? "Cambiar logo" : "Elegir logo"}
            </label>
            <p aria-live="polite" className="text-muted-foreground text-sm">
              {selection.status === "preparing"
                ? "Preparando el logo…"
                : selection.status === "ready"
                  ? `Listo para subir · ${selection.image.width} × ${selection.image.height} px · ${formatFileSize(selection.image.file.size)}`
                  : null}
            </p>
          </div>
        </div>
      </Field>
      <SponsorFields
        idPrefix="nuevo"
        state={state}
        defaults={{ name: "", websiteUrl: "" }}
      />
      <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
        {isPending ? "Subiendo…" : "Agregar patrocinador"}
      </Button>
    </form>
  );
}

function SponsorEditForm({
  sponsor,
  index,
  action,
}: {
  sponsor: Sponsor;
  index: number;
  action: SponsorAction;
}) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} noValidate className="space-y-4">
      <FormAlert message={state.message} />
      <SponsorFields
        idPrefix={`patrocinador-${index + 1}`}
        state={state}
        defaults={{ name: sponsor.name, websiteUrl: sponsor.websiteUrl ?? "" }}
      />
      <Button type="submit" variant="outline" size="sm" disabled={isPending}>
        {isPending ? "Guardando…" : "Guardar"}
        <span className="sr-only"> {sponsor.name}</span>
      </Button>
    </form>
  );
}

/**
 * The sponsors above the footer: each logo on the light page, as the
 * public site shows it, with its name, link, moves and removal; then the form to add one.
 */
function SponsorsPanel({
  sponsors,
  canUpload,
  createAction,
  sponsorActions,
}: SponsorsPanelProps) {
  const isFull = sponsors.length >= MAX_SPONSORS;

  return (
    <div className="space-y-8">
      {canUpload ? null : (
        <AdminNotice tone="warning">
          La subida de imágenes aún no está configurada. Revisa la configuración
          del almacenamiento.
        </AdminNotice>
      )}

      {sponsors.length > 0 ? (
        <ol aria-label="Patrocinadores" className="space-y-4">
          {sponsors.map((sponsor, index) => {
            const actions = sponsorActions[sponsor.id];
            const url = getMediaUrl(sponsor.objectKey);
            return (
              <li key={sponsor.id} className="border-t pt-4">
                <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                  <div className="relative aspect-4/3 overflow-hidden rounded-sm border bg-background">
                    {url ? (
                      <Image
                        src={url}
                        alt={`Logo de ${sponsor.name}`}
                        fill
                        sizes="10rem"
                        className="object-contain p-[8%]"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold wrap-anywhere">{sponsor.name}</p>
                    {sponsor.websiteUrl ? (
                      <a
                        href={sponsor.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-foreground inline-flex max-w-full items-center gap-1 text-sm underline-offset-4 hover:underline"
                      >
                        <span className="truncate">
                          {sponsor.websiteUrl.replace(/^https?:\/\//, "")}
                        </span>
                        <ExternalLink aria-hidden className="size-3 shrink-0" />
                        <span className="sr-only">
                          (se abre en una nueva pestaña)
                        </span>
                      </a>
                    ) : (
                      <p className="text-muted-foreground text-sm">
                        Sin sitio web
                      </p>
                    )}
                    <div className="-ml-3 flex flex-wrap items-center">
                      <form action={actions.moveUp}>
                        <SubmitButton
                          variant="ghost"
                          size="icon"
                          disabled={index === 0}
                          aria-label={`Mover ${sponsor.name} antes`}
                        >
                          <ArrowUp aria-hidden />
                        </SubmitButton>
                      </form>
                      <form action={actions.moveDown}>
                        <SubmitButton
                          variant="ghost"
                          size="icon"
                          disabled={index === sponsors.length - 1}
                          aria-label={`Mover ${sponsor.name} después`}
                        >
                          <ArrowDown aria-hidden />
                        </SubmitButton>
                      </form>
                      <ConfirmActionButton
                        trigger={
                          <>
                            <Trash2 aria-hidden />
                            Quitar
                            <span className="sr-only"> {sponsor.name}</span>
                          </>
                        }
                        triggerVariant="ghost"
                        triggerClassName="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        title="¿Quitar este patrocinador?"
                        description="Su logo se borrará de forma definitiva y dejará de verse en el sitio."
                        confirmLabel="Quitar patrocinador"
                        pendingLabel="Quitando…"
                        tone="destructive"
                        action={actions.remove}
                      />
                    </div>
                    <details className="group/datos">
                      <summary className="text-primary inline-flex min-h-11 cursor-pointer list-none items-center font-bold underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                        <span className="group-open/datos:hidden">
                          Editar nombre y enlace
                        </span>
                        <span className="hidden group-open/datos:inline">
                          Cerrar
                        </span>
                        <span className="sr-only"> de {sponsor.name}</span>
                      </summary>
                      <div className="max-w-xl pt-2">
                        <SponsorEditForm
                          key={`${sponsor.name}|${sponsor.websiteUrl}`}
                          sponsor={sponsor}
                          index={index}
                          action={actions.update}
                        />
                      </div>
                    </details>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-muted-foreground text-sm">
          Aún no hay patrocinadores. Mientras no haya ninguno, la sección no se
          muestra.
        </p>
      )}

      {canUpload ? (
        isFull ? (
          <p className="text-muted-foreground text-sm">
            Llegaste al máximo de {MAX_SPONSORS} patrocinadores. Quita uno para
            agregar otro.
          </p>
        ) : (
          <div className="space-y-2">
            <SponsorCreateForm key={sponsors.length} action={createAction} />
            <p className="text-muted-foreground text-sm">
              {sponsors.length} de {MAX_SPONSORS} patrocinadores.
            </p>
          </div>
        )
      ) : null}
    </div>
  );
}

export { SponsorsPanel };
