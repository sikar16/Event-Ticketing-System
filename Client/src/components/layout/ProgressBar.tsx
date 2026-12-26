interface ProgressBarProps {
  value: number;
  max: number;
  label: string;
}

export default function ProgressBar({ value, max, label }: ProgressBarProps) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      role='progressbar'
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className='h-2 w-full min-w-20 overflow-hidden rounded-full bg-secondary'
    >
      <div className='h-full rounded-full bg-chart' style={{ width: `${percent}%` }} />
    </div>
  );
}
