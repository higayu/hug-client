import { useId, useState } from "react";

const toSelectId = (row, primaryKey) => row?.[primaryKey] ?? row?.id ?? '';
const getChildId = (child) => child?.child_id ?? child?.children_id ?? child?.id ?? '';
const getChildName = (child) => child?.name ?? child?.children_name ?? '';
const normalizeSearch = (value) => String(value ?? '')
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[\u30a1-\u30f6]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60))
  .replace(/\s+/g, '');
const toSelectValue = (value) => value ?? '';

export default function SelectionPanel({
  facilities,
  children,
  facilityId,
  childId,
  facilitiesLoading = false,
  childrenLoading = false,
  onFacilityChange,
  onChildChange,
}) {
  const searchId = useId();
  const [searchState, setSearchState] = useState({ facilityId, text: '' });
  const searchText = searchState.facilityId === facilityId ? searchState.text : '';
  const setSearchText = (text) => setSearchState({ facilityId, text });
  const query = normalizeSearch(searchText);
  const filteredChildren = children.filter((child) =>
    !query || [getChildName(child), child?.furigana, child?.children_furigana]
      .some((value) => normalizeSearch(value).includes(query))
  );
  const selectedChild = children.find((child) => String(getChildId(child)) === String(childId));
  const selectedMatches = filteredChildren.some((child) => String(getChildId(child)) === String(childId));

  return (
    <div className="flex flex-row items-end gap-3">
        <div>
          <label className="label">事業所</label>
          {facilitiesLoading && <p className="child-fetch-status" role="status" aria-live="polite">取得中…</p>}
          <select
            className="input-field"
            value={toSelectValue(facilityId)}
            disabled={facilitiesLoading}
            onChange={(e) => onFacilityChange?.(Number(e.target.value))}
          >
            {facilities.map((facility, index) => {
              const facilityOptionId = toSelectId(facility, 'facility_id');
              const facilityKey = facilityOptionId === '' ? `facility-${index}` : facilityOptionId;

              return (
                <option key={facilityKey} value={facilityOptionId}>{facility.name}</option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="label" htmlFor={searchId}>児童</label>
          {childrenLoading && <p className="child-fetch-status" role="status" aria-live="polite">取得中…</p>}
          <div className="flex flex-row items-center gap-1">
            <input
              id={searchId}
              type="search"
              className="input-field w-32"
              placeholder="児童名で検索"
              aria-label="児童名で検索"
              value={searchText}
              disabled={childrenLoading}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Escape') setSearchText('');
                if (e.key === 'Enter' && query && filteredChildren.length === 1) {
                  const id = getChildId(filteredChildren[0]);
                  if (id === '') return;
                  e.preventDefault();
                  onChildChange?.(Number(id));
                  setSearchText('');
                }
              }}
            />
            <select
              className="input-field"
              aria-label="児童を選択"
              value={selectedMatches ? toSelectValue(childId) : ''}
              disabled={childrenLoading || filteredChildren.length === 0}
              onChange={(e) => {
                if (e.target.value === '') return;
                onChildChange?.(Number(e.target.value));
                setSearchText('');
              }}
            >
              {!selectedMatches && (
                <option value="" disabled>
                  {filteredChildren.length === 0 ? '該当なし' : `選択中：${getChildName(selectedChild) || '未選択'}`}
                </option>
              )}
              {filteredChildren.map((child, index) => {
                const childOptionId = getChildId(child);
                const childKey = childOptionId === '' ? `child-${index}` : childOptionId;
                return (
                  <option key={childKey} value={childOptionId} disabled={childOptionId === ''}>{getChildName(child)}</option>
                );
              })}
            </select>
            {query && <span className="text-xs text-gray-500 whitespace-nowrap" role="status">{filteredChildren.length}件</span>}
          </div>
        </div>
    </div>
  );
}
