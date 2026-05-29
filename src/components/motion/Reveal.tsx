import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  x?: number;
  duration?: number;
  className?: string;
  once?: boolean;
  amount?: number;
  as?: "div" | "section" | "article" | "header" | "li";
}

export function Reveal({
  children,
  delay = 0,
  y = 24,
  x = 0,
  duration = 0.7,
  className,
  once = true,
  amount = 0.2,
  as = "div",
}: RevealProps) {
  const reduced = useReducedMotion();
  const Comp: any = motion[as];
  const variants: Variants = {
    hidden: { opacity: 0, y: reduced ? 0 : y, x: reduced ? 0 : x },
    show: {
      opacity: 1,
      y: 0,
      x: 0,
      transition: { duration, delay, ease: [0.22, 1, 0.36, 1] },
    },
  };
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once, amount }}
      variants={variants}
    >
      {children}
    </Comp>
  );
}
