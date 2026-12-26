import { zodResolver } from '@hookform/resolvers/zod';
import { RadioGroup } from 'radix-ui';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import SubmitButton from '@/components/button/SubmitButton';
import FormDialog from '@/components/dialog/FormDialog';
import FormProvider from '@/components/forms/FormProvider';
import RHFTextField from '@/components/forms/RHFTextField';
import { applyFieldErrors, getErrorMessage } from '@/lib/apiError';

import {
  type Category,
  type CategoryInput,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
} from '../api/categoriesApi';
import { CATEGORY_ICONS } from '../icons';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Use at least 2 characters.')
    .max(40, 'Use at most 40 characters.'),
  icon: z.string(),
});

interface CategoryFormDialogProps {
  /** Undefined adds a new category. */
  category?: Category;
  onClose: () => void;
}

export default function CategoryFormDialog({ category, onClose }: CategoryFormDialogProps) {
  const [create, creating] = useCreateCategoryMutation();
  const [update, updating] = useUpdateCategoryMutation();
  const methods = useForm<CategoryInput>({
    resolver: zodResolver(schema),
    defaultValues: { name: category?.name ?? '', icon: category?.icon ?? 'music' },
  });

  const onSubmit = methods.handleSubmit(async (values) => {
    const result = category ? await update({ id: category.id, ...values }) : await create(values);
    if (result.error) {
      if (!applyFieldErrors(result.error, methods)) toast.error(getErrorMessage(result.error));
      return;
    }
    toast.success(category ? 'Changes saved.' : 'Category added.');
    onClose();
  });

  return (
    <FormDialog
      open
      onOpenChange={onClose}
      title={category ? `Edit ${category.name}` : 'New category'}
      description='Visitors use categories to filter events.'
    >
      <FormProvider methods={methods} onSubmit={onSubmit}>
        <div className='space-y-5'>
          <RHFTextField name='name' label='Name' placeholder='Theatre' />
          <Controller
            name='icon'
            control={methods.control}
            render={({ field }) => (
              <div>
                <p className='mb-2 text-sm font-medium' aria-hidden>
                  Icon
                </p>
                <RadioGroup.Root
                  aria-label='Icon'
                  value={field.value}
                  onValueChange={field.onChange}
                  className='grid grid-cols-6 gap-2'
                >
                  {Object.entries(CATEGORY_ICONS).map(([key, { label, icon: Icon }]) => (
                    <RadioGroup.Item
                      key={key}
                      value={key}
                      aria-label={label}
                      title={label}
                      className='flex aspect-square min-h-11 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors hover:text-foreground data-[state=checked]:bg-primary data-[state=checked]:text-white'
                    >
                      <Icon className='size-5' aria-hidden />
                    </RadioGroup.Item>
                  ))}
                </RadioGroup.Root>
              </div>
            )}
          />
          <SubmitButton isLoading={creating.isLoading || updating.isLoading} className='w-full'>
            {category ? 'Save changes' : 'Add category'}
          </SubmitButton>
        </div>
      </FormProvider>
    </FormDialog>
  );
}
