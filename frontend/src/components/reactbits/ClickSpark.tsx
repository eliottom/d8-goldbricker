import { useCallback, useRef, type ReactNode } from "react";

interface Spark {
  x: number;
  y: number;
  angle: number;
}

/**
 * React Bits — ClickSpark
 * Emits a small burst of sparks from the pointer on click. Wraps children.
 * The host uses the .rb-click-spark class (position: relative) so sparks are
 * positioned within it.
 */
export default function ClickSpark({
  children,
  color = "var(--primary)",
  count = 8,
}: {
  children: ReactNode;
  color?: string;
  count?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const spawn = useCallback(
    (e: React.MouseEvent) => {
      const host = ref.current;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const sparks: Spark[] = Array.from({ length: count }, (_, i) => ({
        x,
        y,
        angle: (360 / count) * i,
      }));
      for (const s of sparks) {
        const dot = document.createElement("span");
        dot.className = "rb-spark-dot";
        dot.style.left = `${s.x}px`;
        dot.style.top = `${s.y}px`;
        dot.style.background = color;
        host.appendChild(dot);
        const dist = 34;
        const rad = (s.angle * Math.PI) / 180;
        requestAnimationFrame(() => {
          dot.style.transform = `translate(calc(-50% + ${Math.cos(rad) * dist}px), calc(-50% + ${Math.sin(rad) * dist}px)) scale(0)`;
          dot.style.opacity = "0";
        });
        setTimeout(() => dot.remove(), 550);
      }
    },
    [color, count],
  );

  return (
    <div ref={ref} onClick={spawn} className="rb-click-spark">
      {children}
    </div>
  );
}
