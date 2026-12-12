import { useEffect, useState } from 'react'
import { laravelApi } from '@/hooks/useDataBase/sql/laravelApi'

export default function useKadaiTypes(facilityId, recordTypeId, initialCategory = '') {
  const [data, setData] = useState({ facility: '', types: [], categories: [], loading: true, error: '' })
  const [choice, setChoice] = useState(null)
  const facility = String(facilityId ?? '')
  useEffect(() => {
    let active = true
    setData({ facility, types: [], categories: [], loading: true, error: '' })
    if (!facility) { setData({ facility, types: [], categories: [], loading: false, error: '' }); return }
    Promise.all([laravelApi.getRecordTypes(facility), laravelApi.getRecordTypeCategories()]).then(([types, categories]) => {
      if (active) setData({ facility, types: types.filter(t => String(t.facility_id) === facility), categories, loading: false, error: '' })
    }).catch(e => { if (active) setData({ facility, types: [], categories: [], loading: false, error: e.message || '課題取得に失敗しました。' }) })
    return () => { active = false }
  }, [facility])
  const ready = data.facility === facility && !data.loading && !data.error
  const types = ready ? data.types : []
  const selected = types.find(t => String(t.id) === String(recordTypeId))
  const category = choice ?? (selected ? String(selected.category_id ?? 'uncategorized') : initialCategory)
  const filtered = types.filter(t => !category || String(t.category_id ?? 'uncategorized') === category)
  return { category, setCategory: setChoice, types: filtered, categories: data.categories, loading: data.facility !== facility || data.loading, error: data.error, valid: ready && filtered.some(t => String(t.id) === String(recordTypeId)) }
}
