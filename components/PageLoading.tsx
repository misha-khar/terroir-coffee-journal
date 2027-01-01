/** Page outline shown while the next page loads. */
export default function PageLoading() {
  return (
    <div role="status" aria-label="Loading" data-testid="page-loading" className="min-h-svh bg-zinc-50">
      <div className="border-b border-zinc-100 bg-white px-6 py-5">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="h-10 w-28 rounded-2xl bg-zinc-100" />
          <div className="h-3 w-24 rounded-full bg-zinc-100" />
        </div>
      </div>
      <div className="mx-auto max-w-2xl animate-pulse space-y-12 px-6 py-12 md:py-24">
        <div className="space-y-3">
          <div className="h-12 w-2/3 rounded-2xl bg-zinc-200 md:h-16" />
          <div className="h-12 w-1/2 rounded-2xl bg-zinc-200 md:h-16" />
        </div>
        <div className="space-y-6">
          <div className="h-36 rounded-[2.5rem] bg-zinc-200" />
          <div className="h-36 rounded-[2.5rem] bg-zinc-200" />
          <div className="h-36 rounded-[2.5rem] bg-zinc-200" />
        </div>
      </div>
    </div>
  )
}
