export function Footer() {
  return (
    <footer className="mt-16 border-t border-neutral-100 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-neutral-500 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="SohallaSetu" className="h-8 w-auto" />
        </div>
        <p>Budget smart. Book better. &copy; {new Date().getFullYear()} SOHALLASETU.</p>
      </div>
    </footer>
  );
}
