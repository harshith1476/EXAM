export function Footer() {
  return (
    <footer className="w-full bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
        <p className="font-medium text-[#113285]">
          © {new Date().getFullYear()} Vignan&apos;s Foundation for Science, Technology &amp; Research — Department of CSE
        </p>
        <p className="text-slate-500">
          VEAS (Vignan Exam &amp; Assessment System) • Timed MCQ Assessment Portal
        </p>
      </div>
    </footer>
  );
}
