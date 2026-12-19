"use client";

import { api, take } from "@/lib/api/client";
import { ApiError, offline } from "@/lib/api/error";
import type { Dto } from "@/lib/api/types";

type Upload = Dto<"CreateUploadDto">;
const MAX = 10 * 1024 * 1024;
export const IMAGES = "image/jpeg,image/png,image/webp";
export const IMAGES_AND_PDF = `${IMAGES},application/pdf`;

/** The file goes straight to storage with a link that fits only this file; the backend then checks what arrived. */
export async function upload(file: File, purpose: Upload["purpose"], contextId?: string): Promise<Dto<"FileDto">> {
  const allowed = purpose === "catalogue_image" || purpose === "template_logo" ? IMAGES : IMAGES_AND_PDF;
  if (!allowed.split(",").includes(file.type))
    throw new ApiError(
      400,
      "VALIDATION",
      allowed === IMAGES ? "Choose a JPEG, PNG or WebP picture." : "Choose a JPEG, PNG, WebP or PDF file.",
    );
  if (file.size > MAX) throw new ApiError(400, "VALIDATION", "Choose a file smaller than 10 MB.");
  const slot = await take(
    api.POST("/api/v1/files/upload-url", {
      body: { purpose, contentType: file.type as Upload["contentType"], size: file.size, contextId },
    }),
  );
  const sent = await fetch(slot.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } }).catch(
    () => null,
  );
  if (!sent) throw offline();
  if (!sent.ok) throw new ApiError(sent.status, "UPLOAD", "The file could not be uploaded. Please try again.");
  return take(api.POST("/api/v1/files/{id}/complete", { params: { path: { id: slot.fileId } } }));
}

/** Opens a signed link in a new tab. The tab is opened at once, inside the click, so the browser allows it. */
export async function openLink(link: Promise<{ url: string }>) {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  try {
    const { url } = await link;
    if (tab) tab.location.replace(url);
    else window.location.assign(url);
  } catch (e) {
    tab?.close();
    throw e;
  }
}
/** For links the storage serves as a download: the page stays where it is, and no empty tab appears. */
export const download = async (link: Promise<{ url: string }>) => window.location.assign((await link).url);
export const openFile = (id: string) => openLink(take(api.GET("/api/v1/files/{id}/url", { params: { path: { id } } })));
