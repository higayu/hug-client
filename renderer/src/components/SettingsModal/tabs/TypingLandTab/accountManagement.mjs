const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().trim()
export const childName = (children, id) => id == null ? '児童未設定' :
  children.find(c => String(c.id) === String(id))?.name ?? `児童 #${id}`

export function filterChildren(children, query) {
  const q = normalize(query)
  return children.filter(c => normalize(`${c.name} ${c.id}`).includes(q))
}
export function filterAccounts(accounts, children, query, onlyUnassigned) {
  const q = normalize(query)
  return accounts.filter(a => (!onlyUnassigned || a.children_id == null) &&
    normalize([a.name, a.id, a.player_id, childName(children, a.children_id), a.children_id,
      ...a.facilities.map(f => f.name)].join(' ')).includes(q))
}
export function bindingPayload(account, target, children) {
  const id = Number(target)
  if (account.children_id != null || !Number.isSafeInteger(id) || id <= 0 ||
      !children.some(c => Number(c.id) === id)) return null
  return { id: account.id, expected_children_id: null, children_id: id }
}
