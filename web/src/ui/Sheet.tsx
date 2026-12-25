import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';

interface Props {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
  actions?: ComponentChildren;
}

// Open sheets, innermost last, so Escape closes only the top one.
const stack: symbol[] = [];

/** Full-height panel that slides over the main view; Escape or the back button closes it. */
export function Sheet({ title, onClose, children, actions }: Props) {
  useEffect(() => {
    const id = Symbol('sheet');
    stack.push(id);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stack[stack.length - 1] === id && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(id), 1);
    };
  }, [onClose]);
  return (
    <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <header class="sheet-head">
        <button class="icon-btn" onClick={onClose} aria-label="Back">‹</button>
        <h2>{title}</h2>
        <div class="sheet-actions">{actions}</div>
      </header>
      <div class="sheet-body">{children}</div>
    </div>
  );
}
