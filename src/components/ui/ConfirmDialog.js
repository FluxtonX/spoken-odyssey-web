"use client";

import { useEffect, useRef, useState } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";

/**
 * Styled replacement for window.confirm().
 *
 *   import { confirmAction } from "@/components/ui/ConfirmDialog";
 *   if (!(await confirmAction("Remove this passkey?", { confirmLabel: "Remove", destructive: true }))) return;
 *
 * <ConfirmDialogHost /> is mounted once in the signed-in layout.
 */
const EVENT = "so:confirm";

export function confirmAction(message, options = {}) {
  if (typeof window === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { message, options, resolve } }));
  });
}

export function ConfirmDialogHost() {
  const [request, setRequest] = useState(null);
  const resolveRef = useRef(null);

  useEffect(() => {
    const onRequest = (event) => {
      // A newer request cancels any dialog still open.
      resolveRef.current?.(false);
      resolveRef.current = event.detail.resolve;
      setRequest(event.detail);
    };
    window.addEventListener(EVENT, onRequest);
    return () => window.removeEventListener(EVENT, onRequest);
  }, []);

  const settle = (value) => {
    resolveRef.current?.(value);
    resolveRef.current = null;
    setRequest(null);
  };

  const options = request?.options || {};

  return (
    <Modal
      open={!!request}
      onClose={() => settle(false)}
      size="sm"
      title={options.title || "Are you sure?"}
      footer={
        <>
          <Button variant="secondary" onClick={() => settle(false)}>
            {options.cancelLabel || "Cancel"}
          </Button>
          <Button variant={options.destructive ? "danger" : "primary"} onClick={() => settle(true)}>
            {options.confirmLabel || "Confirm"}
          </Button>
        </>
      }
    >
      <p className="text-[15px] leading-relaxed text-ink-600">{request?.message}</p>
    </Modal>
  );
}
