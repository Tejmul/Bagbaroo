"use client";

import { useEffect, useId, useState } from "react";
import { inputStyle } from "./field";

/** A search box that waits for a pause in typing. */
export function SearchBox({ label, onSearch }: { label: string; onSearch: (text: string) => void }) {
  const id = useId();
  const [text, setText] = useState("");
  useEffect(() => {
    const t = setTimeout(() => onSearch(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text, onSearch]);
  return (
    <div className="grid w-full max-w-sm gap-1.5">
      <label htmlFor={id} className="text-small font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={80}
        className={inputStyle}
      />
    </div>
  );
}
