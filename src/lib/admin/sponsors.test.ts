import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { sponsorsTable } from "@/db/schema/sponsors";
import { normalizeWebsiteUrl, parseSponsor } from "@/lib/admin/sponsor-form";
import {
  createSponsor,
  deleteSponsor,
  getAdminSponsors,
  moveSponsor,
  updateSponsor,
} from "@/lib/admin/sponsors";
import { getSponsors } from "@/lib/sponsors";
import { MAX_SPONSORS } from "@/lib/storage/sponsor-images";
import { createTestDatabase, type TestDatabase } from "@/test/database";
import {
  bosqueVivoAdmin,
  seedAdminProfiles,
  seedCatalog,
  superAdmin,
} from "@/test/fixtures";

const database = vi.hoisted(() => ({ current: undefined as unknown }));
const storage = vi.hoisted(() => ({
  objects: new Map<string, string>(),
  failNext: false,
}));

vi.mock("@/db", () => ({
  get db() {
    return (database.current as TestDatabase).db;
  },
}));

vi.mock("@/lib/storage/r2", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/storage/r2")>();
  const fail = () => {
    if (storage.failNext) {
      storage.failNext = false;
      throw new actual.MediaStorageError("R2 unavailable");
    }
  };

  return {
    ...actual,
    getMediaStorage: () => ({
      async put(key: string, _body: Uint8Array, contentType: string) {
        fail();
        storage.objects.set(key, contentType);
      },
      async delete(key: string) {
        fail();
        storage.objects.delete(key);
      },
    }),
  };
});

const png = () =>
  new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const upload = (
  overrides: { name?: string; websiteUrl?: string; bytes?: Uint8Array } = {},
) => ({
  name: "Embajada de Irlanda",
  websiteUrl: "",
  ...overrides,
  bytes: (overrides.bytes ?? png()) as Uint8Array<ArrayBuffer>,
});
const names = async () => (await getSponsors()).map(({ name }) => name);

beforeAll(async () => {
  const created = await createTestDatabase();
  database.current = created;
  await seedCatalog(created);
  await seedAdminProfiles(created);
});

beforeEach(async () => {
  storage.objects.clear();
  storage.failNext = false;
  await (database.current as TestDatabase).db.delete(sponsorsTable);
});

describe("sponsors", () => {
  it("stores the logo and records the sponsor with its website", async () => {
    await expect(
      createSponsor(
        superAdmin,
        upload({ name: "  PNUD  ", websiteUrl: "undp.org/colombia" }),
      ),
    ).resolves.toEqual({ ok: true });

    const [sponsor] = await getSponsors();
    expect(sponsor).toMatchObject({
      name: "PNUD",
      websiteUrl: "https://undp.org/colombia",
    });
    expect(sponsor.objectKey).toMatch(/^sponsors\/logo-.+\.png$/);
    expect(storage.objects.get(sponsor.objectKey)).toBe("image/png");
  });

  it("is managed only by super administrators", async () => {
    await expect(getAdminSponsors(bosqueVivoAdmin)).resolves.toBeNull();
    await expect(createSponsor(bosqueVivoAdmin, upload())).resolves.toEqual({
      ok: false,
      reason: "FORBIDDEN",
    });
    expect(storage.objects.size).toBe(0);

    await createSponsor(superAdmin, upload());
    const [{ id }] = await getSponsors();

    for (const attempt of [
      updateSponsor(bosqueVivoAdmin, id, { name: "Otro", websiteUrl: "" }),
      moveSponsor(bosqueVivoAdmin, id, "down"),
      deleteSponsor(bosqueVivoAdmin, id),
    ]) {
      await expect(attempt).resolves.toEqual({
        ok: false,
        reason: "FORBIDDEN",
      });
    }
    await expect(names()).resolves.toEqual(["Embajada de Irlanda"]);
  });

  it("rejects a missing name, a bad website or a file that is not an image", async () => {
    await expect(
      createSponsor(
        superAdmin,
        upload({
          name: " ",
          websiteUrl: "mailto:a@b.co",
          bytes: new TextEncoder().encode("hola"),
        }),
      ),
    ).resolves.toEqual({
      ok: false,
      reason: "INVALID",
      fieldErrors: {
        name: expect.any(String),
        websiteUrl: expect.any(String),
        file: expect.any(String),
      },
    });
    expect(storage.objects.size).toBe(0);
  });

  it("adds sponsors last and stops at the maximum", async () => {
    for (let i = 0; i < MAX_SPONSORS; i += 1) {
      await createSponsor(superAdmin, upload({ name: `Aliado ${i + 1}` }));
    }

    await expect(createSponsor(superAdmin, upload())).resolves.toEqual({
      ok: false,
      reason: "LIMIT_REACHED",
    });
    await expect(names()).resolves.toEqual(
      Array.from({ length: MAX_SPONSORS }, (_, i) => `Aliado ${i + 1}`),
    );
    expect(storage.objects.size).toBe(MAX_SPONSORS);
  });

  it("edits the name and clears the website", async () => {
    await createSponsor(
      superAdmin,
      upload({ websiteUrl: "https://www.ireland.ie" }),
    );
    const [{ id }] = await getSponsors();

    await expect(
      updateSponsor(superAdmin, id, {
        name: "Embajada de Irlanda en Bogotá",
        websiteUrl: " ",
      }),
    ).resolves.toEqual({ ok: true });
    await expect(getSponsors()).resolves.toMatchObject([
      { name: "Embajada de Irlanda en Bogotá", websiteUrl: null },
    ]);
  });

  it("moves a sponsor one place", async () => {
    for (const name of ["UCC", "Refugio", "PNUD"]) {
      await createSponsor(superAdmin, upload({ name }));
    }
    const [, refugio] = await getSponsors();

    await moveSponsor(superAdmin, refugio.id, "up");
    await expect(names()).resolves.toEqual(["Refugio", "UCC", "PNUD"]);

    await moveSponsor(superAdmin, refugio.id, "up");
    await expect(names()).resolves.toEqual(["Refugio", "UCC", "PNUD"]);

    await expect(
      moveSponsor(superAdmin, "not-a-sponsor", "down"),
    ).resolves.toEqual({ ok: false, reason: "NOT_FOUND" });
  });

  it("deletes the logo before the record, and keeps both if storage fails", async () => {
    await createSponsor(superAdmin, upload());
    const [sponsor] = await getSponsors();

    storage.failNext = true;
    await expect(deleteSponsor(superAdmin, sponsor.id)).resolves.toEqual({
      ok: false,
      reason: "STORAGE_ERROR",
    });
    await expect(getSponsors()).resolves.toHaveLength(1);

    await expect(deleteSponsor(superAdmin, sponsor.id)).resolves.toEqual({
      ok: true,
    });
    await expect(getSponsors()).resolves.toEqual([]);
    expect(storage.objects.has(sponsor.objectKey)).toBe(false);
  });

  it("records nothing when the logo cannot be stored", async () => {
    storage.failNext = true;
    await expect(createSponsor(superAdmin, upload())).resolves.toEqual({
      ok: false,
      reason: "STORAGE_ERROR",
    });
    await expect(getSponsors()).resolves.toEqual([]);
    expect(storage.objects.size).toBe(0);
  });
});

describe("normalizeWebsiteUrl", () => {
  it("adds https to a bare domain and keeps http(s) addresses", () => {
    expect(normalizeWebsiteUrl("ireland.ie")).toEqual({
      url: "https://ireland.ie/",
    });
    expect(normalizeWebsiteUrl("http://refugio.org/x")).toEqual({
      url: "http://refugio.org/x",
    });
    expect(normalizeWebsiteUrl("  ")).toEqual({ url: null });
  });

  it("rejects other schemes and text that is not an address", () => {
    expect(normalizeWebsiteUrl("javascript:alert(1)")).toHaveProperty("error");
    expect(normalizeWebsiteUrl("hola")).toHaveProperty("error");
  });
});

describe("parseSponsor", () => {
  it("collapses spaces in the name and enforces its length", () => {
    expect(
      parseSponsor({ name: " Universidad  Católica ", websiteUrl: "" }),
    ).toEqual({
      success: true,
      data: { name: "Universidad Católica", websiteUrl: null },
    });
    expect(
      parseSponsor({ name: "a".repeat(121), websiteUrl: "" }),
    ).toMatchObject({
      success: false,
      fieldErrors: { name: expect.any(String) },
    });
  });
});
