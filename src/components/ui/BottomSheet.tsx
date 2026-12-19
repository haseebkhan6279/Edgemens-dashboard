"use client";
import { Drawer } from "vaul";
import type { ReactNode } from "react";

/** Mobile-first modal: a draggable bottom sheet (Vaul) on phones, a centered box on bigger screens. */
export function BottomSheet({ open, onOpenChange, title, children }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-gray-950/40 backdrop-blur-sm" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(90dvh,calc(100dvh-var(--safe-top)-1rem))] max-w-lg flex-col rounded-t-3xl bg-white outline-none sm:inset-0 sm:m-auto sm:h-fit sm:rounded-3xl sm:shadow-2xl dark:bg-gray-900">
          <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-gray-300 sm:hidden dark:bg-gray-700" />
          <Drawer.Title className="px-5 pt-4 text-lg font-semibold text-gray-900 dark:text-white">{title}</Drawer.Title>
          <Drawer.Description className="sr-only">{title}</Drawer.Description>
          <div className="pb-safe overflow-y-auto px-5 pt-3 pb-6">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
