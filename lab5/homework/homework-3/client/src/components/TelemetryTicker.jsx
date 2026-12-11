// Dòng chữ chạy ngang bằng CSS thuần (thay cho thư viện react-ticker đã chết)
export function TelemetryTicker({ items }) {
  const text = items.join('   •   ');
  return (
    <div className="ticker" aria-hidden="true">
      {/* Lặp nội dung 2 lần để vòng chạy nối liền */}
      <div className="ticker-track">
        <span>{text}   •   </span>
        <span>{text}   •   </span>
      </div>
    </div>
  );
}
