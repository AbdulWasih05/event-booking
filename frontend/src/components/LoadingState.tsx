interface LoadingStateProps {
  /** Announced to screen readers; the placeholders themselves are decoration. */
  label: string;
  /** The shape of what is on its way, so the page does not jump when it lands. */
  shape: 'cards' | 'rows' | 'table';
}

const BAR = 'rounded bg-rule';

function CardSkeleton() {
  return (
    <div className="rounded-card border border-rule-strong p-5">
      <div className="flex justify-between">
        <div className={`${BAR} h-[22px] w-24 rounded-full`} />
        <div className={`${BAR} h-6 w-28`} />
      </div>
      <div className={`${BAR} mt-5 h-5 w-3/5`} />
      <div className={`${BAR} mt-4 h-3.5 w-4/5`} />
      <div className={`${BAR} mt-2.5 h-3.5 w-1/2`} />
      <div className="mt-6 flex items-center justify-between border-t border-rule pt-4">
        <div className={`${BAR} h-6 w-20`} />
        <div className={`${BAR} h-9 w-32`} />
      </div>
    </div>
  );
}

function RowSkeleton({ table = false }: { table?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-6 px-5 py-4">
      <div className="min-w-0 flex-1">
        <div className={`${BAR} h-4 ${table ? 'w-2/3' : 'w-2/5'}`} />
        {!table && <div className={`${BAR} mt-3 h-3.5 w-3/5`} />}
        {!table && <div className={`${BAR} mt-3 h-6 w-44`} />}
      </div>
      <div className={`${BAR} h-8 w-28 shrink-0`} />
    </div>
  );
}

/** What a page shows in place of its content while that is loading: placeholders of the same shape. */
export function LoadingState({ label, shape }: LoadingStateProps) {
  return (
    <div role="status" aria-label={label}>
      <div aria-hidden="true" className="animate-pulse">
        {shape === 'cards' ? (
          <div className="grid gap-4 md:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : (
          <div className="divide-y divide-rule-strong rounded-card border border-rule-strong">
            {shape === 'table' && <div className="h-10 rounded-t-card bg-sheet" />}
            <RowSkeleton table={shape === 'table'} />
            <RowSkeleton table={shape === 'table'} />
            <RowSkeleton table={shape === 'table'} />
          </div>
        )}
      </div>
    </div>
  );
}
