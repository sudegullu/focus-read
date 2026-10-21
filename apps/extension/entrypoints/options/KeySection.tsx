import type { AIErrorCode, ProviderDescriptor } from "@focusread/core";
import { useT } from "@focusread/ui";
import { type FormEvent, useId, useState } from "react";
import { useHasApiKey } from "@/hooks/useHasApiKey";
import { removeApiKey, setApiKey } from "@/lib/apiKeyStorage";
import { requestHostPermission } from "@/lib/browserApi";
import { requestKeyValidation } from "@/lib/runtimeMessages";
import {
  buttonClass,
  fieldClass,
  helpClass,
  labelClass,
  secondaryButtonClass,
} from "@/lib/styles";

type Status =
  | { kind: "idle" }
  | { kind: "testing" }
  | { kind: "valid" }
  | { kind: "invalid" }
  | { kind: "unverified"; code: AIErrorCode }
  | { kind: "permissionDenied" }
  | { kind: "removed" };

export function KeySection({ provider }: { provider: ProviderDescriptor }) {
  const t = useT();
  const inputId = useId();
  const noteId = useId();
  const hasKey = useHasApiKey(provider.id);
  const [key, setKey] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const params = { provider: provider.label };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = key.trim();
    if (trimmed === "") return;

    // Must be the first await, while the submit still counts as a user gesture.
    const granted = await requestHostPermission(provider.hostPermission);
    if (!granted) {
      setStatus({ kind: "permissionDenied" });
      return;
    }

    setStatus({ kind: "testing" });
    const result = await requestKeyValidation(provider.id, trimmed);
    if (!result.ok && result.code === "invalid_key") {
      setStatus({ kind: "invalid" });
      return;
    }
    // Rate limits, timeouts or a busy model say nothing about the key itself: keep it.
    await setApiKey(provider.id, trimmed);
    setKey("");
    setStatus(
      result.ok ? { kind: "valid" } : { kind: "unverified", code: result.code },
    );
  };

  const onRemove = async () => {
    await removeApiKey(provider.id);
    setStatus({ kind: "removed" });
  };

  const message = (() => {
    switch (status.kind) {
      case "idle":
        return undefined;
      case "testing":
        return t("key.testing", params);
      case "valid":
        return t("key.valid", params);
      case "invalid":
        return t("key.invalid", params);
      case "unverified":
        return t("key.savedUnverified", {
          reason: t(`error.${status.code}`, params),
        });
      case "permissionDenied":
        return t("key.permissionDenied", params);
      case "removed":
        return t("key.removed");
    }
  })();
  const isProblem =
    status.kind === "invalid" || status.kind === "permissionDenied";

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      className="flex flex-col gap-3 border-t pt-3"
    >
      <h3 className="text-sm font-semibold">{t("key.heading", params)}</h3>
      <p className="text-sm text-muted-foreground">
        {t("key.description", { url: new URL(provider.keyUrl).host })}
      </p>
      <p className="text-sm">
        {hasKey ? t("key.saved", params) : t("key.none")}
      </p>
      <label htmlFor={inputId} className={labelClass}>
        {t(hasKey ? "key.replaceLabel" : "key.label")}
      </label>
      <input
        id={inputId}
        type="password"
        autoComplete="off"
        spellCheck={false}
        value={key}
        onChange={(event) => setKey(event.target.value)}
        aria-describedby={noteId}
        className={fieldClass}
      />
      <p id={noteId} className={helpClass}>
        {t("key.storageNote", params)}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={key.trim() === "" || status.kind === "testing"}
          className={buttonClass}
        >
          {t("key.saveAndTest")}
        </button>
        {hasKey && (
          <button
            type="button"
            onClick={() => void onRemove()}
            className={secondaryButtonClass}
          >
            {t("key.remove")}
          </button>
        )}
      </div>
      <p
        role={isProblem ? "alert" : "status"}
        className={isProblem ? "text-sm text-destructive" : "text-sm"}
      >
        {message}
      </p>
    </form>
  );
}
