import { Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import ConfirmDialog from '@/components/dialog/ConfirmDialog';
import EmptyState from '@/components/empty/EmptyState';
import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/apiError';

import { type Category, useCategoriesQuery, useDeleteCategoryMutation } from '../api/categoriesApi';
import CategoryFormDialog from '../components/CategoryFormDialog';
import CategoryIcon from '../components/CategoryIcon';

export default function CategoriesPage() {
  const { data, error, refetch } = useCategoriesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [remove, { isLoading }] = useDeleteCategoryMutation();

  const onDelete = async (category: Category) => {
    const result = await remove(category.id);
    setDeleting(null);
    if (result.error) toast.error(getErrorMessage(result.error));
    else toast.success(`${category.name} was deleted.`);
  };

  const mine = data?.filter((c) => c.mine) ?? [];
  const shared = data?.filter((c) => !c.mine) ?? [];
  const addButton = (
    <Button size='lg' onClick={() => setEditing('new')}>
      <Plus aria-hidden /> New category
    </Button>
  );

  return (
    <>
      <PageHeader
        title='Categories'
        subtitle='Group your events so visitors can find them.'
        actions={addButton}
      />
      {!data && error ? <ErrorState error={error} onRetry={refetch} /> : null}
      {!data && !error ? <Skeleton className='h-64 rounded-2xl' /> : null}
      {data ? (
        <div className='space-y-8'>
          <section>
            <h2 className='mb-3 text-lg'>Yours</h2>
            {mine.length === 0 ? (
              <div className='surface'>
                <EmptyState
                  icon={<Tags />}
                  title='No categories of your own'
                  description='Use the shared ones below, or add one that fits your events better.'
                  className='py-10'
                />
              </div>
            ) : (
              <ul className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
                {mine.map((category) => (
                  <Row key={category.id} category={category}>
                    <Button
                      variant='ghost'
                      className='size-11'
                      aria-label={`Edit ${category.name}`}
                      onClick={() => setEditing(category)}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      variant='ghost'
                      className='size-11 text-destructive hover:text-destructive'
                      aria-label={`Delete ${category.name}`}
                      onClick={() => setDeleting(category)}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </Row>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className='text-lg'>Shared</h2>
            <p className='mb-3 text-sm text-muted-foreground'>
              You can use these for your events. Only the person who added one can change it.
            </p>
            <ul className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
              {shared.map((category) => (
                <Row key={category.id} category={category} />
              ))}
            </ul>
          </section>
        </div>
      ) : null}
      {editing ? (
        <CategoryFormDialog
          category={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? ''}?`}
        description='A category can only be deleted when no event uses it.'
        confirmLabel='Delete'
        destructive
        isLoading={isLoading}
        onConfirm={() => deleting && onDelete(deleting)}
      />
    </>
  );
}

function Row({ category, children }: { category: Category; children?: React.ReactNode }) {
  const count = category.event_count;
  return (
    <li className='flex items-center gap-3 surface p-4'>
      <span className='flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary'>
        <CategoryIcon name={category.icon} className='size-5' />
      </span>
      <span className='min-w-0 flex-1'>
        <span className='block font-semibold break-words'>{category.name}</span>
        {count > 0 ? (
          <Link
            to={`/dashboard/events?category=${category.id}`}
            className='text-sm text-primary hover:underline'
          >
            {count === 1 ? '1 event of yours' : `${count} events of yours`}
          </Link>
        ) : (
          <span className='text-sm text-muted-foreground'>Not used by your events</span>
        )}
      </span>
      {children ? <span className='flex shrink-0'>{children}</span> : null}
    </li>
  );
}
