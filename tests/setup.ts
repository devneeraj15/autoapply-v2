// jsdom has no layout engine and no CSS.escape; give it just enough to mirror Chrome.
if (typeof window !== 'undefined') {
  const g = globalThis as unknown as { CSS?: { escape?: (s: string) => string } };
  if (!g.CSS?.escape) {
    g.CSS = { ...(g.CSS ?? {}), escape: (s: string) => s.replace(/([^\w-])/g, '\\$1') };
  }
  // Like Chrome: an element has layout boxes unless it or an ancestor is display:none.
  HTMLElement.prototype.getClientRects = function (this: HTMLElement) {
    const hidden = this.closest('*') !== null && (function walk(n: HTMLElement | null): boolean {
      return !!n && (getComputedStyle(n).display === 'none' || walk(n.parentElement));
    })(this);
    return (hidden ? [] : [{}]) as unknown as DOMRectList;
  };
}
