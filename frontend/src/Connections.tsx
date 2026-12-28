import { useRef, useState } from "react";
import { Cable, Check, Plus, X } from "lucide-react";
import { Clipboard } from "./Clipboard";

const groups = [
  [
    "Cloud APIs",
    [
      "OpenAI",
      "Anthropic",
      "Gemini",
      "Groq",
      "DeepSeek",
      "Mistral",
      "Cerebras",
      "Together",
      "OpenRouter",
      "HuggingFace",
    ],
  ],
  ["On this computer", ["Ollama", "LMStudio"]],
  ["Other endpoints", ["Custom"]],
] as const;

export function Connections({ launch }: { launch: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, select] = useState<string[]>([]);
  const command = launch + " --connect " + picked.join(" ");
  return (
    <>
      <button
        type="button"
        className="connect-link"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Cable size={16} />
        Connect providers
      </button>
      <dialog
        className="connect-modal"
        ref={dialog}
        aria-labelledby="connect-title"
      >
        <div className="connect-heading">
          <h2 id="connect-title">Connect providers</h2>
          <button
            type="button"
            aria-label="Close provider setup"
            onClick={() => dialog.current?.close()}
          >
            <X size={21} />
          </button>
        </div>
        <p>
          Choose text services to generate a launch command. Only combine
          destinations you trust with the same messages. Automatic retries can
          cross providers.
        </p>
        {groups.map(([label, items]) => (
          <fieldset key={label}>
            <legend>{label}</legend>
            <div className="connect-options">
              {items.map((n) => {
                const active = picked.includes(n);
                return (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={active}
                    onClick={() =>
                      select(
                        active ? picked.filter((p) => p !== n) : [...picked, n],
                      )
                    }
                  >
                    {active ? <Check size={15} /> : <Plus size={15} />}
                    {n === "Custom"
                      ? "OpenAI-compatible URL"
                      : n === "LMStudio"
                        ? "LM Studio"
                        : n === "HuggingFace"
                          ? "Hugging Face"
                          : n}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        {picked.length > 0 ? (
          <div className="connect-chosen">
            <div className="dev-command">
              <code>{command}</code>
              <Clipboard value={command} label="Copy connection command" />
            </div>
            <p>
              Stop the demo with Ctrl+C. Run this in the extracted project
              folder. Enter your model IDs and keys in the terminal, then choose
              a private 32-character or longer console token to unlock the
              browser.
            </p>
            {picked.some((n) => n === "Ollama" || n === "LMStudio") && (
              <p>
                Start your local model server first. Ollama uses port 11434 and
                LM Studio uses 1234. Choose a custom URL for other ports.
              </p>
            )}
            {picked.includes("Custom") && (
              <p>
                Use a trusted HTTPS or loopback base URL for Chat Completions.
                Omit the final <code>/chat/completions</code>. Never put a key
                in the URL.
              </p>
            )}
            <p className="dev-note">
              Session only. Live requests may incur charges. The command
              contains no credentials.
            </p>
          </div>
        ) : (
          <p className="dev-note">
            Select at least one service. You’ll enter keys privately in the
            terminal.
          </p>
        )}
      </dialog>
    </>
  );
}
