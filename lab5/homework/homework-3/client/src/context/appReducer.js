export const initialState = {
  theme: 'dark',
  reels: [],
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  error: null,
  filterPlayer: 'ALL', // 'ALL' | 'Himass' | 'TanVuu'
  filterStage: 'ALL',
  notice: null, // thông báo ngắn cho người dùng
  // HW3: chat
  view: 'reels', // 'reels' | 'chat'
  activeRoom: 'appeal-hub',
  messages: [],
  chatStatus: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  chatError: null,
};

// Gộp 2 danh sách tin nhắn, bỏ trùng theo _id, xếp cũ -> mới.
// Cần vì 1 tin có thể đến 2 lần: từ response POST và từ Pusher.
function mergeMessages(current, incoming) {
  const byId = new Map();
  for (const m of [...current, ...incoming]) byId.set(m._id, m);
  return [...byId.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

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
    case 'SET_VIEW':
      return { ...state, view: action.payload };
    case 'SET_ROOM':
      return { ...state, activeRoom: action.payload, messages: [], chatStatus: 'idle', chatError: null };
    case 'MESSAGES_LOADING':
      return { ...state, chatStatus: 'loading', chatError: null };
    case 'MESSAGES_LOADED':
      if (action.payload.roomId !== state.activeRoom) return state; // kết quả của phòng cũ: bỏ
      return {
        ...state,
        chatStatus: 'ready',
        messages: mergeMessages(state.messages, action.payload.messages),
      };
    case 'MESSAGES_ERROR':
      return { ...state, chatStatus: 'error', chatError: action.payload };
    case 'APPEND_MESSAGE':
      if (action.payload.roomId !== state.activeRoom) return state; // tin của phòng khác: bỏ
      return { ...state, messages: mergeMessages(state.messages, [action.payload]) };
    case 'CLEAR_NOTICE':
      return { ...state, notice: null };
    case 'TOGGLE_THEME':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
    default:
      return state;
  }
}
