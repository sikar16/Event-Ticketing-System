import { useController } from 'react-hook-form';

import { FormFieldError, FormFieldHint } from '@/components/forms/form-field-parts';
import SelectMenu from '@/components/forms/SelectMenu';
import { useCategoriesQuery } from '@/features/categories/api/categoriesApi';

export default function CategoryField({ name }: { name: string }) {
  const { field, fieldState } = useController({ name });
  const { data } = useCategoriesQuery();
  return (
    <div className='space-y-1.5'>
      <p className='text-sm font-medium' aria-hidden>
        Category <span className='text-xs font-normal text-muted-foreground'>(optional)</span>
      </p>
      <SelectMenu
        label='Category'
        value={data ? field.value : ''}
        onChange={field.onChange}
        options={[
          { value: '', label: 'No category' },
          ...(data ?? []).map((c) => ({ value: c.id, label: c.name })),
        ]}
      />
      {fieldState.error ? (
        <FormFieldError id={`${name}-error`} message={fieldState.error.message ?? ''} />
      ) : (
        <FormFieldHint message='You can add your own on the Categories page.' />
      )}
    </div>
  );
}
