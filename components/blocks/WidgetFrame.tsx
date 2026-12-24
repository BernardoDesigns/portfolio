"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { themeMessage, widgetHref, widgetMessage, widgetSrc, type Widget } from "../../lib/content/widgets";
import { readTheme, subscribeTheme } from "../theme";

/** What a widget may do: run its own scripts. No origin of its own, no forms, no popups, no way to move this page. */
const SANDBOX = "allow-scripts";
/** How long the page waits for a widget to say it is ready, once its space is in view, before it shows a link in its place. */
const PATIENCE = 8000;

const never = () => () => {};

/** The widget's own address, as a plain link: what a visitor gets when the frame can't run. */
function WidgetLink({ widget }: { widget: Widget }) {
  return (
    <p className="embed-link">
      <a href={widgetHref(widget)} target="_blank" rel="noreferrer">
        Open {widget.name} in a new tab
      </a>
    </p>
  );
}

/**
 * A trusted widget (lib/content/widgets.ts), framed on the page's own ground: no box, border or fill, so the slab, grain
 * and seams show through it. The frame's height is the widget's own, as the widget reports it, and the page's theme is
 * sent to it when it is ready and whenever the theme changes. The server prints the held space only: the frame is added
 * in the browser, where the theme is known, so the widget is never drawn in the wrong one first.
 */
export function WidgetFrame({ widget, title }: { widget: Widget; title: string }) {
  const here = useSyncExternalStore(never, () => true, () => false);
  if (here) return <LiveFrame widget={widget} title={title} />;
  return (
    <div className="widget-box" data-widget="">
      <noscript>
        <WidgetLink widget={widget} />
      </noscript>
    </div>
  );
}

function LiveFrame({ widget, title }: { widget: Widget; title: string }) {
  // The address is made once: on the page a later theme change is a message, never a new address, which would load the
  // widget again.
  const [src, setSrc] = useState(() => widgetSrc(widget, readTheme()));
  const [failed, setFailed] = useState(false);
  // Until the widget has said it is ready its space says "Loading", so a slow one doesn't read as a broken page.
  const [waiting, setWaiting] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (failed) return;
    let ready = false;
    let patience: ReturnType<typeof setTimeout> | undefined;
    // The widget posts to the window its frame is in. On the editor's canvas that is the canvas's own window, not this one.
    const view = frame.current?.ownerDocument.defaultView ?? window;
    // "*": a frame locked this tightly has no origin to name. The message holds the theme and nothing else.
    // A widget hears only its parent, and a message posted from here is this window's. On the editor's canvas this window
    // is not the frame's parent, so there the theme goes in the address instead, and the widget loads again with it.
    const tell = () => {
      if (view === window) return frame.current?.contentWindow?.postMessage(themeMessage(widget, readTheme()), "*");
      const next = widgetSrc(widget, readTheme());
      setSrc((now) => {
        // A new address loads the widget again, so it is waited for again.
        if (now !== next) setWaiting(true);
        return next;
      });
    };
    const hear = (event: MessageEvent) => {
      const said = widgetMessage(widget, event, frame.current?.contentWindow);
      if (!said) return;
      if (said.type === "ready") {
        ready = true;
        setWaiting(false);
        clearTimeout(patience);
        tell();
      } else box.current?.style.setProperty("--widget-height", `${said.height}px`);
    };
    view.addEventListener("message", hear);
    const unsubscribe = subscribeTheme(() => ready && tell());
    // The frame loads late, as it nears the window, so the wait starts when its space is on screen.
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      if (!ready) patience = setTimeout(() => setFailed(true), PATIENCE);
    });
    if (box.current) seen.observe(box.current);
    return () => {
      view.removeEventListener("message", hear);
      unsubscribe();
      seen.disconnect();
      clearTimeout(patience);
    };
  }, [widget, failed]);

  if (failed)
    return (
      <div className="widget-box" data-widget="link">
        <WidgetLink widget={widget} />
      </div>
    );
  return (
    <div className="widget-box" data-widget="" ref={box}>
      {waiting && (
        <p className="widget-wait" role="status">
          Loading {widget.name}
        </p>
      )}
      <iframe src={src} title={title} sandbox={SANDBOX} loading="lazy" ref={frame} />
    </div>
  );
}
