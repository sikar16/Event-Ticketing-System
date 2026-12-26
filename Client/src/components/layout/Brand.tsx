import { Link } from 'react-router';

interface BrandProps {
  to?: string;
  className?: string;
}

export default function Brand({ to = '/' }: BrandProps) {
  return (
    <Link
      to={to}
      className={`group inline-flex items-center gap-0`}
    >
      <img
        src="/logo.png"
        alt=""
        width={60}
        height={60}
        className="h-[60px] w-[60px] "
      />
      <span className="text-lg font-bold">
        GatePass
      </span>
    </Link>
  );
}