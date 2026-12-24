import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useAuthActions, useAuthState } from '../auth/AuthProvider';
import { env } from '../env';

const LINKS = [
  { to: '/', label: 'Bảng tin' },
  { to: '/dossier', label: env.VITE_TRACK_A_TITLE },
  { to: '/man-dan', label: 'Man Dan FC' },
  { to: '/reels', label: 'Reels' },
  { to: '/agent', label: 'AI agent' },
];

function AuthButton() {
  const auth = useAuthState();
  const { signIn, signOut } = useAuthActions();
  if (auth.status === 'loading') return <span className="muted">Đang kiểm tra đăng nhập…</span>;
  return auth.status === 'signedIn' ? (
    <span className="row">
      <span>Xin chào, {auth.user.name}</span>
      <button type="button" className="btn" onClick={() => void signOut()}>
        Đăng xuất
      </button>
    </span>
  ) : (
    <button type="button" className="btn btn-primary" onClick={() => void signIn()}>
      Đăng nhập
    </button>
  );
}

export function Layout() {
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const first = useRef(true);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Drawer đang mở: Esc đóng lại và trả focus về nút Menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // Đổi trang thì đưa focus về nội dung chính để người dùng trình đọc màn hình biết trang đã đổi.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    mainRef.current?.focus();
  }, [location.pathname]);

  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        Bỏ qua tới nội dung chính
      </a>
      <header className="site-header">
        <Link to="/" className="brand">
          S3T Pulse
        </Link>
        <button
          ref={toggleRef}
          type="button"
          className="btn menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          Menu
        </button>
        <nav id="site-nav" aria-label="Điều hướng chính" data-open={menuOpen}>
          <ul>
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} end={l.to === '/'} onClick={() => setMenuOpen(false)}>
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <AuthButton />
      </header>
      <main id="main" ref={mainRef} tabIndex={-1}>
        <Suspense fallback={<p aria-busy="true">Đang tải trang…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="site-footer">
        <p>S3T Pulse · Lab 6 Capstone · {env.VITE_AUTH_MODE === 'stub' ? 'Chế độ chạy thử (đăng nhập giả lập)' : 'Firebase Auth'}</p>
      </footer>
    </div>
  );
}
