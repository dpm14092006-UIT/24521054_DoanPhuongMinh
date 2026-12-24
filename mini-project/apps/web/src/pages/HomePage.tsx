import { Feed } from '../components/Feed';
import { MediaUpload } from '../components/MediaUpload';
import { PetitionCounter } from '../components/PetitionCounter';
import { usePageTitle } from '../lib/usePageTitle';

export default function HomePage() {
  usePageTitle('Bảng tin');
  return (
    <>
      <h1>S3T Pulse</h1>
      <p className="lead">Mạng xã hội cộng đồng: đăng ảnh, ký kiến nghị, theo dõi Man Dan FC và xem reels.</p>
      <div className="grid">
        <div className="stack">
          <MediaUpload />
          <PetitionCounter petitionId="kien-nghi-mau" />
        </div>
        <Feed />
      </div>
    </>
  );
}
