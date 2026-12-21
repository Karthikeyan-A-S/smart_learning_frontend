import React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const styles = cva(
  'inline-flex items-center justify-center disabled:pointer-events-none disabled:opacity-60',
  {
    variants: { variant: { default: 'sl-primary', link: 'sl-link', icon: 'sl-icon' } },
    defaultVariants: { variant: 'default' },
  },
);

type Props = React.ComponentProps<'button'> & VariantProps<typeof styles> & { asChild?: boolean };
export function Button({ variant, asChild = false, className, ...props }: Props) {
  const Component = asChild ? Slot : 'button';
  return <Component className={twMerge(clsx(styles({ variant }), className))} {...props} />;
}
