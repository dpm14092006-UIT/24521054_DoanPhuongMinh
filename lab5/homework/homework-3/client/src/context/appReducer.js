export const initialState = {
  theme: 'dark',
  reels: [],
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  error: null,
  filterPlayer: 'ALL', // 'ALL' | 'Himass' | 'TanVuu'
  filterStage: 'ALL',
  notice: null, // thông báo ngắn cho người dùng
};

// Reducer THUẦN: chỉ nhận state + action, trả về state mới.
// Không gọi API, không đụng DOM ở đây.
export function appReducer(state, action) {
  switch (action.type) {
    case 'FETCH_START':
      return { ...state, status: 'loading', error: null };
    case 'FETCH_SUCCESS':
      return { ...state, status: 'ready', reels: action.payload };
    case 'FETCH_ERROR':
      return { ...state, status: 'error', error: action.payload };
    case 'SET_PLAYER':
      return { ...state, filterPlayer: action.payload };
    case 'SET_STAGE':
      return { ...state, filterStage: action.payload };
    case 'ENDORSE_SUCCESS':
      return {
        ...state,
        notice: 'Đã ghi nhận chữ ký của bạn. Cảm ơn!',
        reels: state.reels.map((r) => (r._id === action.payload._id ? action.payload : r)),
      };
    case 'ENDORSE_DUPLICATE':
      return {
        ...state,
        notice: 'Bạn đã ký cho clip này rồi (HTTP 409).',
        reels: state.reels.map((r) =>
          r._id === action.payload ? { ...r, endorsedByMe: true } : r
        ),
      };
    case 'ENDORSE_ERROR':
      return { ...state, notice: action.payload };
    case 'APPEAL_STAGED':
      return {
        ...state,
        notice:
          action.payload.source === 'agent'
            ? 'AI agent đã tạo bản nháp kháng nghị (bạn đã đồng ý).'
            : 'Đã lưu bản nháp kháng nghị.',
      };
    case 'CLEAR_NOTICE':
      return { ...state, notice: null };
    case 'TOGGLE_THEME':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
    default:
      return state;
  }
}
