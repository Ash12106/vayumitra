"use client";

import { useLayoutEffect, useRef, useState } from "react";

export default function ModelSectionViewer({ sections }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [indicator, setIndicator] = useState(null);
  const viewportRef = useRef(null);
  const tabRefs = useRef([]);
  const current = sections[activeIndex];

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const tab = tabRefs.current[activeIndex];
    if (!viewport || !tab) return;

    function updatePosition() {
      setIndicator({ left: tab.offsetLeft, width: tab.offsetWidth });
      const left = tab.offsetLeft;
      const right = left + tab.offsetWidth;
      if (left < viewport.scrollLeft || right > viewport.scrollLeft + viewport.clientWidth) {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        viewport.scrollTo({
          left: left - (viewport.clientWidth - tab.offsetWidth) / 2,
          behavior: reducedMotion ? "instant" : "smooth",
        });
      }
    }

    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(viewport);
    observer.observe(tab);
    return () => observer.disconnect();
  }, [activeIndex]);

  function handleTabKey(event, index) {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % sections.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + sections.length) % sections.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = sections.length - 1;
    else return;
    event.preventDefault();
    setActiveIndex(next);
    tabRefs.current[next]?.focus({ preventScroll: true });
  }

  return <div className="model-viewer">
    <div className="model-slider surface">
      <div className="model-slider-heading">
        <div><p className="eyebrow">EXPLORE MODEL DETAILS</p><h2 id="model-selector-title">Browse sections</h2></div>
        <span className="model-slider-count">{String(activeIndex + 1).padStart(2, "0")} / {String(sections.length).padStart(2, "0")}</span>
      </div>
      <div className="model-slider-row">
        <button className="model-slider-arrow" type="button" aria-label="Previous section" disabled={activeIndex === 0}
          onClick={() => setActiveIndex(index => Math.max(0, index - 1))}>‹</button>
        <div className="model-slider-viewport" ref={viewportRef}>
          <div className="model-slider-track" role="tablist" aria-labelledby="model-selector-title">
            {indicator && <span className="model-slider-indicator" aria-hidden="true"
              style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }} />}
            {sections.map((section, index) => <button key={section.id} type="button" role="tab"
              id={`model-tab-${section.id}`} aria-controls={`model-panel-${section.id}`}
              aria-selected={activeIndex === index} tabIndex={activeIndex === index ? 0 : -1}
              ref={element => { tabRefs.current[index] = element; }}
              onClick={() => setActiveIndex(index)} onKeyDown={event => handleTabKey(event, index)}>
              {section.label}
            </button>)}
          </div>
        </div>
        <button className="model-slider-arrow" type="button" aria-label="Next section" disabled={activeIndex === sections.length - 1}
          onClick={() => setActiveIndex(index => Math.min(sections.length - 1, index + 1))}>›</button>
      </div>
    </div>
    <p className="model-viewer-status" role="status">Showing {current.label}</p>
    {sections.map((section, index) => <div key={section.id} className="model-viewer-panel" role="tabpanel"
      id={`model-panel-${section.id}`} aria-labelledby={`model-tab-${section.id}`}
      hidden={index !== activeIndex} tabIndex={index === activeIndex ? 0 : -1}>
      {index === activeIndex ? section.content : null}
    </div>)}
  </div>;
}
