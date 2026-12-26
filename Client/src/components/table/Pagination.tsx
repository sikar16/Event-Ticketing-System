import { Button } from '@/components/ui/button';
import type { PageMeta } from '@/types/api';

interface PaginationProps {
  meta: PageMeta;
  onPageChange: (page: number) => void;
}

export default function Pagination({ meta, onPageChange }: PaginationProps) {
  const { page, page_size: size, total } = meta;
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages === 1) return null;
  return (
    <nav
      aria-label='Pages'
      className='flex items-center justify-between gap-3 px-1 py-3 text-sm text-muted-foreground'
    >
      <span>
        {(page - 1) * size + 1}–{Math.min(page * size, total)} of {total}
      </span>
      <span className='flex gap-2'>
        <Button variant='outline' disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <Button variant='outline' disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </span>
    </nav>
  );
}
