import { Link } from 'react-router-dom';
import { TitleBlock } from '../components/PageHeader';
import { usePageTitle } from '../lib/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page not found');

  return (
    <div className="mx-auto w-full max-w-[400px] sm:pt-6">
      <TitleBlock
        kicker="404"
        title="Page not found"
        intro="The page you are looking for does not exist or has moved."
      />
      <p className="mt-8 text-sm">
        <Link
          to="/"
          className="font-medium text-accent underline decoration-1 underline-offset-[3px] hover:decoration-2"
        >
          Back to events
        </Link>
      </p>
    </div>
  );
}
