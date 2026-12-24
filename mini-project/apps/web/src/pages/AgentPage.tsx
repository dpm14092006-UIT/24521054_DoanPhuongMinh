import { usePageTitle } from '../lib/usePageTitle';
import { useWebMcpStatus } from '../webmcp/WebMcpBridge';

const DESCRIPTIONS: Record<string, string> = {
  get_feed: 'Đọc bảng tin (chỉ đọc)',
  get_mandan_streak: 'Đọc chuỗi trận Man Dan FC (chỉ đọc)',
  sign_petition: 'Ký kiến nghị: luôn hỏi bạn trước',
  react_mandan: 'Đăng lời bình: luôn hỏi bạn trước',
};

export default function AgentPage() {
  usePageTitle('AI agent');
  const { supported, tools } = useWebMcpStatus();
  return (
    <>
      <h1>AI agent và WebMCP</h1>
      <p role="status" className={supported ? 'notice ok' : 'notice'}>
        {supported
          ? 'Trình duyệt này hỗ trợ WebMCP. Các công cụ dưới đây đã được đăng ký.'
          : 'Trình duyệt này chưa hỗ trợ WebMCP (navigator.modelContext). Trang vẫn dùng bình thường.'}
      </p>
      <ul className="cards">
        {tools.map((t) => (
          <li key={t} className="card">
            <h2>
              <code>{t}</code>
            </h2>
            <p>{DESCRIPTIONS[t] ?? ''}</p>
          </li>
        ))}
      </ul>
      <p>
        Hướng dẫn cho agent: <a href="/llms.txt">llms.txt</a>
      </p>
    </>
  );
}
