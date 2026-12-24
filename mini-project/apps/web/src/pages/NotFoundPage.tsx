import { Link } from 'react-router';
import { usePageTitle } from '../lib/usePageTitle';

export default function NotFoundPage() {
  usePageTitle('Không tìm thấy trang');
  return (
    <>
      <h1>Không tìm thấy trang</h1>
      <p>
        <Link to="/">Về bảng tin</Link>
      </p>
    </>
  );
}
