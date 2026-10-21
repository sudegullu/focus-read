import type { ProviderDescriptor } from "@focusread/core";
import { useT } from "@focusread/ui";
import { type FormEvent, useId, useState } from "react";
import { setApiKey } from "@/lib/apiKeyStorage";
import { requestHostPermission } from "@/lib/browserApi";
import { buttonClass } from "./styles";

export function KeyForm({
  provider,
  onSaved,
}: {
  provider: ProviderDescriptor;
  onSaved: () => void;
}) {
  const t = useT();
  const inputId = useId();
  const noteId = useId();
  const [key, setKey] = useState("");
  const [permissionDenied, setPermissionDenied] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = key.trim();
    if (trimmed === "") return;

    // Must run first, while the submit still counts as a user gesture.
    const granted = await requestHostPermission(provider.hostPermission);
    if (!granted) {
      setPermissionDenied(true);
      return;
    }
    await setApiKey(provider.id, trimmed);
    setKey("");
    onSaved();
  };

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      className="flex flex-col gap-3"
    >
      <h2 className="text-base font-semibold">
        {t("key.heading", { provider: provider.label })}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t("key.description", { url: new URL(provider.keyUrl).host })}
      </p>
      <label htmlFor={inputId} className="text-sm font-medium">
        {t("key.label")}
      </label>
      <input
        id={inputId}
        type="password"
        autoComplete="off"
        spellCheck={false}
        value={key}
        onChange={(event) => setKey(event.target.value)}
        aria-describedby={noteId}
        className="rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
      />
      <p id={noteId} className="text-xs text-muted-foreground">
        {t("key.storageNote", { provider: provider.label })}
      </p>
      {permissionDenied && (
        <p role="alert" className="text-sm text-destructive">
          {t("key.permissionDenied", { provider: provider.label })}
        </p>
      )}
      <button
        type="submit"
        disabled={key.trim() === ""}
        className={buttonClass}
      >
        {t("key.save")}
      </button>
    </form>
  );
}
