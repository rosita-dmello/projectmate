import {
  TypographyProps,
  TextElementType,
  FontWeights,
  FontSizes,
} from './Typography.interface';
import { cn } from '@/lib/utils';

export const Typography = <C extends TextElementType = 'span'>({
  as,
  align = 'left',
  fontSize = 'base',
  fontWeight = 'normal',
  children,
  className,
  ...restProps
}: TypographyProps<C>) => {
  const Component = as || 'span';
  const style = align ? { style: { textAlign: align } } : {};
  return (
    <Component
      className={cn(FontWeights[fontWeight], FontSizes[fontSize], className)}
      {...restProps}
      {...style}
    >
      {children}
    </Component>
  );
};
