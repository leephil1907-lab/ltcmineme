import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';

/** Fluid route transition (Uilora lineage): opacity + rise + de-blur, 220ms. */
export function PageTransition({ routeKey, children }: { routeKey: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        className="page-motion"
        initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -6, filter: 'blur(2px)' }}
        transition={{ duration: 0.22, ease: [0.22, 0.8, 0.25, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}