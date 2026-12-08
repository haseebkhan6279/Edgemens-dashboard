"use client";
import { motion, type PanInfo } from "framer-motion";
import { useState, type ReactNode } from "react";
import { useUi } from "@/store/ui";

export interface SwipeAction { label: string; icon: ReactNode; className: string; onClick: () => void }

/** Mobile list of cards; swipe a card left/right to reveal quick actions. */
export function SwipeCard({ children, actions, onClick }: { children: ReactNode; actions?: SwipeAction[]; onClick?: () => void }) {
  const [open, setOpen] = useState(false);
  const width = (actions?.length ?? 0) * 64;
  const dir = useUi((s) => s.lang === "ur") ? -1 : 1;
  const onEnd = (_: unknown, i: PanInfo) => setOpen(i.offset.x * dir < -40);
  return (
    <div className="relative overflow-hidden rounded-2xl">
      {actions && (
        <div className="absolute inset-y-0 end-0 flex" style={{ width }}>
          {actions.map((a) => (
            <button key={a.label} type="button" aria-label={a.label} onClick={() => { a.onClick(); setOpen(false); }}
              className={`flex w-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-white ${a.className}`}>
              {a.icon}{a.label}
            </button>
          ))}
        </div>
      )}
      <motion.div
        drag={actions ? "x" : false} dragConstraints={dir === 1 ? { left: -width, right: 0 } : { left: 0, right: width }} dragElastic={0.1} onDragEnd={onEnd}
        animate={{ x: open ? -width * dir : 0 }} transition={{ type: "spring", stiffness: 500, damping: 40 }}
        onClick={() => (open ? setOpen(false) : onClick?.())}
        className="relative rounded-2xl border border-gray-200/80 bg-white p-4 shadow-soft dark:border-gray-800 dark:bg-gray-900"
      >
        {children}
      </motion.div>
    </div>
  );
}
