export function Footer() {
  return (
    <footer className="border-t border-border/60 mt-24 py-10">
      <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
        <p>© {new Date().getFullYear()} FoodRescue AI — rescuing meals, feeding communities.</p>
        <p>Built with care for a zero-waste world.</p>
      </div>
    </footer>
  );
}
