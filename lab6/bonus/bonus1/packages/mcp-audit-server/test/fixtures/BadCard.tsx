// File CỐ TÌNH có lỗi để thử công cụ
export function BadCard({ onLike }: { onLike: () => void }) {
  return (
    <div className="card">
      <div className="post__option" onClick={onLike}>
        <span>Like</span>
      </div>
    </div>
  );
}
