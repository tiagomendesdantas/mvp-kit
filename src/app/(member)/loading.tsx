export default function Loading() {
  return (
    <div className="animate-pulse space-y-5 pt-2" aria-busy="true" aria-label="Loading">
      <div className="aspect-[1.586/1] w-full max-w-[420px] rounded-[22px] bg-club/20" />
      <div className="h-5 w-40 rounded bg-line" />
      <div className="h-24 rounded-2xl bg-surface" />
      <div className="h-24 rounded-2xl bg-surface" />
    </div>
  );
}
