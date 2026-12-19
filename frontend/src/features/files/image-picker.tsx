"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { IMAGES, upload } from "./upload";

export interface Picture {
  fileId: string;
  /** Where it can be seen. A fresh upload is shown from the computer until the page is saved. */
  url: string | null;
}

/** Upload, see and remove pictures. */
export function ImagePicker({
  label,
  purpose = "catalogue_image",
  value,
  onChange,
  max = 1,
}: {
  label: string;
  purpose?: Extract<Dto<"CreateUploadDto">["purpose"], "catalogue_image" | "template_logo">;
  value: Picture[];
  onChange: (p: Picture[]) => void;
  max?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [count, setCount] = useState(0);
  const add = useAction(
    async (files: File[]) => {
      const added: Picture[] = [];
      for (const file of files) {
        setCount(files.length - added.length);
        added.push({ fileId: (await upload(file, purpose)).id, url: URL.createObjectURL(file) });
      }
      return added;
    },
    { onDone: (added) => onChange(max === 1 ? added : [...value, ...added].slice(0, max)) },
  );
  return (
    <div className="grid justify-items-start gap-3">
      <p className="font-semibold">{label}</p>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {value.map((p, i) => (
            <li key={p.fileId} className="grid gap-1">
              {p.url ? (
                <Photo
                  src={p.url}
                  alt={`${label} ${i + 1}`}
                  width={240}
                  height={160}
                  className={
                    purpose === "template_logo"
                      ? "h-20 w-auto rounded-control border border-line object-contain"
                      : "h-32 w-48 rounded-control"
                  }
                />
              ) : (
                <p className="grid h-20 w-48 place-items-center rounded-control bg-page text-small text-muted">
                  Picture saved
                </p>
              )}
              <Button
                kind="quiet"
                className="min-h-9 text-small"
                onClick={() => onChange(value.filter((x) => x !== p))}
                aria-label={`Remove picture ${i + 1}`}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        hidden
        accept={IMAGES}
        multiple={max > 1}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])].slice(0, max === 1 ? 1 : max - value.length);
          e.target.value = "";
          if (files.length) add.mutate(files);
        }}
      />
      <Button busy={add.isPending} disabled={max > 1 && value.length >= max} onClick={() => input.current?.click()}>
        {add.isPending
          ? `Uploading ${count > 1 ? `(${count} left)` : ""}`
          : max === 1 && value.length
            ? "Change picture"
            : "Add picture"}
      </Button>
      <p className="text-small text-muted">JPEG, PNG or WebP, up to 10 MB{max > 1 && `, ${max} at most`}.</p>
    </div>
  );
}
