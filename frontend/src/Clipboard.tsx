import { useRef, useState, useEffect } from "react";
import { Check, Copy } from "lucide-react";
export function Clipboard({ value, label }: { value: string; label: string }) {
  const [note, set] = useState("");
  const message = useRef<number>(0);
  useEffect(() => () => clearTimeout(message.current), []);
  async function copy() {
    clearTimeout(message.current);
    try {
      await navigator.clipboard.writeText(value);
      set("Copied");
    } catch {
      const text = document.createElement("textarea");
      text.value = value;
      document.body.append(text);
      text.select();
      try {
        set(document.execCommand("copy") ? "Copied" : "Select text to copy");
      } catch {
        set("Select text to copy");
      }
      text.remove();
    }
    message.current = window.setTimeout(() => set(""), 2400);
  }
  return (
    <button
      className="dev-copy"
      type="button"
      onClick={copy}
      title={label}
      aria-label={note || label}
    >
      {note === "Copied" ? <Check size={16} /> : <Copy size={16} />}
      <span aria-live="polite">{note || "Copy"}</span>
    </button>
  );
}
