"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import clsx from "clsx";

/**
 * Toast notifications — a drop-in replacement for window.alert().
 *
 *   import { toast } from "@/components/ui/Toast";
 *   toast.success("Saved");  toast.error("Could not save");  toast("Heads up");
 *
 * <Toaster /> is mounted once in the signed-in layout.
 */
const EVENT = "so:toast";
let counter = 0;

function emit(type, message, options = {}) {
  if (typeof window === "undefined" || !message) return;
  window.dispatchEvent(
    new CustomEvent(EVENT, {
      detail: { id: ++counter, type, message: String(message), duration: options.duration ?? (type === "error" ? 6000 : 4000) },
    })
  );
}

export const toast = Object.assign((message, options) => emit("info", message, options), {
  success: (message, options) => emit("success", message, options),
  error: (message, options) => emit("error", message, options),
  info: (message, options) => emit("info", message, options),
});

/**
 * Adapter for pages that used their own banner state (`setToastMessage("…")` or
 * `setToastMessage({ type, text })`). Pass it where the old setter was used; null/"" is ignored.
 */
export function showToastMessage(message) {
  if (!message) return;
  const text = typeof message === "string" ? message : message.text || message.message || "";
  if (!text) return;
  const explicit = typeof message === "object" ? message.type : null;
  const isError = explicit === "error" || (!explicit && /fail|error|could not|couldn't|unable|denied|invalid/i.test(text));
  emit(isError ? "error" : explicit === "info" ? "info" : "success", text);
}

const STYLES = {
  success: { icon: CheckCircle2, iconClass: "text-emerald-500" },
  error: { icon: AlertCircle, iconClass: "text-red-500" },
  info: { icon: Info, iconClass: "text-brand-500" },
};

export function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const timers = new Set();
    const onToast = (event) => {
      const item = event.detail;
      setItems((current) => [...current.slice(-3), item]);
      const timer = setTimeout(() => {
        setItems((current) => current.filter((t) => t.id !== item.id));
        timers.delete(timer);
      }, item.duration);
      timers.add(timer);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      timers.forEach(clearTimeout);
    };
  }, []);

  const dismiss = (id) => setItems((current) => current.filter((t) => t.id !== id));

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 px-4 md:bottom-6 md:right-6 md:left-auto md:items-end"
    >
      {items.map((item) => {
        const { icon: Icon, iconClass } = STYLES[item.type] || STYLES.info;
        return (
          <div
            key={item.id}
            role={item.type === "error" ? "alert" : "status"}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-ink-900/[0.08] bg-white p-4 shadow-[var(--shadow-lg)] animate-scale-up"
          >
            <Icon size={18} className={clsx("mt-px shrink-0", iconClass)} aria-hidden="true" />
            <p className="flex-1 text-[14px] leading-snug text-ink-800">{item.message}</p>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="-m-1 rounded-full p-1 text-ink-500 transition hover:bg-ink-900/[0.05] hover:text-ink-800"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
