import type { ReactNode } from "react";

// Botón «?» con explicación en un popover nativo (sin JavaScript propio).
export function Help({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const popId = `ayuda-${id}`;
  return (
    <>
      <button type="button" className="help" popoverTarget={popId} aria-label={`Qué es: ${label}`}>
        ?
      </button>
      <div id={popId} popover="auto" className="help-pop" role="note">
        {children}
      </div>
    </>
  );
}
