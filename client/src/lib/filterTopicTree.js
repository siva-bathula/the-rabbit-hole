/** Filter tree items ({ node, children }) by label; keep branch if any descendant matches. */
export function filterTopicTreeItems(items, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return items;

  const walk = (list) => {
    const out = [];
    for (const item of list) {
      const label = String(item.node?.label || '').toLowerCase();
      const kids = walk(item.children || []);
      const selfMatch = label.includes(q);
      if (selfMatch || kids.length > 0) {
        out.push({ ...item, children: selfMatch ? item.children : kids });
      }
    }
    return out;
  };

  return walk(items);
}