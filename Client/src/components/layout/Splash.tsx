/** Shown while the session is restored and the first page loads. */
export default function Splash() {
  return (
    <div role='status' className='flex min-h-dvh items-center justify-center'>
      <img src='/logo.png' alt='Loading GatePass' width={48} height={48} className='animate-pulse' />
    </div>
  );
}
