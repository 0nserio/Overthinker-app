export function changeCheckIn(workspace, expected, change) {
  const current = workspace.observations.find(row => row.id === expected.id && row.updatedAt === expected.updatedAt)
  if (!current) return workspace
  const next = change(current)
  return {
    ...workspace,
    observations: next
      ? workspace.observations.map(row => row === current ? { ...next, updatedAt: Math.max(Date.now(), current.updatedAt + 1) } : row)
      : workspace.observations.filter(row => row !== current),
  }
}
