import { mockClips } from "../exercise-0.2-derived-pagination/mockClips.js";

export const initialState = {
  theme: "dark",
  activeTab: "dashboard",
  activeRoom: "telemetry",
  evidenceList: mockClips,
  filterTag: "",
  currentPage: 1,
  pageSize: 6,
  messages: [],
  user: null,
};

export function appReducer(state, action) {
  switch (action.type) {
    case "TOGGLE_THEME":
      return { ...state, theme: state.theme === "dark" ? "light" : "dark" };
    case "SET_TAB":
      return { ...state, activeTab: action.payload };
    case "SET_PAGE":
      return { ...state, currentPage: action.payload };
    case "SET_FILTER":
      return { ...state, filterTag: action.payload, currentPage: 1 };
    case "SET_EVIDENCE":
      return { ...state, evidenceList: action.payload, currentPage: 1 };
    case "SET_ROOM":
      return { ...state, activeRoom: action.payload, messages: [] };
    case "APPEND_MESSAGE":
      if (state.messages.some((message) => message._id === action.payload._id)) return state;
      return { ...state, messages: [...state.messages, action.payload] };
    case "SET_USER":
      return { ...state, user: action.payload };
    default:
      return state;
  }
}
