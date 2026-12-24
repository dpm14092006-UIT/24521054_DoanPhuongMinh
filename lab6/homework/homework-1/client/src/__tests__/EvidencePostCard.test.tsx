import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EvidencePostCard } from '../components/EvidencePostCard';
import { expectNoA11yViolations } from './axe';
import { makePost } from './testUtils';

describe('EvidencePostCard', () => {
  it('renders an accessible card with a lazy image and a toggle button', async () => {
    const onVerify = vi.fn(async () => undefined);
    const { container } = render(<EvidencePostCard post={makePost()} viewerUid="uid-alice" onVerify={onVerify} />);
    expect(screen.getByRole('article')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'bob' })).toBeInTheDocument();
    const img = screen.getByRole('img', { name: 'Broken barrier at gate 3' });
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(container.querySelector('time')).toHaveAttribute('datetime', '2026-12-19T09:00:00.000Z');

    const button = screen.getByRole('button', { name: 'Verify Evidence' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    expect(onVerify).toHaveBeenCalledWith(makePost()._id, true);
    await expectNoA11yViolations(container);
  });

  it('shows the pressed state from the server flag', () => {
    render(<EvidencePostCard post={makePost({ verifiedByMe: true, verifyCount: 2 })} viewerUid="uid-alice" onVerify={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Evidence Verified' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('2 verifications')).toBeInTheDocument();
  });

  it('disables self-verification and explains why', () => {
    render(<EvidencePostCard post={makePost({ authorUid: 'uid-alice' })} viewerUid="uid-alice" onVerify={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Verify Evidence' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('You cannot verify your own evidence.');
  });

  it('asks signed-out users to sign in', () => {
    render(<EvidencePostCard post={makePost()} viewerUid={null} onVerify={vi.fn()} />);
    expect(screen.getByRole('button')).toHaveAccessibleDescription('Sign in to verify evidence.');
  });

  it('shows an alert when verification fails', async () => {
    const onVerify = vi.fn(async () => Promise.reject(new Error('Invalid or expired token')));
    render(<EvidencePostCard post={makePost()} viewerUid="uid-alice" onVerify={onVerify} />);
    await userEvent.click(screen.getByRole('button'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid or expired token');
  });

  it('shows upload progress on an optimistic card', () => {
    render(<EvidencePostCard post={{ ...makePost({ _id: 'temp-1' }), pending: true, progress: 60 }} viewerUid="uid-alice" onVerify={vi.fn()} />);
    expect(screen.getByRole('progressbar', { name: /Upload progress/ })).toHaveAttribute('value', '60');
    expect(screen.getByRole('article')).toHaveAttribute('aria-busy', 'true');
  });
});
