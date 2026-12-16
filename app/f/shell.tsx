"use client";
// The interactive frame of /f: hash router (landing / #playground), nav, case-study dialog, toast,
// Back to top, the two card rails and the typed name card. The views themselves are server-rendered and come in
// as props, so this file holds behaviour only.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { F_LABELS } from "@/lib/copy";

const L = F_LABELS;
export type View = "landing" | "playground";
const LANDING_LINKS = ["home", "about", "works", "automation", "numbers", "contact"] as const;
type LandingLink = (typeof LANDING_LINKS)[number];

// Any other hash, including the retired #system, shows the landing page.
export const viewOf = (hash: string): View => (hash === "#playground" ? "playground" : "landing");

const subscribeHash = (cb: () => void) => {
  addEventListener("hashchange", cb);
  return () => removeEventListener("hashchange", cb);
};
export const useView = () => viewOf(useSyncExternalStore(subscribeHash, () => location.hash, () => ""));

const Burst = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
    <path fill="currentColor" d="M50 0l9 22 21-9-9 21 22 9-22 9 9 21-21-9-9 22-9-22-21 9 9-21L0 52l22-9-9-21 21 9z" />
  </svg>
);
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Shell({
  wordmark,
  email,
  landing,
  playground,
  bodies,
}: {
  wordmark: string;
  email: string;
  landing: ReactNode;
  playground: ReactNode;
  /** case-study dialog bodies by CaseKey (see parts.tsx) */
  bodies: Record<string, ReactNode>;
}) {
  const view = useView();
  const [menuOpen, setMenuOpen] = useState(false);
  const [current, setCurrent] = useState<LandingLink | null>(null);
  const [caseKey, setCaseKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; show: boolean }>({ text: "", show: false });
  const menuBtn = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = (text: string) => {
    setToast({ text, show: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast((t) => ({ ...t, show: false })), 2600);
  };

  // A Playground link starts at the top of its view (as the prototype did). A link from the Playground to a
  // landing section (#contact) lands while that section is still hidden, so the browser cannot scroll to it:
  // scroll once the landing view is shown. Links within the landing page are left to the browser, which
  // already scrolls to them.
  useEffect(() => {
    let was = viewOf(location.hash);
    if (was === "playground") scrollTo(0, 0);
    const onHash = () => {
      const now = viewOf(location.hash);
      if (now === "playground") scrollTo(0, 0);
      else if (was === "playground" && location.hash.length > 1)
        requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
      was = now;
    };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  // Esc closes the mobile menu and returns focus to its button.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuBtn.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // Underline the nav link of the landing section in the middle of the screen.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setCurrent(e.target.id as LandingLink)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    LANDING_LINKS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  // Clicks on any [data-open] button open the case-study dialog; [data-copy-email] copies the address.
  useEffect(() => {
    const onClick = async (e: MouseEvent) => {
      const t = e.target as Element;
      const open = t.closest<HTMLElement>("[data-open]");
      if (open?.dataset.open) {
        if (!dialog.current?.open) opener.current = open;
        setCaseKey(open.dataset.open);
        return;
      }
      if (t.closest("[data-copy-email]")) {
        try {
          await navigator.clipboard.writeText(email);
          say(L.contact.copied);
        } catch {
          say(email);
        }
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [email]);

  useEffect(() => {
    const d = dialog.current;
    if (!d || !caseKey) return;
    d.querySelector("[data-case-title]")?.setAttribute("id", "case-title");
    if (!d.open) d.showModal();
    d.scrollTop = 0;
    closeBtn.current?.focus();
  }, [caseKey]);

  useTypedNameCard();
  useRails();
  const fab = useScrolledPastFirstScreen();

  const onFab = () => {
    scrollTo({ top: 0 });
    // the view's top heading: the hero h1 on the landing page, the Playground's h2
    const h = document.querySelector<HTMLElement>(`[data-view="${view}"] :is(h1, h2)`);
    if (!h) return;
    if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
    h.focus({ preventScroll: true });
  };

  const navLink = (id: LandingLink, label: string, burst?: boolean) => (
    <a
      key={id}
      href={`#${id}`}
      hidden={view !== "landing"}
      className={burst ? "burst-link" : undefined}
      aria-current={current === id ? "true" : undefined}
      onClick={() => setMenuOpen(false)}
    >
      {burst && <Burst className="burst" />}
      {label}
    </a>
  );

  return (
    <>
      <header className={`nav${menuOpen ? " open" : ""}`} id="nav">
        <div className="nav-in">
          <a className="wordmark" href="#home" aria-label={`${wordmark} – ${L.nav.wordmark}`}>
            {wordmark}
          </a>
          <button
            ref={menuBtn}
            className="btn btn-secondary btn-icon menu-btn"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="nav-links"
            aria-label={L.nav.menu}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <nav className="nav-links" id="nav-links" aria-label={L.nav.label}>
            {navLink("home", L.nav.home)}
            {navLink("about", L.nav.about)}
            {navLink("works", L.nav.works)}
            {navLink("automation", L.nav.automation)}
            {navLink("numbers", L.nav.numbers, true)}
            {navLink("contact", L.nav.contact)}
            <a href={view === "landing" ? "#playground" : "#home"} className="ds-switch" id="ds-switch" onClick={() => setMenuOpen(false)}>
              {view === "landing" ? L.nav.playground : L.nav.landing}
            </a>
          </nav>
        </div>
      </header>

      <main id="main">
        {/* suppressHydrationWarning: the boot script in page.tsx may already have switched views before hydration */}
        <div id="landing" data-view="landing" hidden={view !== "landing"} suppressHydrationWarning>
          {landing}
        </div>
        <div id="playground" data-view="playground" hidden={view !== "playground"} suppressHydrationWarning>
          {playground}
        </div>
      </main>

      {fab && (
        <button className="fab" type="button" id="fab" aria-label={L.backToTop} onClick={onFab}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      )}
      <div className={`toast${toast.show ? " show" : ""}`} role="status" aria-live="polite">
        {toast.text}
      </div>
      <dialog
        ref={dialog}
        id="case"
        aria-labelledby="case-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        onClose={() => {
          setCaseKey(null);
          if (opener.current?.isConnected) opener.current.focus();
        }}
      >
        <div className="dlg-head">
          <button ref={closeBtn} className="btn btn-secondary btn-icon" type="button" aria-label={L.dialog.close} onClick={() => dialog.current?.close()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="dlg-body">{caseKey ? bodies[caseKey] : null}</div>
      </dialog>
    </>
  );
}

// Back to top shows once the page has scrolled past its first screen, so it never covers the top of a view.
function useScrolledPastFirstScreen() {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const update = () => setPast(scrollY > innerHeight);
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, []);
  return past;
}

// Types the name card's two lines once, after a short pause; with reduced motion they appear at once.
function useTypedNameCard() {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>("#landing [data-type]")];
    if (reducedMotion()) {
      els.forEach((e) => (e.textContent = e.dataset.type ?? ""));
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
    const caret = document.createElement("span");
    caret.className = "caret";
    const line = (k: number) => {
      const el = els[k];
      if (!el) return;
      const text = el.dataset.type ?? "";
      let n = 0;
      el.append(caret);
      const step = () => {
        el.textContent = text.slice(0, ++n);
        el.append(caret);
        if (n < text.length) later(step, 60 + Math.random() * 40);
        else later(() => line(k + 1), 400);
      };
      later(step, k ? 0 : 600);
    };
    line(0);
    return () => timers.forEach(clearTimeout);
  }, []);
}

// Each .rail scrolls its track by one card; the bar under it shows the position, the buttons disable at the ends.
function useRails() {
  useEffect(() => {
    const cleanups = [...document.querySelectorAll<HTMLElement>(".vf .rail")].map((rail) => {
      const track = rail.querySelector<HTMLElement>(".track");
      const ctl = rail.nextElementSibling;
      const thumb = ctl?.querySelector<HTMLElement>(".bar i");
      const [prev, next] = [...(ctl?.querySelectorAll<HTMLButtonElement>(".round") ?? [])];
      if (!track || !thumb || !prev || !next) return () => {};
      const step = () => (track.firstElementChild ? track.firstElementChild.getBoundingClientRect().width + 24 : 300);
      const update = () => {
        const max = track.scrollWidth - track.clientWidth;
        const vis = Math.max((track.clientWidth / track.scrollWidth) * 100, 12);
        thumb.style.width = `${vis}%`;
        thumb.style.left = max > 0 ? `${(track.scrollLeft / max) * (100 - vis)}%` : "0%";
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= max - 2;
        rail.classList.toggle("at-end", track.scrollLeft >= max - 2);
      };
      const by = (dir: number) => () => track.scrollBy({ left: dir * step(), behavior: reducedMotion() ? "auto" : "smooth" });
      const onPrev = by(-1);
      const onNext = by(1);
      prev.addEventListener("click", onPrev);
      next.addEventListener("click", onNext);
      track.addEventListener("scroll", update, { passive: true });
      addEventListener("resize", update);
      update();
      return () => {
        prev.removeEventListener("click", onPrev);
        next.removeEventListener("click", onNext);
        track.removeEventListener("scroll", update);
        removeEventListener("resize", update);
      };
    });
    return () => cleanups.forEach((c) => c());
  }, []);
}
