import type { BhaDraft, ComponentDraft, PumpDraft } from "@dmr/calculations";
export const newId = () => `new:${crypto.randomUUID()}`;
export function newBha(): BhaDraft {
  return {
    id: newId(),
    tool_type: "drill_collar",
    geometry_mode: "simple",
    length: null,
    outer_diameter: null,
    inner_diameter: null,
    components: [],
  };
}
export function newComponent(): ComponentDraft {
  return {
    id: newId(),
    name: "untitled",
    length: null,
    outer_diameter: null,
    inner_diameter: null,
  };
}
export function newPump(): PumpDraft {
  return {
    id: newId(),
    routed: true,
    model: null,
    stroke_length: null,
    liner_diameter: null,
    efficiency_percent: null,
    spm: null,
  };
}
