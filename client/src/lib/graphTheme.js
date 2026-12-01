/** Canvas + link colors for ForceGraph2D (must stay readable on --rh-graph-bg). */

export function getGraphCanvasPalette(theme = 'dark') {
  if (theme === 'light') {
    return {
      background: '#e9e7e2',
      label: 'rgba(16, 16, 16, 0.84)',
      labelSelected: 'rgba(109, 40, 217, 1)',
      link: 'rgba(71, 85, 105, 0.52)',
      linkDim: 'rgba(71, 85, 105, 0.14)',
      linkParticle: 'rgba(71, 85, 105, 0.75)',
      nodeStroke: 'rgba(0, 0, 0, 0.2)',
      nodeStrokeSelected: 'rgba(109, 40, 217, 0.75)',
      plusStroke: 'rgba(0, 0, 0, 0.42)',
      replayOffPath: 'rgba(148, 163, 184, 0.55)',
      replayDim: 'rgba(148, 163, 184, 0.38)',
    };
  }
  return {
    background: '#07070f',
    label: 'rgba(255, 255, 255, 0.85)',
    labelSelected: 'rgba(233, 213, 255, 1)',
    link: 'rgba(148, 163, 184, 0.55)',
    linkDim: 'rgba(148, 163, 184, 0.12)',
    linkParticle: 'rgba(148, 163, 184, 0.85)',
    nodeStroke: 'rgba(255, 255, 255, 0.25)',
    nodeStrokeSelected: 'rgba(216, 180, 254, 0.8)',
    plusStroke: 'rgba(255, 255, 255, 0.5)',
    replayOffPath: 'rgba(55, 65, 81, 0.45)',
    replayDim: 'rgba(75, 85, 99, 0.42)',
  };
}