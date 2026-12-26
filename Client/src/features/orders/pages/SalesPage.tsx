import PageHeader from '@/components/layout/PageHeader';

import SalesTable from '../components/SalesTable';

export default function SalesPage() {
  return (
    <>
      <PageHeader title='Orders' subtitle='Every order across your events.' />
      <SalesTable />
    </>
  );
}
