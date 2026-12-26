import { createElement } from 'react';

import { categoryIcon } from '../icons';

export default function CategoryIcon({
  name,
  className = 'size-4',
}: {
  name: string | null;
  className?: string;
}) {
  return createElement(categoryIcon(name), { className, 'aria-hidden': true });
}
