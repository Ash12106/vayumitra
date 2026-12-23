"use client";

import { useState } from "react";

export default function ModelSectionViewer({ sections }) {
  const [choice, setChoice] = useState(sections[0].id);
  const [active, setActive] = useState(sections[0].id);
  const current = sections.find(section => section.id === active) || sections[0];

  return <div className="model-viewer">
    <form className="model-selector surface" onSubmit={event => {
      event.preventDefault();
      setActive(choice);
    }}>
      <div className="model-selector-label">
        <p className="eyebrow">EXPLORE MODEL DETAILS</p>
        <label htmlFor="model-section">Choose a section</label>
      </div>
      <div className="model-selector-controls">
        <select id="model-section" value={choice} onChange={event => setChoice(event.target.value)}>
          {sections.map(section => <option key={section.id} value={section.id}>{section.label}</option>)}
        </select>
        <button type="submit">Show section</button>
      </div>
    </form>
    <p className="model-viewer-status" role="status">Showing {current.label}</p>
    <div className="model-viewer-panel" key={current.id}>{current.content}</div>
  </div>;
}
