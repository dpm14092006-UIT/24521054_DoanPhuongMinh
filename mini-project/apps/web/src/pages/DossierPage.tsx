import { DossierListSchema, DossierSchema } from '@s3t/contracts';
import { Link, useParams } from 'react-router';
import { PetitionCounter } from '../components/PetitionCounter';
import { SampleNotice } from '../components/SampleNotice';
import { env } from '../env';
import { useApiData } from '../lib/useApiData';
import { usePageTitle } from '../lib/usePageTitle';

/** Track A: tiêu đề lấy từ VITE_TRACK_A_TITLE, nội dung là dữ liệu mẫu có gắn nhãn. */
export function DossierListPage() {
  usePageTitle(env.VITE_TRACK_A_TITLE);
  const { data: list, error } = useApiData('/dossiers', DossierListSchema);
  return (
    <>
      <h1>{env.VITE_TRACK_A_TITLE}</h1>
      <SampleNotice />
      {error && <p role="alert" className="error">{error}</p>}
      <ul className="cards">
        {list?.map((d) => (
          <li key={d._id} className="card">
            <h2>
              <Link to={`/dossier/${d._id}`}>{d.title}</Link>
            </h2>
            <p>{d.summary}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function DossierDetailPage() {
  const { id = '' } = useParams();
  const { data: dossier, error } = useApiData(`/dossiers/${encodeURIComponent(id)}`, DossierSchema);
  usePageTitle(dossier?.title ?? env.VITE_TRACK_A_TITLE);
  if (error) return <p role="alert" className="error">{error}</p>;
  if (!dossier) return <p aria-busy="true">Đang tải hồ sơ…</p>;
  return (
    <>
      <nav aria-label="Đường dẫn">
        <Link to="/dossier">{env.VITE_TRACK_A_TITLE}</Link>
      </nav>
      <h1>{dossier.title}</h1>
      {dossier.isSample && <SampleNotice />}
      <p className="lead">{dossier.summary}</p>
      {dossier.sections.map((s) => (
        <section key={s.heading} className="card">
          <h2>{s.heading}</h2>
          <p>{s.body}</p>
          <p className="muted">Nguồn: {s.sourceNote}</p>
        </section>
      ))}
      <PetitionCounter petitionId={dossier.petitionId} />
    </>
  );
}
