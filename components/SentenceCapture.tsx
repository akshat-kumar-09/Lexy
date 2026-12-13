"use client";

import { field } from "@/components/ui";

type Props = {
  word: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  id?: string;
};

/** Your own sentence with the word — optional; it stays with the word and comes back when you practise. */
export function SentenceCapture({ word, value, onChange, onBlur, id = "sentence" }: Props) {
  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-medium text-muted">
        Your sentence <span className="font-normal">(optional)</span>
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        rows={2}
        placeholder={`Use “${word}” in a sentence of your own…`}
        className={`mt-2 resize-none font-serif text-[16px] leading-relaxed ${field}`}
      />
    </div>
  );
}
