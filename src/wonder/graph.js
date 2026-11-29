/**
 * A small, dependency-free layout for the Inside God's Eye graph: groups sit
 * on a ring, nodes fan out around their group's anchor. Deterministic, so a
 * screenshot is reproducible. Pure: no DOM.
 */
export function layoutGraph(graph, { width = 1000, height = 700 } = {}) {
  const groups = Object.keys(graph.groups);
  const cx = width / 2;
  const cy = height / 2;
  const ring = Math.min(width, height) * 0.36;
  const anchors = new Map(
    groups.map((group, i) => {
      if (group === 'core') return [group, { x: cx, y: cy }];
      const others = groups.filter((g) => g !== 'core');
      const k = others.indexOf(group);
      const a = (k / others.length) * Math.PI * 2 - Math.PI / 2;
      return [
        group,
        { x: cx + Math.cos(a) * ring * 1.15, y: cy + Math.sin(a) * ring },
      ];
    }),
  );
  const positions = new Map();
  for (const group of groups) {
    const members = graph.nodes.filter((n) => n.group === group);
    const { x, y } = anchors.get(group);
    const r = group === 'core' ? 95 : 55 + members.length * 7;
    members.forEach((node, i) => {
      if (members.length === 1) return positions.set(node.id, { x, y });
      const a = (i / members.length) * Math.PI * 2;
      positions.set(node.id, {
        x: x + Math.cos(a) * r,
        y: y + Math.sin(a) * r * 0.8,
      });
    });
  }
  return positions;
}

/** Every link endpoint and every cited source must exist. */
export function validateGraph(graph) {
  const errors = [];
  const ids = new Set(graph.nodes.map((n) => n.id));
  if (ids.size !== graph.nodes.length) errors.push('duplicate node id');
  for (const node of graph.nodes) {
    if (!Object.hasOwn(graph.groups, node.group))
      errors.push(`${node.id}: unknown group`);
    if (!node.src?.length) errors.push(`${node.id}: no source`);
    for (const s of node.src ?? [])
      if (!Object.hasOwn(graph.sources, s))
        errors.push(`${node.id}: unknown source ${s}`);
  }
  for (const [a, b, , s] of graph.links) {
    if (!ids.has(a) || !ids.has(b)) errors.push(`link ${a}→${b}: unknown node`);
    if (!Object.hasOwn(graph.sources, s))
      errors.push(`link ${a}→${b}: unknown source`);
  }
  return errors;
}
