"use client";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { Card, Skeleton } from "./Card";

export function ChartCard({ title, subtitle, action, loading, children, className = "" }: {
  title: string; subtitle?: string; action?: ReactNode; loading?: boolean; children: ReactNode; className?: string;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className={className}>
      <Card className="h-full p-4 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold text-gray-900 dark:text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>}
          </div>
          {action}
        </div>
        {loading ? <Skeleton className="h-[260px] w-full" /> : children}
      </Card>
    </motion.div>
  );
}
