"use client";
import { useRef, useState, type ReactNode } from "react";

// Bloque de comando con botón «Copiar». Copia el texto tal como se ve.
export function CopyBlock({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    const t = ref.current?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(t);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {}
  };
  return (
    <div className="copy-block">
      <pre ref={ref} className="cmd">{children}</pre>
      <button type="button" className="btn btn-copy" onClick={copiar} aria-live="polite">
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
