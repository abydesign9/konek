import { Recovery } from "../signup/PersonalAccess";
export default function RecoverPage() {
  return <main className="flex min-h-screen items-center justify-center bg-background px-5 py-10">
    <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm md:p-9">
      <a href="/business-login" className="mb-7 block font-heading text-xl font-bold text-indigo">Ravion Business</a>
      <Recovery business/>
    </section>
  </main>;
}
