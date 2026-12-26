export default function Loading(){
  return <main role="status" className="mx-auto max-w-6xl p-5">
    <p className="mb-5 font-heading text-lg font-semibold">Loading your overview…</p>
    <div aria-hidden className="grid gap-5 motion-safe:animate-pulse lg:grid-cols-2">
      <div className="h-60 rounded-3xl bg-indigo/10"/>
      <div className="h-60 rounded-3xl bg-indigo/5"/>
      <div className="h-32 rounded-3xl bg-indigo/5"/>
    </div>
  </main>;
}
