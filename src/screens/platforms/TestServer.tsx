import { useEffect, useState } from "react";
import { Check, Wifi } from "lucide-react";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import type { Target } from "../../lib/types";
import { errMsg } from "../../lib/utils";

type Test = "idle" | "busy" | "ok" | { failed: string };

/** Asks the platform's server for an answer and gives it in the button itself. */
export function TestServer({ target }: { target: Target }) {
  const t = useT();
  const [test, setTest] = useState<Test>("idle");
  useEffect(() => setTest("idle"), [target.ingestUrl]);
  useEffect(() => {
    if (test !== "ok") return;
    const id = setTimeout(() => setTest("idle"), 4000);
    return () => clearTimeout(id);
  }, [test]);
  const run = async () => {
    setTest("busy");
    try {
      await api.testTarget(target.id, t);
      setTest("ok");
    } catch (error) {
      setTest({ failed: errMsg(error) });
    }
  };
  return (
    <>
      <Button
        size="sm"
        loading={test === "busy"}
        title={t("platforms.test.hint")}
        onClick={() => void run()}
      >
        {test === "ok" ? (
          <Check className="size-4 text-ok" strokeWidth={3} aria-hidden />
        ) : (
          test !== "busy" && <Wifi className="size-4" aria-hidden />
        )}
        <span role="status">
          {t(
            test === "ok"
              ? "platforms.test.ok"
              : test === "busy"
                ? "platforms.test.busy"
                : "platforms.test",
          )}
        </span>
      </Button>
      {typeof test === "object" && (
        <p
          role="alert"
          className="order-last w-full text-sm font-semibold text-bad"
        >
          {test.failed}
        </p>
      )}
    </>
  );
}
