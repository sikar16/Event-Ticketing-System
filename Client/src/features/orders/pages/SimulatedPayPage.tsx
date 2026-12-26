import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import SubmitButton from '@/components/button/SubmitButton';
import ErrorState from '@/components/empty/ErrorState';
import PageHeader from '@/components/layout/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import { toApiError } from '@/lib/apiError';
import { formatMoney } from '@/lib/util/format';

import type { PaymentOutcome } from '../api/configApi';
import { useCompleteSimulatedMutation, useOrderQuery } from '../api/ordersApi';
import HoldCountdown from '../components/HoldCountdown';
import OrderSummary from '../components/OrderSummary';
import OutcomeBadge from '../components/OutcomeBadge';

const RESULTS: Record<PaymentOutcome, { title: string; action: string }> = {
  success: { title: 'This payment will go through', action: 'Pay' },
  failed: { title: 'This payment will be refused', action: 'Try to pay' },
  cancelled: { title: 'This payment will be cancelled', action: 'Cancel the payment' },
};

/** Stands in for a payment gateway's page. No money moves. */
export default function SimulatedPayPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data: order, error, refetch } = useOrderQuery(id, { refetchOnMountOrArgChange: true });
  const [complete, { isLoading }] = useCompleteSimulatedMutation();
  // The server sets this from the phone number, as the AfroPay sandbox does.
  const asked = params.get('outcome');
  const outcome: PaymentOutcome = asked === 'failed' || asked === 'cancelled' ? asked : 'success';
  const result = RESULTS[outcome];
  const statusPath = `/orders/${id}/status`;

  if (!order && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!order) return <Skeleton className='mx-auto h-96 max-w-4xl rounded-xl' />;
  if (order.status !== 'pending') return <Navigate to={statusPath} replace />;

  const finish = async () => {
    const response = await complete({ id, outcome });
    if (response.error && toApiError(response.error).code !== 'ORDER_NOT_PENDING') {
      toast.error(toApiError(response.error).message);
      return;
    }
    await navigate(statusPath, { replace: true });
  };

  return (
    <div className='mx-auto max-w-4xl'>
      <PageHeader
        title='Complete your payment'
        subtitle='This page stands in for the payment service. No money is taken.'
      />
      <div className='grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]'>
        <div className='surface order-last space-y-5 p-5 sm:p-6 lg:order-first'>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <h2 className='text-base'>{result.title}</h2>
              <p className='mt-1 text-sm text-muted-foreground'>
                The phone number you entered at checkout decides this.
              </p>
            </div>
            <OutcomeBadge outcome={outcome} />
          </div>
          <SubmitButton
            type='button'
            className='h-12 w-full text-base'
            isLoading={isLoading}
            onClick={finish}
          >
            {outcome === 'cancelled'
              ? result.action
              : `${result.action} ${formatMoney(order.total_cents, order.currency)}`}
          </SubmitButton>
          <HoldCountdown expiresAt={order.expires_at} />
        </div>
        <OrderSummary
          eventId={order.event_id}
          art={order.event_art}
          title={order.event_title}
          startsAt={order.event_starts_at}
          quantity={order.quantity}
          unitPriceCents={order.unit_price_cents}
          currency={order.currency}
        />
      </div>
    </div>
  );
}
