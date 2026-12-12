// src/store/slices/databaseSlice.js
// Laravel API テーブルデータの状態管理

import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'

// =============================================================
// Redux に保存する実テーブル一覧
// ※ VIEW は同期対象にしない
// =============================================================
const tableKeys = [
  // 基本マスタ
  'children',
  'children_type',
  'pronunciation',
  'staffs',
  'facilitys',
  'companies',
  'roles',
  'company_roles',
  'company_staff',

  // 関連テーブル
  'facility_children',
  'facility_staff',
  'managers2',
  'pc',
  'pc_to_children',
  'day_of_week',

  // 記録系
  'service_record',
  'record_types',
  'record_type_categories',
  'm_service_items',

  // メモ・テキスト系
  'temp_notes',
  'memo',
  'staff_facility_roles',

  // 認証系
  'users',
  'refresh_tokens',
]

// =============================================================
// payload → state へのマッピング
// =============================================================
const applyPayloadToState = (state, payload = {}) => {
  tableKeys.forEach((key) => {
    // 個別取得データは __all に含まれない場合、既存値を保持する。
    if (
      (key === 'service_record' || key === 'record_types' || key === 'record_type_categories') &&
      !Object.prototype.hasOwnProperty.call(payload, key)
    ) {
      return
    }

    state[key] = Array.isArray(payload[key]) ? payload[key] : []
  })
}

// =============================================================
// asyncThunk
// ※ 現状は payload をそのまま fulfilled に渡すだけ
// =============================================================
export const fetchAllTables = createAsyncThunk(
  'laravel/fetchAllTables',
  async (payload) => payload
)

// =============================================================
// 初期状態
// =============================================================
const initialState = {
  // 基本マスタ
  children: [],
  children_type: [],
  pronunciation: [],
  staffs: [],
  facilitys: [],
  companies: [],
  roles: [],
  company_roles: [],
  company_staff: [],

  // 関連テーブル
  facility_children: [],
  facility_staff: [],
  managers2: [],
  pc: [],
  pc_to_children: [],
  day_of_week: [],

  // 記録系
  service_record: [],
  record_types: [],
  record_type_categories: [],
  m_service_items: [],

  // メモ・テキスト系
  temp_notes: [],
  memo: [],
  staff_facility_roles: [],

  // 認証系
  users: [],
  refresh_tokens: [],

  // Redux 管理用
  loading: false,
  error: null,
  metadata: {
    lastFetched: null,
    fetchedAt: null,
  },
}

// =============================================================
// Slice
// =============================================================
const databaseSlice = createSlice({
  name: 'laravel',
  initialState,

  reducers: {
    setAllTables: (state, action) => {
      applyPayloadToState(state, action.payload)

      const now = new Date().toISOString()
      state.metadata.lastFetched = now
      state.metadata.fetchedAt = now
      state.error = null
    },

    setRecordTypeCategories: (state, action) => {
      state.record_type_categories = Array.isArray(action.payload) ? action.payload : []
    },
    setRecordTypes: (state, action) => {
      state.record_types = Array.isArray(action.payload) ? action.payload : []
    },

    setServiceRecord: (state, action) => {
      state.service_record = Array.isArray(action.payload)
        ? action.payload
        : []
    },

    clearDatabaseData: (state) => {
      tableKeys.forEach((key) => {
        state[key] = []
      })

      state.error = null
      state.metadata = {
        lastFetched: null,
        fetchedAt: null,
      }
    },

    clearError: (state) => {
      state.error = null
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchAllTables.pending, (state) => {
        state.loading = true
        state.error = null
      })

      .addCase(fetchAllTables.fulfilled, (state, action) => {
        state.loading = false

        applyPayloadToState(state, action.payload)

        const now = new Date().toISOString()
        state.metadata.lastFetched = now
        state.metadata.fetchedAt = now
        state.error = null
      })

      .addCase(fetchAllTables.rejected, (state, action) => {
        state.loading = false
        state.error = action.error?.message || 'データ保存に失敗しました'
      })
  },
})

export const {
  setAllTables,
  setServiceRecord,
  setRecordTypes,
  setRecordTypeCategories,
  clearDatabaseData,
  clearError,
} = databaseSlice.actions

// =============================================================
// Selectors
// =============================================================

export const selectDatabaseState = (state) => state.database ?? initialState

// 基本マスタ
export const selectChildren = (state) => state.database?.children ?? []
export const selectChildrenType = (state) =>
  state.database?.children_type ?? []
export const selectPronunciation = (state) =>
  state.database?.pronunciation ?? []
export const selectStaffs = (state) => state.database?.staffs ?? []
export const selectFacilitys = (state) => state.database?.facilitys ?? []
export const selectCompanies = (state) => state.database?.companies ?? []
export const selectRoles = (state) => state.database?.roles ?? []
export const selectCompanyRoles = (state) => state.database?.company_roles ?? []
export const selectStaffCompanyRoles = (state) =>
  state.database?.company_staff ?? []

// 関連テーブル
export const selectFacilityChildren = (state) =>
  state.database?.facility_children ?? []
export const selectFacilityStaff = (state) =>
  state.database?.facility_staff ?? []
export const selectManagers2 = (state) => state.database?.managers2 ?? []
export const selectPc = (state) => state.database?.pc ?? []
export const selectPcToChildren = (state) =>
  state.database?.pc_to_children ?? []
export const selectDayOfWeek = (state) => state.database?.day_of_week ?? []

// 記録系
export const selectServiceRecord = (state) =>
  state.database?.service_record ?? []
export const selectRecordTypeCategories = (state) => state.database?.record_type_categories ?? []
export const selectRecordTypes = (state) =>
  state.database?.record_types ?? []
export const selectMServiceItems = (state) =>
  state.database?.m_service_items ?? []

// メモ・テキスト系
export const selectTempNotes = (state) =>
  state.database?.temp_notes ?? []
export const selectMemo = (state) => state.database?.memo ?? []
export const selectStaffFacilityRoles = (state) =>
  state.database?.staff_facility_roles ?? []

// 認証系
export const selectUsers = (state) => state.database?.users ?? []
export const selectRefreshTokens = (state) =>
  state.database?.refresh_tokens ?? []

// 状態系
export const selectDatabaseLoading = (state) =>
  state.database?.loading ?? false
export const selectDatabaseError = (state) =>
  state.database?.error ?? null
export const selectDatabaseMetadata = (state) =>
  state.database?.metadata ?? {
    lastFetched: null,
    fetchedAt: null,
  }

export default databaseSlice.reducer
