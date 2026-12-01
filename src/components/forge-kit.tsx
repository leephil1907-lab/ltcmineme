import type {ReactNode} from 'react';\nimport type {HTMLMotionProps} from 'framer-motion';
import {motion} from 'framer-motion';

/** Compact action with tactile press/hover feedback. */
export function ForgeAction({children,kind='primary',className='',...props}:{children:ReactNode;kind?:'primary'|'secondary'|'quiet'|'danger';className?:string}&Omit<HTMLMotionProps<'button'>,'children'|'className'>){
  return <motion.button className={`forge-action ${kind} ${className}`} whileHover={{y:-1}} whileTap={{scale:.985}} transition={{duration:.14,ease:'easeOut'}} {...props}>{children}</motion.button>;
}

/** Small, accessible live/preview state badge. */
export function SignalBadge({children,state='neutral'}:{children:ReactNode;state?:'live'|'preview'|'pending'|'neutral'}){
  return <span className={`signal-badge ${state}`}><i aria-hidden="true"/>{children}</span>;
}

/** Subtle animated skeleton; never use it to fake a real data connection. */
export function SurfaceSkeleton({className=''}:{className?:string}){
  return <div className={`surface-skeleton ${className}`} aria-hidden="true"><span/><span/><span/></div>;
}
