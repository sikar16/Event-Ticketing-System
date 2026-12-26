import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import SubmitButton from '@/components/button/SubmitButton';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/lib/apiError';

import { useCancelOrderMutation } from '../api/ordersApi';
import type { Order } from '../types';
import { paymentTarget } from '../utils';

/** What a buyer can do with an order that is still waiting for payment. */
export default function OrderActions({ order }: { order: Order }) {
  const navigate = useNavigate();
  const [cancel, { isLoading }] = useCancelOrderMutation();
  if (order.status !== 'pending') return null;
  const target = paymentTarget(order);
  return (
    <div className='flex flex-wrap gap-2'>
      {target ? (
        <Button
          size='lg'
          onClick={() =>
            'path' in target ? navigate(target.path) : window.location.assign(target.url)
          }
        >
          Continue payment
        </Button>
      ) : null}
      <SubmitButton
        type='button'
        variant='outline'
        isLoading={isLoading}
        onClick={async () => {
          const result = await cancel(order.id);
          if (result.error) toast.error(getErrorMessage(result.error));
          else toast.success('Order cancelled. The seats are released.');
        }}
      >
        Cancel order
      </SubmitButton>
    </div>
  );
}
